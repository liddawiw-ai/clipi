import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import worker from './worker.mjs';
import {roomStore,roomControls} from './room-controls.mjs';
import {shortVideoDuration} from '../pi-web/short-upload-limits.mjs';

test('custom gift publication is owner-only and gift sends use the price for the sending platform',async t=>{
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  const db={
    prepare(sql,args=[]){return {bind:(...params)=>db.prepare(sql,params),
      run:()=>({meta:sqlite.prepare(sql).run(...args)}),
      first:()=>sqlite.prepare(sql).get(...args),all:()=>({results:sqlite.prepare(sql).all(...args)})};},
    batch(statements){
      sqlite.exec('SAVEPOINT gift_test');
      try{
        const result=statements.map(stmt=>stmt.all());
        sqlite.exec('RELEASE gift_test');
        return Promise.resolve(result);
      }catch(error){
        sqlite.exec('ROLLBACK TO gift_test; RELEASE gift_test');
        throw error;
      }
    }
  };
  const owner='android-owner',piOwner='pi:owner',payer='payer';
  const media=new Map();
  const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:'fixture',CLIPI_OWNER_UID:owner,
    CLIP_MEDIA:{idFromName:id=>id,get:id=>({async fetch(url,{method,body,headers}){
      assert.match(url,/\/custom-gift$/);
      if(method==='PUT'){media.set(id,{body,type:headers['Content-Type']});return new Response(null,{status:204});}
      if(method==='DELETE'){media.delete(id);return new Response(null,{status:204});}
      const file=media.get(id);
      return new Response(method==='HEAD'?null:file.body,{headers:{'Content-Type':file.type}});
    }})}};
  const token=uid=>'fixture.'+Buffer.from(JSON.stringify({sub:uid,iss:'https://securetoken.google.com/fixture',
    aud:'fixture',firebase:{sign_in_provider:uid.startsWith('pi:')?'custom':'password'}})).toString('base64url')+'.end';
  t.mock.method(globalThis,'fetch',async(url,{body})=>{
    assert.match(url,/accounts:lookup\?/);
    const uid=[owner,piOwner,payer].find(uid=>token(uid)===JSON.parse(body).idToken);
    assert.ok(uid);
    return Response.json({users:[{localId:uid,createdAt:'1609459200000'}]});
  });
  const send=(uid,path,method,body)=>worker.fetch(new Request('https://clipi.test'+path,{method,
    headers:uid?{Authorization:'Bearer '+token(uid)}:{},body}),env);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aW46WAAAAAElFTkSuQmCC','base64');
  const form=(name,pi,phone)=>new URLSearchParams({name,category:'فاخر',pi,phone});
  const add=(uid,fields,body=png)=>send(uid,(uid?.startsWith('pi:')?'':'/mobile-community')+'/custom-gifts?'+fields,'PUT',body);
  const list=async(uid)=>(await (await send(uid,(uid.startsWith('pi:')?'':'/mobile-community')+'/account-number','POST',
    JSON.stringify({op:'customGiftList'}))).json()).gifts;
  const q=await roomStore(db);
  await q('INSERT INTO clipi_app_owner(uid) VALUES(?)',piOwner).run();
  const fields=form('هدية اختبار',60,40);
  assert.equal((await add(payer,fields)).status,403);
  assert.equal((await add(null,fields)).status,401);
  assert.equal((await add(owner,fields,'<script>alert(1)</script>')).status,415);
  assert.equal((await add(owner,form('سيارة',0,5))).status,400);
  assert.equal(media.size,0);
  const added=await add(owner,fields);
  assert.equal(added.status,201);
  const {id}=await added.json();
  assert.equal((await add(owner,fields)).status,409);
  assert.equal((await add(piOwner,form('نسخة باي',20,''))).status,201);
  assert.equal((await list(payer))[0][2],40);
  assert.deepEqual((await list(piOwner)).map(gift=>[gift[1],gift[2]]),[['نسخة باي',20],['هدية اختبار',60],['سفينة الأحلام',1000000]]);
  assert.deepEqual((await list(payer)).find(gift=>gift[1]==='سفينة الأحلام').slice(2,5),[200000,'dream-ship-gift','فاخر']);
  const display=(await list(payer))[0];
  assert.equal(display[3],id);
  const art=await send(null,display[7].path,'GET');
  assert.equal(art.headers.get('Content-Type'),'image/png');
  assert.deepEqual(Buffer.from(await art.arrayBuffer()),png);
  assert.equal((await send(null,'/custom-gift-media/'+crypto.randomUUID(),'GET')).status,404);

  const video=await readFile(new URL('./fixtures/short-180s.mp4',import.meta.url));
  const tooLong=await add(piOwner,form('فيديو طويل',20,''),video);
  assert.equal(tooLong.status,422);
  assert.match((await tooLong.json()).error,/تتجاوز 20 ثانية/);
  const unreadable=await add(piOwner,form('فيديو تالف',20,''),video.subarray(0,24));
  assert.equal(unreadable.status,415);
  assert.match((await unreadable.json()).error,/تعذّرت قراءة مدة الفيديو/);

  // Keep the source samples and trim playback with an MP4 edit, as a lossless editor can.
  for(const [box,offset] of [['mvhd',20],['tkhd',24],['elst',12]]){
    const duration=video.indexOf(box)+offset;
    assert.equal(video.readUInt32BE(duration),180000);
    video.writeUInt32BE(19000,duration);
  }
  const edited=await add(piOwner,form('فيديو مقصوص',20,''),video);
  assert.equal(edited.status,201);
  const {id:editedId}=await edited.json();
  const editedMedia=await send(null,'/custom-gift-media/'+editedId,'GET');
  assert.equal(editedMedia.headers.get('Content-Type'),'video/mp4');
  assert.deepEqual(Buffer.from(await editedMedia.arrayBuffer()),video);

  const iphone=await readFile(new URL('./fixtures/gift-iphone.mov',import.meta.url));
  const acceptedMovie=await add(piOwner,form('فيديو آيفون',20,''),iphone);
  assert.equal(acceptedMovie.status,201);
  const {id:movieId}=await acceptedMovie.json();
  const movieMedia=await send(null,'/custom-gift-media/'+movieId,'GET');
  assert.equal(movieMedia.headers.get('Content-Type'),'video/mp4');
  const movie=Buffer.from(await movieMedia.arrayBuffer());
  assert.equal(await shortVideoDuration(movie),1);
  assert.ok(movie.includes('mp4a'));

  let pollPi;
  for(const mobile of [false,true]){
    const room=mobile?'phone-gift-room':'pi-gift-room';
    const session=crypto.randomUUID(),receiverSession=crypto.randomUUID();
    const act=(user,op,fields={})=>roomControls({env,room,user,host:user===owner,ownerUid:owner,type:'audio',
      path:'/room-control',mobile,json:(data,status=200)=>({data,status}),
      input:{name:user,session:user===owner?receiverSession:session,op,...fields}});
    if(!mobile)pollPi=()=>act(owner,'poll');
    await act(owner,'join');
    await act(payer,'join');
    await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)',
      mobile?'store:PLAY_STORE:custom-test':'pi-custom-test',payer,200,room).run();
    const cost=mobile?40:60;
    const request={gift:'هدية اختبار',cost:cost*2,quantity:2,recipient:owner,nonce:crypto.randomUUID()};
    assert.equal((await act(payer,'paidGift',{...request,cost:1})).status,400);
    const first=await act(payer,'paidGift',request);
    assert.equal(first.status,200,JSON.stringify(first));
    assert.deepEqual(await act(payer,'paidGift',request),first);
    assert.equal(first.data.senderDiamonds,200-2*cost);
    const [{quantity,customGift}]=(await act(owner,'poll')).data.giftEvents;
    assert.equal(quantity,2);
    assert.equal(customGift[2],cost);
    assert.equal(customGift[7].path,display[7].path);
  }

  const edit=(uid,revision,name,body,giftId=id)=>add(uid,new URLSearchParams({
    id:giftId,revision,name,category:'هدايا صغيرة',pi:'80',phone:'45',...(body?{replace:'1'}:{}),
  }),body??null);
  assert.equal((await edit(payer,0,'غير مصرح')).status,403);
  assert.equal((await edit(owner,0,'فيديو آيفون')).status,409);
  assert.equal((await edit(owner,0,'هدية اختبار')).status,200);
  assert.equal((await edit(owner,0,'تعديل قديم')).status,409);
  assert.equal((await list(piOwner)).find(gift=>gift[3]===id)[2],80);
  const unchanged=await send(null,display[7].path,'GET');
  assert.deepEqual(Buffer.from(await unchanged.arrayBuffer()),png);
  assert.equal((await edit(owner,1,'هدية معدلة',iphone)).status,200);
  const editedTile=(await list(piOwner)).find(gift=>gift[3]===id);
  assert.deepEqual(editedTile.slice(1,5),['هدية معدلة',80,id,'هدايا صغيرة']);
  assert.notEqual(editedTile[7].path,display[7].path);
  assert.equal((await send(null,editedTile[7].path,'GET')).headers.get('Content-Type'),'video/mp4');
  assert.equal((await send(null,display[7].path,'GET')).headers.get('Content-Type'),'image/png');
  assert.equal((await add(piOwner,fields)).status,409);
  const previous=(await pollPi()).data.giftEvents;
  assert.equal(previous[0].quantity,2);
  assert.equal(previous[0].customGift[7].path,display[7].path);
});

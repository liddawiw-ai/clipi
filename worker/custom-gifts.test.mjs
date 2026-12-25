import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import worker from './worker.mjs';
import {roomStore,roomControls} from './room-controls.mjs';
import {customGiftTile,serveCustomGift} from './custom-gifts.mjs';
import {wealthGateId,wealthGateOriginalPath,wealthGateVersionedPath,wealthGateAssetPath,isOriginalWealthGate} from '../wealth-gate-media.mjs';
import {isWealthGateGift,wealthGateFrame,framedGiftId} from '../pi-web/wealth-gate-presentation.mjs';
import {faresId,faresOriginalPath,faresVersionedPath,faresAssetPath,isOriginalFares} from '../fares-media.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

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

  // Editing is owner-only and only changes the Pi media pointer, not the shared gift.
  const oldCatalog=await (await send(piOwner,'/account-number','POST',JSON.stringify({op:'ownerGiftCatalog'}))).json();
  const editGift=oldCatalog.gifts.find(g=>g.id===id);
  assert.equal(editGift.editable,1);assert.equal(editGift.piRevision,0);assert.equal(editGift.previewPath,'/custom-gift-media/'+id);
  assert.equal((await send(payer,'/mobile-community/account-number','POST',JSON.stringify({op:'ownerGiftCatalog'}))).status,403);
  const replace=new URLSearchParams({replace:id,revision:'0'});
  const video=readFileSync(new URL('../pi-web/assets'+faresAssetPath,import.meta.url));
  assert.equal((await add(owner,replace,video)).status,403);
  assert.equal((await add(piOwner,new URLSearchParams({replace:id,revision:'0',name:'tamper'}),video)).status,400);
  assert.equal((await add(piOwner,replace,'bad')).status,415);
  const oldGift=await q('SELECT * FROM custom_gift WHERE id=?',id).first();
  const replaced=await add(piOwner,replace,video);
  assert.equal(replaced.status,200);
  const replacement=await replaced.json();
  assert.equal(replacement.revision,1);
  assert.deepEqual(await q('SELECT * FROM custom_gift WHERE id=?',id).first(),oldGift);
  assert.equal((await add(piOwner,replace,video)).status,409);
  const piTile=(await list(piOwner)).find(gift=>gift[3]===id);
  assert.equal(piTile[7].mime,'video/mp4');assert.equal(piTile[7].path,replacement.previewPath);
  const piBytes=await send(null,piTile[7].path,'GET');
  assert.deepEqual(Buffer.from(await piBytes.arrayBuffer()),video);
  const original=await send(null,display[7].path,'GET');assert.deepEqual(Buffer.from(await original.arrayBuffer()),png);
  assert.equal((await list(payer)).find(gift=>gift[3]===id)[7].path,display[7].path);
  const latest=await (await send(piOwner,'/account-number','POST',JSON.stringify({op:'ownerGiftCatalog'}))).json();
  assert.equal(latest.gifts.find(g=>g.id===id).previewPath,replacement.previewPath);
  assert.equal((await send(null,'/custom-gift-media/'+id+'?piRev=99','GET')).status,404);
  assert.equal(media.size,3,'old and replacement files retained independently');
  for(const mobile of [false,true]){
    const room=mobile?'phone-gift-room':'pi-gift-room';
    const session=crypto.randomUUID(),receiverSession=crypto.randomUUID();
    const act=(user,op,fields={})=>roomControls({env,room,user,host:user===owner,ownerUid:owner,type:'audio',
      path:'/room-control',mobile,json:(data,status=200)=>({data,status}),
      input:{name:user,session:user===owner?receiverSession:session,op,...fields}});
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
    assert.equal(customGift[7].path,mobile?display[7].path:replacement.previewPath);
  }
});

test('Wealth Gate native normalized asset keeps the verified gift id, permissions, ranges and original fallback',async()=>{
  const file=readFileSync(new URL('../pi-web/assets'+wealthGateAssetPath,import.meta.url));
  assert.equal(file.length,8686951);
  const row={id:wealthGateId,name:'بوابة الثراء',mime:'video/mp4',revision:0,media_id:null,price:50,category:'هدايا صغيرة'};
  const tile=customGiftTile(row);
  assert.equal(tile[3],wealthGateId);
  assert.equal(tile[7].path,wealthGateVersionedPath);
  assert.ok(isOriginalWealthGate(row));assert.ok(isWealthGateGift(tile,true));
  assert.equal(isWealthGateGift(tile,false),false);
  assert.equal(isWealthGateGift([null,'بوابة الثراء',50,'other'],true),false);
  assert.deepEqual(wealthGateFrame(844,700),{top:70,height:560});
  assert.deepEqual(wealthGateFrame(844,700,120),{top:125,height:560});
  let current=row,assetHits=0,originalHits=0;
  const q=(sql,id)=>({first:async()=>id===wealthGateId?current:null});
  const media={idFromName:id=>id,get:()=>({fetch:async()=>{originalHits++;return new Response('original',{headers:{'Content-Type':'video/mp4'}})}})};
  const assets={fetch:async request=>{assetHits++;assert.equal(new URL(request.url).pathname,wealthGateAssetPath);
    return new Response(request.method==='HEAD'?null:file,{headers:{'Content-Type':'video/mp4','Content-Length':String(file.length),'ETag':'"normalized-v1"'}})}};
  const json=(body,status)=>Response.json(body,{status});
  const serve=(path,headers={},method='GET',assetBinding=assets)=>serveCustomGift(q,media,new Request('https://clipi.test'+path,{headers,method}),wealthGateId,json,assetBinding);
  const full=await serve(wealthGateVersionedPath);assert.equal(full.status,200);
  assert.equal(full.headers.get('cache-control'),'no-cache');
  assert.equal(createHash('sha256').update(Buffer.from(await full.arrayBuffer())).digest('hex'),createHash('sha256').update(file).digest('hex'));
  const part=await serve(wealthGateVersionedPath,{Range:'bytes=0-127'});
  assert.equal(part.status,206);assert.equal(part.headers.get('content-range'),'bytes 0-127/'+file.length);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()),file.subarray(0,128));
  const head=await serve(wealthGateVersionedPath,{},'HEAD');assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),file.length);
  assert.equal(await (await serve(wealthGateOriginalPath)).text(),'original');
  current={...row,revision:1};assert.equal(await (await serve(wealthGateVersionedPath)).text(),'original');
  current={...row,media_id:'new-media'};assert.equal(await (await serve(wealthGateVersionedPath)).text(),'original');
  current=row;const missing={fetch:async()=>new Response(null,{status:404})};
  assert.equal(await (await serve(wealthGateVersionedPath,{},'GET',missing)).text(),'original');
  current=null;assert.equal((await serve(wealthGateVersionedPath)).status,404);
  assert.equal(assetHits,3);assert.equal(originalHits,4);
});

test('Fares receives only its verified current revision 1 normalized native movie and framed room effect',async()=>{
  const file=readFileSync(new URL('../pi-web/assets'+faresAssetPath,import.meta.url));
  assert.equal(file.length,4142136);
  const row={id:faresId,name:'دخول الفارس',mime:'video/mp4',revision:1,media_id:null,price:60,category:'هدايا صغيرة'};
  const tile=customGiftTile(row);
  assert.equal(tile[2],60);assert.equal(tile[3],faresId);assert.equal(tile[7].path,faresVersionedPath);
  assert.ok(isOriginalFares(row));assert.equal(framedGiftId(tile,true),'fares');assert.equal(framedGiftId(tile,false),null);
  assert.equal(framedGiftId([null,'دخول الفارس',60,'other'],true),null);
  assert.equal(framedGiftId(customGiftTile({...row,id:wealthGateId,name:'بوابة الثراء'}),true),'wealth-gate');
  let current=row,assetHits=0,originalHits=0;
  const q=(sql,id)=>({first:async()=>id===faresId?current:null});
  const media={idFromName:id=>id,get:()=>({fetch:async()=>{originalHits++;return new Response('current original',{headers:{'Content-Type':'video/mp4'}})}})};
  const assets={fetch:async request=>{assetHits++;assert.equal(new URL(request.url).pathname,faresAssetPath);
    return new Response(request.method==='HEAD'?null:file,{headers:{'Content-Type':'video/mp4','Content-Length':String(file.length),'ETag':'"fares-v1"'}})}};
  const json=(body,status)=>Response.json(body,{status});
  const serve=(path,headers={},method='GET',assetBinding=assets)=>serveCustomGift(q,media,new Request('https://clipi.test'+path,{headers,method}),faresId,json,assetBinding);
  const full=await serve(faresVersionedPath);assert.equal(full.status,200);
  assert.equal(full.headers.get('cache-control'),'no-cache');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()),file);
  const part=await serve(faresVersionedPath,{Range:'bytes=0-127'});
  assert.equal(part.status,206);assert.equal(part.headers.get('content-range'),'bytes 0-127/'+file.length);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()),file.subarray(0,128));
  const head=await serve(faresVersionedPath,{},'HEAD');assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),file.length);
  assert.equal(await (await serve(faresOriginalPath)).text(),'current original');
  assert.equal(await (await serve(faresOriginalPath+'?v=wealth-gate-audio-v1')).text(),'current original');
  current={...row,revision:0};assert.equal(await (await serve(faresVersionedPath)).text(),'current original');
  current={...row,revision:2};assert.equal(await (await serve(faresVersionedPath)).text(),'current original');
  current={...row,media_id:'new-media'};assert.equal(await (await serve(faresVersionedPath)).text(),'current original');
  current=row;const missing={fetch:async()=>new Response(null,{status:404})};
  assert.equal(await (await serve(faresVersionedPath,{},'GET',missing)).text(),'current original');
  current=null;assert.equal((await serve(faresVersionedPath)).status,404);
  assert.equal(assetHits,3);assert.equal(originalHits,6);
});

test('deferred astronaut keeps the existing original media and standard presentation',()=>{
  const id='b397a600-4be3-4915-a588-f5df2fd21b27';
  const gift=customGiftTile({id,name:'رائد الفضاء',mime:'video/mp4',revision:0,media_id:null,price:90,category:'فاخر'});
  assert.equal(gift[7].path,'/custom-gift-media/'+id);
  assert.equal(gift[7].alphaPath,undefined);
  assert.equal(gift[7].mattePath,undefined);
  assert.equal(framedGiftId(gift,true),null);
});

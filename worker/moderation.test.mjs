import assert from 'node:assert/strict';
import test from 'node:test';
import {generateKeyPairSync} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('report review, room authority and account suspensions on the Pi request routes',async t=>{
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
  function statement(query,args=[]){
    return {query,bind:(...values)=>statement(query,values),run:()=>({meta:sql.prepare(query).run(...args)}),
      all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)};
  }
  const db={prepare:statement,batch:items=>items.map(item=>item.all())};
  const q=await roomStore(db),owner='pi:owner',host='pi:host',admin='pi:admin',viewer='pi:viewer',author='pi:author';
  const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:db,CLIPI_OWNER_UID:owner,FIREBASE_PROJECT_ID:'fixture',LIVEKIT_API_KEY:'test',LIVEKIT_API_SECRET:'test',LIVEKIT_URL:'wss://fixture.test',SHORT_VIDEOS:{head:()=>({size:8}),get:()=>({body:new Uint8Array(8)})}};
  env.PI_FIREBASE_SIGNER_EMAIL='test@fixture.test';
  env.PI_FIREBASE_SIGNER_KEY=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'});
  const revoked=[];
  const claims=uid=>({sub:uid,aud:'fixture',iss:'https://securetoken.google.com/fixture',firebase:{sign_in_provider:'custom'}});
  const tokens=new Map([owner,host,admin,viewer,author].map(uid=>[uid,'v.'+Buffer.from(JSON.stringify(claims(uid))).toString('base64url')+'.t']));
  const removals=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'test-admin'});
    if(url.endsWith('/projects/fixture/accounts:update')){
      const data=JSON.parse(options.body);assert.ok(Number(data.validSince)>0);revoked.push(data.localId);
      return Response.json({localId:data.localId});
    }
    if(url.includes('accounts:lookup')){
      const token=JSON.parse(options.body).idToken;
      const uid=[...tokens].find(([,v])=>v===token)?.[0];
      return uid?Response.json({users:[{localId:uid,createdAt:'1609459200000'}]}):new Response(null,{status:401});
    }
    if(url.includes('/documents/rooms/')){
      if(url.includes('/messages/'))return Response.json({fields:{userUid:{stringValue:author},text:{stringValue:'archived message'}}});
      return Response.json({fields:{ownerUid:{stringValue:host},type:{stringValue:url.endsWith('/video')?'video':'audio'},status:{stringValue:'open'}}});
    }
    assert.ok(url.endsWith('/RemoveParticipant'));removals.push(JSON.parse(options.body));return Response.json({});
  });
  async function post(uid,path,body){
    const response=await worker.fetch(new Request('https://clipi.test'+path,{method:'POST',
      headers:{Authorization:'Bearer '+tokens.get(uid),'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
    return {status:response.status,...await response.json()};
  }
  const slots=new Map();
  const act=(uid,roomId,op,extra={},path='/room-control')=>{
    const key=uid+roomId;if(!slots.has(key))slots.set(key,crypto.randomUUID());
    return post(uid,path,{roomId,session:slots.get(key),op,name:uid,...extra});
  };
  const account=(uid,op,extra={})=>post(uid,'/account-number',{op,...extra});
  const report=async(kind,subject,extra={})=>{const result=await account(viewer,'caseCreate',{id:crypto.randomUUID(),kind,subject,detail:'Please review',...extra});assert.equal(result.status,200);return result.id};
  const decide=(uid,id,action,op='caseDecision')=>account(uid,op,{id,action});
  for(const [a,b] of [[host,admin],[admin,host]])await q('INSERT INTO short_follow VALUES(?,?)',a,b).run();
  for(const type of ['audio','video']){
    await t.test(type+' host appoints and revokes, admin ejects, bans and readmits',async()=>{
      for(const uid of [host,admin,viewer,author])assert.equal((await act(uid,type,'join')).status,200);
      assert.equal((await act(host,type,'setRoomAdmin',{uid:admin,enabled:true})).ok,true);
      assert.equal((await act(admin,type,'poll')).roomAdmin,true);
      assert.equal((await act(admin,type,'setRoomAdmin',{uid:viewer,enabled:true})).status,403);
      assert.equal((await act(viewer,type,'ban',{uid:author})).status,403);
      assert.equal((await act(admin,type,'eject',{uid:author})).status,200);
      assert.equal((await act(author,type,'poll')).status,403);
      slots.delete(author+type);assert.equal((await act(author,type,'join')).status,200);
      assert.equal((await act(admin,type,'ban',{uid:author})).status,200);
      slots.delete(author+type);assert.equal((await act(author,type,'join')).status,403);
      assert.equal((await act(author,type,'',{},'/token')).status,403);
      assert.deepEqual((await act(host,type,'roomBans')).bans.map(v=>v.uid),[author]);
      assert.equal((await act(viewer,type,'liftRoomBan',{uid:author})).status,403);
      assert.equal((await act(admin,type,'liftRoomBan',{uid:author})).status,200);
      assert.equal((await act(author,type,'join')).status,200);
      assert.equal((await act(host,type,'setRoomAdmin',{uid:admin,enabled:false})).ok,true);
      assert.equal((await act(admin,type,'eject',{uid:viewer})).status,403);
    });
  }
  // Moderation fixture represents an already-published legacy video; fresh Pi
  // non-album preparations now require the quota-controlled raw upload API.
  const clip=crypto.randomUUID();
  await q('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)',clip,author,'Test clip','old-bucket-file').run();
  const id=await report('video','https://clipi.test/#short='+clip);
  const data=await account(owner,'caseQueue');const ticket=data.cases.find(x=>x.id===id);
  assert.equal(ticket.target,author);assert.equal(ticket.uid,viewer);assert.equal(ticket.clip,clip);
  assert.equal((await decide(host,id,'suspend')).status,403);
  assert.equal((await decide(admin,id,'hide')).status,403);
  assert.equal((await account(author,'moderationStatus')).status,200);
  await t.test('owner hides and restores the video across feed, profile, direct media and interactions',async()=>{
    assert.equal((await decide(owner,id,'hide')).ok,true);
    assert.deepEqual((await account(viewer,'shortList')).clips,[]);
    assert.deepEqual((await account(viewer,'shortProfileList',{owner:author})).clips,[]);
    assert.equal((await account(viewer,'shortLookup',{clip})).clip,null);
    assert.equal((await account(viewer,'shortState',{clip})).status,404);
    for(const method of ['GET','HEAD'])assert.equal((await worker.fetch(new Request('https://clipi.test/shorts/media/'+clip,{method}),env)).status,404);
    assert.equal((await decide(owner,id,'hide','caseLift')).ok,true);
    assert.equal((await account(viewer,'shortLookup',{clip})).clip.id,clip);
    assert.equal((await worker.fetch(new Request('https://clipi.test/shorts/media/'+clip,{method:'HEAD'}),env)).status,200);
  });
  await t.test('a reported comment and its thread can be hidden separately from the clip',async()=>{
    const result=await account(admin,'shortComment',{clip,body:'test comment',nonce:crypto.randomUUID()});
    const parent=result.comments[0].id;
    await account(author,'shortComment',{clip,body:'reply',parent,nonce:crypto.randomUUID()});
    const comment=await report('comment',clip,{commentId:parent});
    assert.equal((await account(owner,'caseQueue')).cases.find(v=>v.id===comment).target,admin);
    await decide(owner,comment,'hide');
    assert.deepEqual((await account(viewer,'shortComments',{clip})).comments,[]);
    assert.equal((await account(viewer,'shortState',{clip})).commentCount,0);
    assert.equal((await account(viewer,'shortComments',{clip,parent})).status,404);
    await decide(owner,comment,'hide','caseLift');
    assert.equal((await account(viewer,'shortState',{clip})).commentCount,2);
  });
  await t.test('room, participant, chat and earlier messages attach the verified author',async()=>{
    const message=(await act(author,'audio','message',{text:'test room message'})).chat.at(-1);
    for(const [kind,subject,target] of [['room',['audio',host],host],['participant',['video',author],author],
      ['message',['audio',author,String(message.id),'room'],author],['message',['video',author,'old-doc','firestore'],author]]){
      const id=await report(kind,JSON.stringify(subject));
      assert.equal((await account(owner,'caseQueue')).cases.find(v=>v.id===id).target,target);
    }
  });
  await t.test('only the decision suspends, active broadcasts disconnect, and lifting restores the same account',async()=>{
    removals.length=0;assert.equal((await decide(owner,id,'suspend')).ok,true);
    assert.deepEqual(removals.map(m=>m.room).sort(),['clipi:web:audio','clipi:web:video']);
    assert.ok(removals.every(m=>m.identity===author));assert.deepEqual(revoked,[author]);
    assert.equal((await account(author,'moderationStatus')).code,'ACCOUNT_SUSPENDED');
    assert.equal((await account(viewer,'moderationStatus')).status,200);
    assert.equal((await account(author,'shortComment',{clip,body:'new',nonce:crypto.randomUUID()})).status,403);
    for(const type of ['audio','video']){
      assert.equal((await act(author,type,'poll')).code,'ACCOUNT_SUSPENDED');
      assert.equal((await act(author,type,'',{},'/token')).code,'ACCOUNT_SUSPENDED');
    }
    await account(owner,'caseReviewed',{id});
    assert.ok((await account(owner,'caseQueue')).actions.some(a=>a.case_id===id));
    assert.equal((await decide(admin,id,'suspend','caseLift')).status,403);
    assert.equal((await decide(owner,id,'suspend','caseLift')).ok,true);
    assert.equal((await account(author,'moderationStatus')).status,200);
    assert.equal((await act(author,'video','join')).status,200);
  });
});

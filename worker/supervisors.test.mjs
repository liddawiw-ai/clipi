import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('Pi and mobile supervisor assignment, scoped actions, auditable decisions and live revocation',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  function stmt(sql,args=[]){return {bind:(...a)=>stmt(sql,a),all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args),run:()=>({meta:db.prepare(sql).run(...args)})}}
  const adapter={prepare:stmt,batch:entries=>entries.map(e=>e.all())},q=await roomStore(adapter);
  const owner='pi:owner',second='native-owner',mod='native-mod',reporter='pi:reporter',host='pi:host',other='pi:other';
  const env={CLIPI_OWNER_UID:owner,PI_GIFTS_DB:adapter,PI_GIFTS_NETWORK:'mainnet',FIREBASE_PROJECT_ID:'fixture',LIVEKIT_URL:'wss://example.test',LIVEKIT_API_KEY:'test',LIVEKIT_API_SECRET:'test'};
  q('INSERT INTO clipi_app_owner VALUES(?)',second).run();
  q("INSERT INTO public_numbers VALUES('1000001',?,0),('1000002',?,0)",mod,second).run();
  const tokens=new Map([owner,second,mod,reporter,host,other,'anon'].map(uid=>[uid,'v.'+Buffer.from(JSON.stringify({sub:uid,aud:'fixture',iss:'https://securetoken.google.com/fixture',firebase:{sign_in_provider:uid.startsWith('pi:')?'custom':uid==='anon'?'anonymous':'google.com'}})).toString('base64url')+'.t']));
  const sessions=new Map(),disconnects=[];
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    if(url.includes('accounts:lookup')){const uid=[...tokens].find(([,v])=>v===JSON.parse(opt.body).idToken)?.[0];return uid?Response.json({users:[{localId:uid,createdAt:'1609459200000'}]}):new Response(null,{status:401})}
    if(url.includes('/documents/rooms/'))return Response.json({fields:{type:{stringValue:url.endsWith('video')?'video':'audio'},status:{stringValue:'open'},ownerUid:{stringValue:host}}});
    assert.ok(url.endsWith('/RemoveParticipant'));disconnects.push(JSON.parse(opt.body));return Response.json({});
  });
  async function post(uid,path,body){
    const response=await worker.fetch(new Request('https://clipi.test'+path,{method:'POST',headers:{Authorization:'Bearer '+tokens.get(uid),'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
    return {...await response.json(),status:response.status};
  }
  const prefix=uid=>uid.startsWith('pi:')?'':'/mobile-community';
  const account=(uid,op,extra={})=>post(uid,prefix(uid)+'/account-number',{op,...extra});
  const room=(uid,roomId,op,extra={})=>{const key=roomId+uid;if(!sessions.has(key))sessions.set(key,crypto.randomUUID());return post(uid,prefix(uid)+'/room-control',{op,roomId,session:sessions.get(key),name:'Test',...extra})};
  const mutate=(who,enabled)=>account(who,'supervisorSet',{number:'1000001',uid:mod,enabled,token:crypto.randomUUID()});
  for(const uid of [owner,second])assert.equal((await account(uid,'supervisorAccess')).manage,true);
  assert.equal((await account(mod,'supervisorAccess')).number,'1000001');
  assert.equal((await account('anon','supervisorAccess')).status,403);
  for(const op of ['wallet','premiumComplete','buy','caseDecision'])assert.equal((await post(mod,'/mobile-community/account-number',{op})).status,403);
  assert.equal((await account(mod,'roomCover',{room:'audio'})).status,403);
  assert.equal((await mutate(reporter,true)).status,403);
  assert.equal((await account(owner,'supervisorLookup',{number:'1000002'})).owner,true);
  assert.equal((await account(owner,'supervisorLookup',{number:'1000001'})).uid,mod);
  assert.equal((await mutate(second,true)).ok,true);
  assert.equal((await account(mod,'supervisorAccess')).supervise,true);
  assert.equal((await account(mod,'supervisorRoster')).status,403);
  const recharge={number:'1000001',uid:mod,diamonds:670,nonce:crypto.randomUUID()};
  assert.equal((await account(mod,'ownerDiamondRecharge',recharge)).status,403);
  assert.equal((await account(owner,'ownerDiamondRecharge',recharge)).status,403);
  assert.equal((await account(second,'ownerDiamondLookup',recharge)).account.uid,mod);
  assert.equal((await account(second,'ownerDiamondRecharge',recharge)).receipt.diamonds,670);
  assert.equal((await account(second,'ownerDiamondRecharge',recharge)).status,200);
  assert.equal((await account(mod,'walletPocket')).diamonds,670);
  assert.equal((await account(second,'ownerDiamondHistory')).recharges.length,1);
  assert.equal((await mutate(mod,false)).status,403);
  const clip=crypto.randomUUID(),id=crypto.randomUUID();
  q('INSERT INTO short_clip VALUES(?,?,?,?)',clip,host,'Test clip','test/key').run();
  await account(reporter,'caseCreate',{id,kind:'video',subject:clip,detail:'Report'});
  await account(reporter,'caseCreate',{id:crypto.randomUUID(),kind:'purchase',subject:'private',detail:'Purchase'});
  assert.deepEqual((await account(mod,'supervisorQueue')).cases.map(c=>c.id),[id]);
  const decide=(action,extra={})=>account(mod,'supervisorDecision',{id,action,reason:'Reviewed evidence',token:crypto.randomUUID(),...extra});
  const token=crypto.randomUUID();
  for(let i=0;i<2;i++)assert.equal((await decide('hide',{token})).ok,true);
  assert.equal((await account(reporter,'shortLookup',{clip})).clip,null);
  assert.equal((await decide('reply')).ok,true);
  assert.equal((await account(reporter,'caseList')).cases.find(r=>r.id===id).reply,'Reviewed evidence');
  assert.equal((await decide('suspend')).status,400);
  assert.equal((await decide('limitComment',{hours:25})).status,400);
  assert.equal((await decide('limitComment',{hours:24})).ok,true);
  assert.equal((await account(host,'shortComment',{clip})).status,403);
  for(const type of ['audio','video']){
    for(const uid of [host,other,mod])assert.equal((await room(uid,type,'join')).status,200);
    assert.equal((await room(host,type,'message',{text:'x'})).status,403);
    for(const action of ['mute','eject'])assert.equal((await room(mod,type,'supervisorLive',{action,uid:other,reason:'Room abuse',token:crypto.randomUUID()})).ok,true);
    assert.equal((await room(other,type,'poll')).status,403);
  }
  assert.equal(disconnects.length,4);
  assert.equal((await decide('limitLive',{hours:1})).ok,true);
  assert.equal((await account(host,'supervisorStart')).status,403);
  assert.equal((await room(host,'newroom','join')).status,403);
  assert.equal((await account(owner,'supervisorAccess')).unread>0,true);
  const roster=await account(owner,'supervisorRoster');
  assert.equal(roster.pending[0].id,id);assert.equal(roster.events.filter(e=>e.action==='hide').length,1);
  assert.equal((await account(mod,'supervisorResolve',{id,action:'restore',token:crypto.randomUUID()})).status,403);
  assert.equal((await account(owner,'supervisorResolve',{id,action:'restore',token:crypto.randomUUID()})).ok,true);
  assert.equal((await account(reporter,'shortLookup',{clip})).clip.id,clip);
  assert.equal((await mutate(owner,false)).ok,true);
  assert.equal((await account(mod,'supervisorQueue')).status,403);
  assert.equal((await room(mod,'audio','supervisorLive',{action:'mute',uid:host,token:crypto.randomUUID(),reason:'Test'})).status,403);
  q("UPDATE supervisor_event SET expires=unixepoch()-1 WHERE action IN ('limitLive','limitComment')").run();
  assert.equal((await account(host,'supervisorStart')).ok,true);
  assert.equal((await room(host,'audio','message',{text:'ok'})).status,200);
});

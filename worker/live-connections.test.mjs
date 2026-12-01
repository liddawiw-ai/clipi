import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {roomControls,roomStore} from './room-controls.mjs';

function fixture(){
  const sql=new DatabaseSync(':memory:');
  function prepare(query){
    return {query,bind(...args){
      const stmt=sql.prepare(query);
      return {run:()=>({meta:stmt.run(...args)}),all:()=>({results:stmt.all(...args)}),first:()=>stmt.get(...args)};
    }};
  }
  const db={prepare,batch:statements=>statements.map(s=>s.all?s.all():sql.exec(s.query))};
  const visits=new Map();
  function act(room,owner,user,op,extra={},path='/room-control'){
    const key=JSON.stringify([room,user]);
    if(!visits.has(key))visits.set(key,crypto.randomUUID());
    return roomControls({env:{PI_GIFTS_DB:db},room,user,ownerUid:owner,host:user===owner,type:'video',path,
      input:{op,name:user,session:visits.get(key),...extra},disconnect:async()=>{},json:(data,status=200)=>({...data,status}),
      mediaToken:async canPublish=>({canPublish})});
  }
  return {db,act,host:(name,op,extra)=>act(name,name,name,op,extra)};
}

test('automatic PK searches reserve one eligible host and retain ordinary PK acceptance and timing',async()=>{
  const {db,host,act}=fixture();
  await host('A','join');
  assert.equal((await host('A','pkAuto')).challenge,null);
  await host('B','join');
  await act('B','B','viewer','join');
  assert.equal((await act('B','B','viewer','pkAuto')).status,403);
  const [first,second]=await Promise.all([host('A','pkAuto'),host('B','pkAuto')]);
  const invite=first.challenge;
  assert.equal(invite.id,second.challenge.id);
  assert.equal(invite.expires-invite.created,60);
  assert.equal((await host(invite.toUid,'poll')).pkInvitationId,invite.id);
  await host(invite.toUid,'pkReject',{id:invite.id});
  assert.equal((await host(invite.fromUid,'pkAuto')).challenge,null);
  await host('C','join');
  const next=(await host(invite.fromUid,'pkAuto')).challenge;
  assert.equal(next.toUid,'C');
  const active=(await host('C','pkAccept',{id:next.id})).challenge;
  assert.equal(active.expires-active.started,300);
  assert.equal((await host(invite.fromUid,'pkEnd',{id:next.id,pendingOnly:true})).status,409);
  assert.equal((await host(invite.fromUid,'pkAuto')).challenge.id,next.id);
  assert.equal((await host('C','pkEnd',{id:next.id})).status,200);
  const q=await roomStore(db);
  await q('UPDATE room_member SET seen=0 WHERE uid=?','C').run();
  assert.equal((await host(invite.fromUid,'pkAuto')).challenge,null);
});

test('both host-call modes require acceptance, can be cancelled and release the guest seat without ending the broadcast',async()=>{
  const {act}=fixture(),host='studio';
  const cmd=(uid,op,extra,path)=>act('room',host,uid,op,extra,path);
  const self=(result,uid)=>result.people.find(person=>person.uid===uid);
  await cmd(host,'join');await cmd('guest','join');await cmd('other','join');
  assert.equal((await cmd('guest','request',{callMode:'unknown'})).status,400);
  for(const mode of ['audio','video']){
    await cmd('guest','request',{callMode:mode});
    assert.equal(self(await cmd(host,'poll'),'guest').callMode,mode);
    assert.equal((await cmd('guest','',{},'/token')).publisher,false);
    await cmd('guest','cancel');
    assert.equal(self(await cmd(host,'poll'),'guest').waiting,0);
    assert.equal((await cmd(host,'approve',{uid:'guest'})).status,409);
    await cmd('guest','request',{callMode:mode});
    await cmd(host,'reject',{uid:'guest'});
    assert.equal(self(await cmd('guest','poll'),'guest').waiting,0);
    await cmd('guest','request',{callMode:mode});
    assert.equal((await cmd('other','approve',{uid:'guest'})).status,403);
    assert.equal((await cmd(host,'approve',{uid:'guest'})).status,200);
    assert.equal((await cmd('guest','',{},'/token')).publisher,true);
    assert.equal((await cmd('other','request',{callMode:'audio'})).status,409);
    assert.equal((await cmd('guest','stepDown')).media.canPublish,false);
    assert.equal((await cmd(host,'',{},'/token')).publisher,true);
  }
});

test('PK directory uses mutual friends; accepting one request clears competition atomically',async()=>{
  const {db,host,act}=fixture(),q=await roomStore(db);
  for(const uid of ['host','a','b','c','d','offline'])await host(uid,'join',{avatar:'🌹'});
  await q("INSERT INTO short_profile VALUES('a','Alice','🌿')").run();
  await q("INSERT INTO short_follow VALUES('host','a'),('a','host'),('host','c')").run();
  await q("UPDATE room_member SET seen=0 WHERE uid='offline'").run();
  const call=(uid,op,options)=>host(uid,op,{picker:true,...options});
  const list=await call('host','pkList');
  assert.deepEqual(list.hosts.filter(p=>p.friend).map(p=>[p.uid,p.name,p.avatar]),[['a','Alice','🌿']]);
  assert.ok(!list.hosts.some(p=>p.uid==='offline'));
  assert.equal((await q('SELECT COUNT(*) AS n FROM pk_challenge').first()).n,0);
  const invite=(sender,to)=>call(sender,'pkInvite',{targetRoom:to});
  await Promise.all(['a','b','c'].map(sender=>invite(sender,'host')));
  assert.equal((await invite('a','host')).status,409);
  const invites=(await call('host','pkList')).incoming;
  assert.equal(invites.length,3);
  assert.equal((await host('host','poll')).pkInvitationCount,3);
  await act('host','host','viewer','join');
  assert.equal((await act('host','host','viewer','poll')).pkInvitationCount,0);
  const id=uid=>invites.find(i=>i.fromUid===uid).id;
  assert.equal((await call('d','pkAccept',{id:id('a')})).status,409);
  const rejected=await call('host','pkReject',{id:id('c')});
  assert.equal(rejected.incoming.length,2);
  assert.equal((await host('host','poll')).pkInvitationCount,2);
  await invite('d','a');
  const race=await Promise.all(['a','b'].map(uid=>call('host','pkAccept',{id:id(uid)})));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  assert.equal((await host('host','poll')).pkInvitationCount,0);
  const active=race.find(r=>r.status===200).challenge;
  assert.equal(active.expires-active.started,300);
  const loser=active.fromUid==='a'?'b':'a';
  assert.equal((await q('SELECT state FROM pk_challenge WHERE id=?',id(loser)).first()).state,'cancelled');
  if(active.fromUid==='a')assert.equal((await call('d','pkList')).challenge,null);
  assert.equal((await invite('c','host')).status,409);
  assert.equal((await call('host','pkEnd',{id:active.id})).status,200);
});

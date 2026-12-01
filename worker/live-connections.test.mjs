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

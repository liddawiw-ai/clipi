import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import {roomStore} from './room-controls.mjs';
import {phoneProfileCommunity} from './phone-profile-community.mjs';

async function fixture(t){
  const database=new DatabaseSync(':memory:');
  t.after(()=>database.close());
  function prepare(sql,args=[]){
    return {bind:(...values)=>prepare(sql,values),first:()=>database.prepare(sql).get(...args),
      all:()=>({results:database.prepare(sql).all(...args)}),run:()=>({meta:database.prepare(sql).run(...args)})};
  }
  const q=await roomStore({prepare,batch:statements=>statements.map(statement=>statement.all())});
  const call=(uid,action,fields={},date=Date.parse('2026-12-07T18:00Z'))=>
    phoneProfileCommunity(q,uid,{action,...fields},(data,status=200)=>({data,status}),date);
  return {call,q};
}

test('profile actions keep family changes and badge selection account-scoped',async t=>{
  const {call,q}=await fixture(t);
  const family=randomUUID();
  assert.equal((await call('owner','familyCreate',{name:'Clipi Family',nonce:family})).data.family.memberCount,1);
  await call('owner','familyCreate',{name:'Clipi Family',nonce:family});
  const pending=await call('guest','familyJoin',{id:family});
  assert.equal(pending.data.family,null);
  assert.equal(pending.data.families[0].requestStatus,'pending');
  await call('guest','familyJoin',{id:family});
  const before=await call('owner','family');
  assert.equal(before.data.family.memberCount,1);
  assert.equal(before.data.family.requests.length,1);
  const id=before.data.family.requests[0].id;
  assert.equal((await call('guest','familyDecision',{id,decision:'accepted'})).status,403);
  assert.equal((await call('owner','familyDecision',{id,decision:'accepted'})).data.family.memberCount,2);
  assert.equal((await call('owner','familyDecision',{id,decision:'accepted'})).data.family.memberCount,2);
  assert.equal((await call('guest','family')).data.family.id,family);
  assert.equal((await call('guest','family')).data.family.requests,undefined);
  assert.equal((await call('guest','familyNotice',{notice:'unapproved'})).status,403);
  assert.equal((await call('owner','familyNotice',{notice:'Welcome'})).data.family.notice,'Welcome');
  assert.equal((await call('guest','familyLeave')).data.family,null);
  assert.equal((await call('owner','familyLeave')).data.family.memberCount,1);

  assert.equal((await call('owner','checkin')).data.claimed,true);
  assert.equal((await call('owner','checkin')).data.total,1);
  assert.equal((await call('guest','daily')).data.total,0);
  assert.equal((await call('owner','badges',{featured:['first-moment']})).status,400);
  const nonce=randomUUID();
  await call('owner','momentPost',{body:'Hello Clipi',nonce});
  await call('owner','momentPost',{body:'Hello Clipi',nonce});
  const moments=(await call('guest','moments')).data.rows;
  assert.equal(moments.length,1);
  assert.equal((await call('owner','badges',{featured:['first-moment']})).data.featured[0],'first-moment');
  await call('guest','momentLike',{id:moments[0].id,on:true});
  await call('guest','momentLike',{id:moments[0].id,on:true});
  assert.equal((await call('owner','moments')).data.rows[0].likes,1);
  assert.equal((await call('guest','moments',{following:true})).data.rows.length,0);
  q("INSERT INTO short_follow(viewer,owner) VALUES('guest','owner')").run();
  assert.equal((await call('guest','moments',{following:true})).data.rows.length,1);
  await call('guest','momentDelete',{id:moments[0].id});
  assert.equal((await call('owner','moments')).data.rows.length,1);
  q("INSERT INTO direct_block(uid,peer) VALUES('owner','guest')").run();
  assert.equal((await call('guest','moments')).data.rows.length,0);
  assert.equal((await call('guest','profile',{owner:'owner'})).status,404);
  await call('owner','momentDelete',{id:moments[0].id});
  assert.deepEqual((await call('owner','profile')).data.featured,[]);
});

test('only one approval can take the fiftieth family seat and rejection stays visible',async t=>{
  const {call,q}=await fixture(t);
  const family=randomUUID();
  await call('owner','familyCreate',{name:'Capacity test',nonce:family});
  for(let i=0;i<48;i++)await q('INSERT INTO phone_family_member(uid,family) VALUES(?,?)','existing-'+i,family).run();
  await call('first','familyJoin',{id:family});
  await call('second','familyJoin',{id:family});
  const {data}=await call('owner','family');
  assert.equal(data.memberLimit,50);
  assert.equal(data.family.memberCount,49);
  const [first,second]=data.family.requests;
  const approvals=await Promise.all([first,second].map(request=>
    call('owner','familyDecision',{id:request.id,decision:'accepted'})));
  assert.deepEqual(approvals.map(result=>result.status).sort(),[200,409]);
  assert.equal((await call('owner','family')).data.family.memberCount,50);
  assert.equal((await call('late','familyJoin',{id:family})).status,409);
  const remaining=(await call('owner','family')).data.family.requests[0];
  assert.equal((await call('owner','familyDecision',{id:remaining.id,decision:'rejected'})).status,200);
  assert.equal((await call('owner','familyDecision',{id:remaining.id,decision:'accepted'})).status,409);
  const after=await Promise.all(['first','second'].map(uid=>call(uid,'family')));
  const declined=after.find(result=>!result.data.family);
  assert.equal(declined.data.families[0].requestStatus,'rejected');
  assert.equal((await call('owner','family')).data.family.memberCount,50);
});

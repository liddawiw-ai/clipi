import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {clipiFpsAccount,clipiFpsSchema} from './clipi-fps-online.mjs';
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE public_numbers(uid TEXT,cost INTEGER);CREATE TABLE pi_account_deletion(uid TEXT);CREATE TABLE short_profile(uid TEXT,name TEXT);CREATE TABLE direct_block(uid TEXT,peer TEXT,blocked INTEGER);'+clipiFpsSchema);
 const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>db.prepare(sql).run(...args)});
 const D1={prepare(sql){return {bind(...a){return q(sql,...a)}}}};
 for(const uid of ['pi:a','pi:b','pi:c']){db.prepare('INSERT INTO public_numbers VALUES(?,0)').run(uid);db.prepare('INSERT INTO short_profile VALUES(?,?)').run(uid,uid.slice(3))}
 let now=Date.now();return {db,addTime:n=>now+=n,async act(uid,action='join',body={},over={}){const r=await clipiFpsAccount({q,env:{PI_GIFTS_NETWORK:'mainnet',CLIPI_ARENA_ENABLED:'1',PI_GIFTS_DB:D1},uid,input:{accountUid:uid,action,body},verified:true,mobile:false,clock:()=>now,...over});return {status:r.status,data:await r.json()}}};
}
test('only verified admitted Pi accounts, no Android or mismatched identity',async t=>{
 const f=fixture(t);
 for(const over of [{verified:false},{mobile:true},{input:{accountUid:'pi:b',action:'join',body:{}}}])assert.equal((await f.act('pi:a','join',{},over)).status,403);
 assert.equal((await f.act('pi:missing')).status,403);
});
test('two actual accounts enter same isolated room, no account ids in response, leave ends round',async t=>{
 const f=fixture(t),a=await f.act('pi:a'),b=await f.act('pi:b');assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(b.data.room,a.data.room);assert.equal(b.data.phase,'live');assert.equal(b.data.count,2);assert.ok(!JSON.stringify(b.data).includes('pi:a'));
 assert.notEqual(a.data.self,b.data.self);f.addTime(1000);let r=await f.act('pi:a','tick',{room:a.data.room,seq:1,play:true});assert.equal(r.data.players.find(p=>p.id===r.data.self).started,true);
 await f.act('pi:b','leave',{room:b.data.room});f.addTime(1000);r=await f.act('pi:a','tick',{room:a.data.room,seq:2,play:true});assert.equal(r.data.phase,'ended');
});
test('blocked accounts enter separate rooms, foreign account denied and deleted denied',async t=>{
 const f=fixture(t);f.db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('pi:b','pi:a');
 const a=await f.act('pi:a'),b=await f.act('pi:b');assert.notEqual(a.data.room,b.data.room);
 assert.equal((await f.act('pi:c','tick',{room:a.data.room,seq:1})).status,404);
 f.db.prepare('INSERT INTO pi_account_deletion VALUES(?)').run('pi:a');assert.equal((await f.act('pi:a','tick',{room:a.data.room,seq:1})).status,403);
});

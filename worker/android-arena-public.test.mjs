import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {publicArenaSchema,publicArenaDeletionSchema,publicQueueOperation,publicMember,publicMembers,publicPairBlocked,standaloneArenaAccount} from './android-arena-public.mjs';
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("CREATE TABLE registration_access(uid TEXT PRIMARY KEY);CREATE TABLE support_case(uid,kind);CREATE TABLE case_action(target,action,lifted_by);CREATE TABLE account_freeze(target,expires);CREATE TABLE short_profile(uid,name);CREATE TABLE direct_block(uid,peer,blocked);"+publicArenaSchema+";"+publicArenaDeletionSchema);
 const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>db.prepare(sql).run(...args)});
 const D1={batch:async statements=>statements.map(s=>s.run())};
 let time=Date.now(),visits=new Map();
 const visit=uid=>{if(!visits.has(uid))visits.set(uid,crypto.randomUUID());return visits.get(uid)};
 const add=uid=>db.prepare('INSERT INTO registration_access VALUES(?)').run(uid);
 const ask=async(uid,action='join',v=visit(uid))=>{const r=await publicQueueOperation(q,D1,{uid,action,visit:v},time);return {status:r.status,...await r.json()}};
 return {db,q,D1,ask,visit,add,now:()=>time,advance:ms=>time+=ms};
}
test('two real registered accounts match privately, no solo or anonymous match',async t=>{
 const f=setup(t);f.add('phone:a');f.add('phone:b');f.add('pi:fake');assert.equal((await f.ask('pi:fake')).status,400);
 assert.equal((await f.ask('phone:a')).status,'waiting');assert.equal((await f.ask('phone:missing')).status,403);
 const b=await f.ask('phone:b'),a=await f.ask('phone:a','poll');assert.equal(a.status,'matched');assert.equal(a.room,b.room);
 assert.equal((await publicMembers(f.q,a.room,f.now())).length,2);
 assert.equal(await publicMember(f.q,'phone:a',a.room,crypto.randomUUID(),f.now()),undefined);
 assert.equal((await f.ask('phone:a','poll',crypto.randomUUID())).status,409);
 await f.ask('phone:a','cancel');assert.equal((await publicMembers(f.q,a.room,f.now())).length,1);
});
test('mutual blocks in either direction, moderation, stale leases and deletion prevent pairing',async t=>{
 const f=setup(t);for(const u of ['phone:a','phone:b','phone:c'])f.add(u);
 f.db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('phone:b','phone:a');
 assert.equal((await f.ask('phone:a')).status,'waiting');assert.equal((await f.ask('phone:b')).status,'waiting');
 f.advance(46000);assert.equal((await f.ask('phone:c')).status,'waiting');
 f.db.prepare("INSERT INTO case_action VALUES(?,'suspend',NULL)").run('phone:a');assert.equal((await f.ask('phone:a')).status,403);
 const b=await f.ask('phone:b');assert.equal(b.status,'matched');
 f.db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('phone:c','phone:b');assert.equal(await publicPairBlocked(f.q,b.room),true);
 f.db.prepare("INSERT INTO support_case VALUES(?,'deletion')").run('phone:b');assert.equal(await publicMember(f.q,'phone:b',b.room,f.visit('phone:b'),f.now()),undefined);
});
test('queue batch admits no more than twenty distinct compatible registered accounts',async t=>{
 const f=setup(t);for(let i=0;i<24;i++){const u='phone:'+i;f.add(u);f.db.prepare('INSERT INTO android_arena_queue(uid,visit,name,seen_ms) VALUES(?,?,?,?)').run(u,f.visit(u),u,f.now())}
 const a=await f.ask('phone:0','poll');assert.equal(a.status,'matched');assert.equal((await publicMembers(f.q,a.room,f.now())).length,20);
 const pending=f.db.prepare('SELECT COUNT(*) AS n FROM android_arena_queue WHERE room IS NULL').get().n;assert.equal(pending,4);
});
test('standalone account API requires matching verified Android account and rejects Pi',async t=>{
 const f=setup(t);f.add('phone:a');
 const options={q:f.q,env:{},uid:'phone:a',input:{op:'androidArenaPublicQueue',accountUid:'phone:a',action:'join',visit:f.visit('phone:a')},verified:true,mobile:true,arenaEnabled:()=>true};
 for(const override of [{verified:false},{mobile:false},{input:{...options.input,accountUid:'phone:b'}},{uid:'pi:a'}])assert.equal((await standaloneArenaAccount({...options,...override})).status,403);
});

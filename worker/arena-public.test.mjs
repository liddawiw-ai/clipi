import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {publicArenaSchema,publicArenaDeletionSchema,publicQueueOperation,publicMember,publicMembers,publicPairBlocked,standaloneArenaAccount} from './arena-public.mjs';
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("CREATE TABLE public_numbers(uid TEXT,cost INTEGER);CREATE TABLE pi_account_deletion(uid TEXT PRIMARY KEY);CREATE TABLE case_action(target,action,lifted_by);CREATE TABLE account_freeze(target,expires);CREATE TABLE short_profile(uid,name);CREATE TABLE direct_block(uid,peer,blocked);"+publicArenaSchema+";"+publicArenaDeletionSchema);
 const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>db.prepare(sql).run(...args)});
 const D1={batch:async statements=>statements.map(s=>s.run())};
 let time=Date.now(),visits=new Map();
 const visit=uid=>{if(!visits.has(uid))visits.set(uid,crypto.randomUUID());return visits.get(uid)};
 const add=uid=>db.prepare('INSERT INTO public_numbers VALUES(?,0)').run(uid);
 const ask=async(uid,action='join',v=visit(uid))=>{const r=await publicQueueOperation(q,D1,{uid,action,visit:v},time);return {status:r.status,...await r.json()}};
 return {db,q,D1,ask,visit,add,now:()=>time,advance:ms=>time+=ms};
}
test('two real registered accounts match privately, no solo or anonymous match',async t=>{
 const f=setup(t);f.add('pi:a');f.add('pi:b');
 assert.equal((await f.ask('pi:a')).status,'waiting');assert.equal((await f.ask('pi:missing')).status,403);
 const b=await f.ask('pi:b'),a=await f.ask('pi:a','poll');assert.equal(a.status,'matched');assert.equal(a.room,b.room);
 assert.equal((await publicMembers(f.q,a.room,f.now())).length,2);
 assert.equal(await publicMember(f.q,'pi:a',a.room,crypto.randomUUID(),f.now()),undefined);
 assert.equal((await f.ask('pi:a','poll',crypto.randomUUID())).status,409);
 await f.ask('pi:a','cancel');assert.equal((await publicMembers(f.q,a.room,f.now())).length,1);
});
test('mutual blocks in either direction, moderation, stale leases and deletion prevent pairing',async t=>{
 const f=setup(t);for(const u of ['pi:a','pi:b','pi:c'])f.add(u);
 f.db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('pi:b','pi:a');
 assert.equal((await f.ask('pi:a')).status,'waiting');assert.equal((await f.ask('pi:b')).status,'waiting');
 f.advance(46000);assert.equal((await f.ask('pi:c')).status,'waiting');
 f.db.prepare("INSERT INTO case_action VALUES(?,'suspend',NULL)").run('pi:a');assert.equal((await f.ask('pi:a')).status,403);
 const b=await f.ask('pi:b');assert.equal(b.status,'matched');
 f.db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('pi:c','pi:b');assert.equal(await publicPairBlocked(f.q,b.room),true);
 f.db.prepare('INSERT INTO pi_account_deletion VALUES(?)').run('pi:b');assert.equal(await publicMember(f.q,'pi:b',b.room,f.visit('pi:b'),f.now()),undefined);
});
test('queue batch admits no more than twenty distinct compatible registered accounts',async t=>{
 const f=setup(t);for(let i=0;i<24;i++){const u='pi:'+i;f.add(u);f.db.prepare('INSERT INTO clipi_arena_queue(uid,visit,name,seen_ms) VALUES(?,?,?,?)').run(u,f.visit(u),u,f.now())}
 const a=await f.ask('pi:0','poll');assert.equal(a.status,'matched');assert.equal((await publicMembers(f.q,a.room,f.now())).length,20);
 const pending=f.db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_queue WHERE room IS NULL').get().n;assert.equal(pending,4);
});
test('standalone account API requires matching verified Pi account and rejects Android',async t=>{
 const f=setup(t);f.add('pi:a');
 const options={q:f.q,env:{},uid:'pi:a',input:{op:'arenaPublicQueue',accountUid:'pi:a',action:'join',visit:f.visit('pi:a')},verified:true,mobile:false,arenaEnabled:()=>true};
 for(const override of [{verified:false},{mobile:true},{input:{...options.input,accountUid:'pi:b'}},{uid:'native:a'}])assert.equal((await standaloneArenaAccount({...options,...override})).status,403);
});
test('solo fallback releases only an unmatched lease; no ranked round is created',async t=>{
 const f=setup(t);f.add('pi:a');
 assert.equal((await f.ask('pi:a')).status,'waiting');
 f.advance(9000);
 assert.equal((await f.ask('pi:a','practice')).status,'practice');
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_queue').get().n,0);
 assert.equal((await f.ask('pi:a','practice')).status,'idle');
});
test('a real matched pair takes priority over the fallback request',async t=>{
 const f=setup(t);f.add('pi:a');f.add('pi:b');
 await f.ask('pi:a');
 const b=await f.ask('pi:b');assert.equal(b.status,'matched');
 const a=await f.ask('pi:a','practice');assert.equal(a.status,'matched');assert.equal(a.room,b.room);
 assert.equal((await publicMembers(f.q,a.room,f.now())).length,2);
});
test('a blocked incompatible account cannot enter the other player’s solo fallback',async t=>{
 const f=setup(t);f.add('pi:a');f.add('pi:b');
 f.db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('pi:a','pi:b');
 await f.ask('pi:a');await f.ask('pi:b');
 assert.equal((await f.ask('pi:a','practice')).status,'practice');
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_queue').get().n,1);
 assert.equal((await f.ask('pi:b','poll')).status,'waiting');
});

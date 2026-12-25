import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {arcadeProgressAccount,arcadeProgressSchema,arcadeProgressDeletionSchema} from './arcade-progress.mjs';
function setup(t){
  const db=new DatabaseSync(':memory:'); t.after(()=>db.close());
  db.exec('CREATE TABLE pi_account_deletion(uid PRIMARY KEY)');
  db.exec(arcadeProgressSchema);db.exec(arcadeProgressDeletionSchema);
  const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)});
  const ask=(op,kind='guardian',stage,uid='pi:pilot',verified=true,mobile=false,expectedUid=uid)=>arcadeProgressAccount(q,uid,{op,kind,accountUid:expectedUid,completedStage:stage},(data,status=200)=>({data,status}),verified,mobile);
  return {db,ask};
}
test('Guardian stage checkpoints increment on completion, never skip or reset by replay',async t=>{
  const {ask}=setup(t),read=()=>ask('arcadeProgress'),clear=s=>ask('arcadeStageClear','guardian',s);
  assert.deepEqual(await read(),{status:200,data:{nextStage:1}});
  assert.equal((await clear(5)).status,409);
  for(let stage=1;stage<=5;stage++){
    assert.equal((await clear(stage)).data.nextStage,stage+1);
    assert.equal((await clear(stage)).data.nextStage,stage+1);
  }
  assert.equal((await read()).data.nextStage,6);
  assert.equal((await clear(1)).data.nextStage,6);
  for(const stage of [0,-1,2.1,'6',1_000_000])assert.equal((await clear(stage)).status,400);
  assert.equal((await read()).data.nextStage,6);
});
test('Rally completion capped at all three courses; different game and accounts stay isolated',async t=>{
  const {ask}=setup(t);
  for(let course=1;course<=3;course++)assert.equal((await ask('arcadeStageClear','rally',course)).data.nextStage,course+1);
  assert.equal((await ask('arcadeStageClear','rally',4)).status,400);
  assert.equal((await ask('arcadeProgress','rally')).data.nextStage,4);
  assert.equal((await ask('arcadeProgress','guardian')).data.nextStage,1);
  assert.equal((await ask('arcadeProgress','rally',null,'pi:other')).data.nextStage,1);
  assert.equal((await ask('arcadeProgress','arena')).status,400);
});
test('only verified matching Pi identity can read/change progress and deletion clears it',async t=>{
  const {db,ask}=setup(t);
  assert.equal((await ask('arcadeStageClear','guardian',1,'native:phone',false,true)).status,403);
  assert.equal((await ask('arcadeStageClear','guardian',1,'pi:pilot',true,true)).status,403);
  assert.equal((await ask('arcadeStageClear','guardian',1,'pi:pilot',false,false)).status,403);
  assert.equal((await ask('arcadeStageClear','guardian',1,'pi:other',true,false,'pi:pilot')).status,403);
  await Promise.all(Array.from({length:8},()=>ask('arcadeStageClear','guardian',1)));
  assert.equal((await ask('arcadeProgress')).data.nextStage,2);
  db.prepare('INSERT INTO pi_account_deletion VALUES(?)').run('pi:pilot');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM arcade_progress').get().n,0);
  assert.equal((await ask('arcadeProgress')).status,403);
  assert.equal((await ask('arcadeStageClear','guardian',2)).status,403);
});

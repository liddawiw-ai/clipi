import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {androidArcadeProgress,androidArcadeProgressSchema,androidArcadeDeletionSchema} from './android-arcade-progress.mjs';
import {communityPath} from './community-path.mjs';
function fixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec("CREATE TABLE registration_access(uid PRIMARY KEY);INSERT INTO registration_access VALUES('phone-a'),('phone-b'),('pi:a');CREATE TABLE support_case(uid,kind);CREATE TABLE case_action(target,action,lifted_by);CREATE TABLE account_freeze(target,expires)");
  db.exec(androidArcadeProgressSchema);db.exec(androidArcadeDeletionSchema);
  const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)});
  const ask=(op='androidArcadeProgress',kind='guardian',stage,uid='phone-a',expected=uid,auth={verified:true,mobile:true,attested:true})=>androidArcadeProgress(q,uid,{op,kind,accountUid:expected,completedStage:stage},(data,status=200)=>({data,status}),auth);
  return {db,ask};
}
test('Android checkpoint is monotonic, concurrent-safe, and separate from other game/account',async t=>{
 const {ask}=fixture(t);
 assert.equal((await ask()).data.nextStage,1);
 assert.equal((await ask('androidArcadeStageClear','guardian',5)).status,409);
 await Promise.all(Array.from({length:8},()=>ask('androidArcadeStageClear','guardian',1)));
 for(let stage=2;stage<=5;stage++)assert.equal((await ask('androidArcadeStageClear','guardian',stage)).data.nextStage,stage+1);
 assert.equal((await ask()).data.nextStage,6);
 assert.equal((await ask('androidArcadeStageClear','guardian',1)).data.nextStage,6);
 assert.equal((await ask('androidArcadeProgress','guardian',null,'phone-b')).data.nextStage,1);
 assert.equal((await ask('androidArcadeProgress','rally')).data.nextStage,1);
 for(let stage=1;stage<=3;stage++)assert.equal((await ask('androidArcadeStageClear','rally',stage)).data.nextStage,stage+1);
 assert.equal((await ask('androidArcadeStageClear','rally',4)).status,400);
});
test('Android account, attestation, age, moderation and deletion are enforced',async t=>{
 const {ask,db}=fixture(t),op='androidArcadeStageClear';
 for(const [uid,expected,auth] of [['pi:a','pi:a',{verified:true,mobile:true,attested:true}],['phone-a','phone-b',{verified:true,mobile:true,attested:true}],['phone-a','phone-a',{verified:true,mobile:true}],['phone-a','phone-a',{verified:true,attested:true}],['phone-c','phone-c',{verified:true,mobile:true,attested:true}]])
  assert.equal((await ask(op,'guardian',1,uid,expected,auth)).status,403);
 assert.equal((await ask(op,'guardian',1)).status,200);
 db.exec("INSERT INTO account_freeze VALUES('phone-a',NULL)");
 assert.equal((await ask()).status,403);
 db.exec("DELETE FROM account_freeze;INSERT INTO support_case VALUES('phone-a','deletion')");
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM android_arcade_progress').get().n,0);
 assert.equal((await ask()).status,403);
 assert.equal((await ask('androidArcadeProgress','guardian',null,'phone-b')).status,200);
 assert.equal(communityPath('/account-number',{op:'androidArcadeProgress'}),'/mobile-community/account-number');
 assert.equal(communityPath('/account-number',{op:'arcadeProgress'}),'/account-number');
});

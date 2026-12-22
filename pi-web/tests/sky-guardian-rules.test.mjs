import test from 'node:test';
import assert from 'node:assert/strict';
import {canClearStage,nextCombo,shotPattern,stageProgress,stageRules,upgradeLevel,waveCount} from '../sky-guardian-rules.mjs';

test('weapon progression fires the specified fan patterns and stays capped',()=>{
  assert.deepEqual(shotPattern(1),[0]);
  assert.equal(shotPattern(2).length,2);
  assert.equal(shotPattern(3).length,3);
  assert.equal(shotPattern(4).length,5);
  assert.deepEqual(shotPattern(99),shotPattern(4));
  assert.equal(upgradeLevel(3),4);
  assert.equal(upgradeLevel(4),4);
});

test('stages scale enemies and schedule a stronger boss every third stage',()=>{
  assert.equal(stageRules(1).boss,false);
  assert.equal(stageRules(3).boss,true);
  assert.equal(stageRules(6).boss,true);
  assert.ok(stageRules(8).spawnInterval<stageRules(2).spawnInterval);
  assert.ok(stageRules(8).enemyHealth>stageRules(2).enemyHealth);
  assert.ok(stageRules(6).bossHealth>stageRules(3).bossHealth);
});

test('each stage schedules three waves and a 60 to 120 second active countdown',()=>{
  assert.deepEqual([1,2,3,4,5,100].map(stage=>stageRules(stage).waveDuration*waveCount),[60,75,90,105,120,120]);
  const rules=stageRules(1);
  assert.deepEqual(stageProgress(rules,0),{wave:1,secondsLeft:60});
  assert.deepEqual(stageProgress(rules,20),{wave:2,secondsLeft:40});
  assert.deepEqual(stageProgress(rules,40),{wave:3,secondsLeft:20});
  assert.deepEqual(stageProgress(rules,67),{wave:3,secondsLeft:0});
});

test('an empty arena cannot end a stage early and a boss must be defeated',()=>{
  const first=stageRules(1),boss=stageRules(3);
  const alive={hearts:1,enemies:[],bossDefeated:false};
  assert.equal(canClearStage(first,{...alive,elapsed:10}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:59.99}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:60}),true);
  assert.equal(canClearStage(boss,{...alive,elapsed:70,bossDefeated:true}),false);
  assert.equal(canClearStage(boss,{...alive,elapsed:90}),false);
  assert.equal(canClearStage(boss,{...alive,elapsed:90,bossDefeated:true}),true);
  assert.equal(canClearStage(boss,{...alive,elapsed:90,bossDefeated:true,hearts:0}),false);
});

test('combo continues inside the window and resets after a long pause',()=>{
  assert.equal(nextCombo(4,2),5);
  assert.equal(nextCombo(4,3),1);
});

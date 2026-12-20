import test from 'node:test';
import assert from 'node:assert/strict';
import {nextCombo,shotPattern,stageRules,upgradeLevel} from '../sky-guardian-rules.mjs';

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
  assert.deepEqual(stageRules(1),{
    enemyCount:5,enemySpeed:99,enemyHealth:1,boss:false,bossHealth:23,bossSpeed:71,
  });
  assert.equal(stageRules(3).boss,true);
  assert.equal(stageRules(6).boss,true);
  assert.ok(stageRules(8).enemyCount>stageRules(2).enemyCount);
  assert.ok(stageRules(8).enemyHealth>stageRules(2).enemyHealth);
  assert.ok(stageRules(6).bossHealth>stageRules(3).bossHealth);
});

test('combo continues inside the window and resets after a long pause',()=>{
  assert.equal(nextCombo(4,2),5);
  assert.equal(nextCombo(4,3),1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {canClearStage,nextCombo,shotPattern,stageProgress,stageRules,upgradeLevel,waveCount,movePlayer,playerBounds,projectileSpeed,fireInterval,circlesOverlap,segmentHits} from '../sky-guardian-rules.mjs';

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

test('each stage schedules three waves and a 105 to 195 second active countdown',()=>{
  assert.deepEqual([1,2,3,4,5,100].map(stage=>stageRules(stage).waveDuration*waveCount),[105,123,141,159,177,195]);
  const rules=stageRules(1);
  assert.deepEqual(stageProgress(rules,0),{wave:1,secondsLeft:105});
  assert.deepEqual(stageProgress(rules,35),{wave:2,secondsLeft:70});
  assert.deepEqual(stageProgress(rules,70),{wave:3,secondsLeft:35});
  assert.deepEqual(stageProgress(rules,111),{wave:3,secondsLeft:0});
});

test('an empty arena cannot end a stage early and a boss must be defeated',()=>{
  const first=stageRules(1),boss=stageRules(3);
  const alive={hearts:1,enemies:[],bossDefeated:false};
  assert.equal(canClearStage(first,{...alive,elapsed:10}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:104.99}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:105}),true);
  assert.equal(canClearStage(boss,{...alive,elapsed:70,bossDefeated:true}),false);
  assert.equal(canClearStage(boss,{...alive,elapsed:141}),false);
  assert.equal(canClearStage(boss,{...alive,elapsed:141,bossDefeated:true}),true);
  assert.equal(canClearStage(boss,{...alive,elapsed:141,bossDefeated:true,hearts:0}),false);
});

test('combo continues inside the window and resets after a long pause',()=>{
  assert.equal(nextCombo(4,2),5);
  assert.equal(nextCombo(4,3),1);
});

test('the guardian moves and clamps on both axes with diagonal speed normalized',()=>{
  const p={x:160,y:400,targetX:null,targetY:null};
  movePlayer(p,{up:true,right:true},.1,390,844);
  assert.ok(p.y<400&&p.x>160);
  assert.ok(Math.abs(Math.hypot(p.x-160,p.y-400)-31.5)<1e-6);
  movePlayer(p,{down:true,left:true},.1,390,844);
  assert.ok(Math.abs(p.y-400)<1e-6&&Math.abs(p.x-160)<1e-6);
  p.targetX=1000;p.targetY=-10;movePlayer(p,{},1,390,844);
  const bounds=playerBounds(390,844);
  assert.equal(p.x,bounds.right);assert.equal(p.y,bounds.top);
  p.targetX=-1;p.targetY=1000;movePlayer(p,{},1,390,844);
  assert.equal(p.x,bounds.left);assert.equal(p.y,bounds.bottom);
  assert.ok(bounds.bottom<844-140);
});
test('faster auto fire keeps power-up progression, and swept collisions prevent tunneling',()=>{
  assert.ok(projectileSpeed>520);
  assert.ok(fireInterval(1)<.44&&fireInterval(4)<fireInterval(1));
  assert.ok(fireInterval(99)>=.078);
  assert.equal(circlesOverlap(0,0,0,100,28),false);
  assert.equal(circlesOverlap(0,0,0,15,28),true);
  assert.equal(segmentHits(0,30,0,0,0,15,4),true);
  assert.equal(segmentHits(0,30,0,0,15,15,4),false);
});

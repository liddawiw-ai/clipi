import test from 'node:test';
import assert from 'node:assert/strict';
import {canClearStage,nextCombo,shotPattern,stageProgress,stageRules,upgradeLevel,waveCount,movePlayer,playerBounds,projectileSpeed,fireInterval,circlesOverlap,segmentHits,aidDurations,pickupKinds,waveAidKind,applyPickup,tickAids,enemyMotionFactor,movePickup,formationRow,shouldSpawnFinalBoss,bossDimensions,bossHitSegment} from '../sky-guardian-rules.mjs';

test('weapon progression fires the specified fan patterns and stays capped',()=>{
  assert.deepEqual(shotPattern(1),[-7,7]);
  assert.equal(shotPattern(2).length,3);
  assert.equal(shotPattern(3).length,4);
  assert.equal(shotPattern(4).length,5);
  assert.deepEqual(shotPattern(99),shotPattern(4));
  assert.equal(upgradeLevel(3),4);
  assert.equal(upgradeLevel(4),4);
});

test('stages scale enemies and always schedule a stronger final boss',()=>{
  assert.equal(stageRules(1).boss,true);
  assert.equal(stageRules(3).boss,true);
  assert.equal(stageRules(6).boss,true);
  assert.ok(stageRules(8).spawnInterval<stageRules(2).spawnInterval);
  assert.ok(stageRules(8).enemyHealth>stageRules(2).enemyHealth);
  assert.ok(stageRules(6).bossHealth>stageRules(3).bossHealth);
});

test('each stage schedules three waves and a 120 to 210 second active countdown',()=>{
  assert.deepEqual([1,2,3,4,5,100].map(stage=>stageRules(stage).waveDuration*waveCount),[120,138,156,174,192,210]);
  const rules=stageRules(1);
  assert.deepEqual(stageProgress(rules,0),{wave:1,secondsLeft:120});
  assert.deepEqual(stageProgress(rules,40),{wave:2,secondsLeft:80});
  assert.deepEqual(stageProgress(rules,80),{wave:3,secondsLeft:40});
  assert.deepEqual(stageProgress(rules,126),{wave:3,secondsLeft:0});
});

test('an empty arena cannot end a stage early and a boss must be defeated',()=>{
  const first=stageRules(1),boss=stageRules(3);
  const alive={hearts:1,enemies:[],bossDefeated:false};
  assert.equal(canClearStage(first,{...alive,elapsed:10}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:119.99}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:120}),false);
  assert.equal(canClearStage(first,{...alive,elapsed:120,bossDefeated:true}),true);
  assert.equal(canClearStage(boss,{...alive,elapsed:70,bossDefeated:true}),false);
  assert.equal(canClearStage(boss,{...alive,elapsed:156}),false);
  assert.equal(canClearStage(boss,{...alive,elapsed:156,bossDefeated:true}),true);
  assert.equal(canClearStage(boss,{...alive,elapsed:156,bossDefeated:true,hearts:0}),false);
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

test('two new aid drops alternate and coexist with all original collectible upgrades',()=>{
  assert.deepEqual([1,2,3].map(w=>waveAidKind(1,w)),['magnet','slow','magnet']);
  assert.deepEqual([1,2,3].map(w=>waveAidKind(2,w)),['slow','magnet','slow']);
  assert.equal(pickupKinds.length,8);
  const s={hearts:3,weapon:1,power:1,fireSpeed:1,shield:0,aids:{magnet:0,slow:0}};
  for(const kind of pickupKinds.filter(kind=>kind!=='pulse'))applyPickup(s,kind);
  assert.deepEqual(s,{hearts:4,weapon:2,power:2,fireSpeed:2,shield:5,aids:{magnet:aidDurations.magnet,slow:aidDurations.slow}});
  applyPickup(s,'magnet');assert.equal(s.aids.magnet,8);
  tickAids(s.aids,6);
  assert.deepEqual(s.aids,{magnet:2,slow:0});
  assert.equal(enemyMotionFactor(s.aids),1);
  tickAids(s.aids,10);assert.deepEqual(s.aids,{magnet:0,slow:0});
});
test('magnet draws nearby supplies only and slow field only modifies hostile motion time',()=>{
  const p={x:100,y:100,targetX:null,targetY:null};
  const near={x:160,y:100,vy:55},far={x:280,y:100,vy:55};
  movePickup(near,p,{magnet:8},.1);
  assert.ok(near.x<160&&near.y===100);
  movePickup(far,p,{magnet:8},.1);
  assert.equal(far.x,280);assert.equal(far.y,105.5);
  movePickup(near,p,{magnet:0},.2);assert.ok(near.y>100);
  assert.equal(enemyMotionFactor({slow:6}),.60);
  assert.equal(enemyMotionFactor({slow:0}),1);
  movePlayer(p,{right:true},.1,390,844);
  assert.equal(p.x,131.5);
});

test('every stage ends with one boss only after the organized enemy rows clear',()=>{
  for(const stage of [1,2,3,25]){
    const rules=stageRules(stage),duration=rules.waveDuration*waveCount;
    assert.equal(shouldSpawnFinalBoss(rules,{elapsed:duration-.01,enemies:[],boss:null,bossDefeated:false}),false);
    assert.equal(shouldSpawnFinalBoss(rules,{elapsed:duration,enemies:[{}],boss:null,bossDefeated:false}),false);
    assert.equal(shouldSpawnFinalBoss(rules,{elapsed:duration,enemies:[],boss:null,bossDefeated:false}),true);
    assert.equal(shouldSpawnFinalBoss(rules,{elapsed:duration,enemies:[],boss:{},bossDefeated:false}),false);
    assert.equal(shouldSpawnFinalBoss(rules,{elapsed:duration,enemies:[],boss:null,bossDefeated:true}),false);
  }
  const boss={x:195,y:180},d=bossDimensions(390);
  assert.ok(d.width>245&&d.width<330);
  assert.equal(bossHitSegment(195,250,195,150,boss,390),true);
  assert.equal(bossHitSegment(380,250,380,150,boss,390),false);
});
test('formation rows share speed and type and preserve ordered equal spacing on mobile',()=>{
  for(const width of [320,390,844])for(const wave of [1,2,3]){
    const row=formationRow(1,wave,0,width);
    assert.ok(row.count>=2&&row.count<=5);assert.equal(row.lanes.length,row.count);
    let spacing=row.lanes[1]-row.lanes[0];
    for(let i=2;i<row.count;i++)assert.ok(Math.abs(row.lanes[i]-row.lanes[i-1]-spacing)<1e-8);
    assert.ok(row.lanes[0]*width>=28&&(1-row.lanes.at(-1))*width>=28);assert.ok(row.speedScale>=1);
  }
});
test('pulse is earned support and only clears nearby hostile orbs',()=>{
  const state={player:{x:100,y:200},hostile:[{x:130,y:200},{x:300,y:200}],pulse:0,score:44,hearts:2,weapon:2};
  applyPickup(state,'pulse');assert.deepEqual(state.hostile,[{x:300,y:200}]);assert.equal(state.pulse,.75);
  assert.equal(state.score,44);assert.equal(state.hearts,2);assert.equal(state.weapon,2);
});

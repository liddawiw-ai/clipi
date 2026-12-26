import test from 'node:test';
import assert from 'node:assert/strict';
import {canClearStage,nextCombo,shotPattern,stageProgress,stageRules,upgradeLevel,waveCount,movePlayer,playerBounds,projectileSpeed,fireInterval,circlesOverlap,segmentHits,aidDurations,pickupKinds,waveAidKind,applyPickup,tickAids,enemyMotionFactor,movePickup,formationRow,shouldSpawnFinalBoss,bossDimensions,bossHitSegment,bossPhase,bossHealthForLoadout,createFinalBoss,applyBossHit,bossArcadePattern,rockForStage,moveRock,rockCollision,lossAnimationSeconds,bossVictorySeconds,tickFinale,planetPassAt,planetPassInterval,planetPassDuration,planetPassLead} from '../android-arcade/source/sky-guardian-rules.mjs';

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

test('bosses start substantially tougher, scale each stage, and earned upgrades help without cosmetic advantage',()=>{
  const first=stageRules(1),second=stageRules(2);
  assert.ok(first.bossHealth>=160);assert.ok(second.bossHealth>first.bossHealth);
  const normal={weapon:1,power:1,fireSpeed:1,aircraft:'guardian-aurora'};
  const paid={...normal,aircraft:'guardian-gold'};
  assert.equal(bossHealthForLoadout(first,normal),bossHealthForLoadout(first,paid));
  assert.ok(bossHealthForLoadout(first,{weapon:4,power:3,fireSpeed:4})>first.bossHealth);
  const boss=createFinalBoss(first,normal,390,844);
  assert.equal(boss.phase,1);assert.ok(boss.shieldFor>0);assert.equal(boss.hp,boss.max);
  assert.equal(applyBossHit(boss,3).hit,false);
  boss.shieldFor=0;
  assert.deepEqual(applyBossHit(boss,1),{hit:true,defeated:false,phaseChanged:false});
  boss.hp=Math.floor(boss.max*2/3)+1;
  assert.equal(applyBossHit(boss,3).phaseChanged,true);assert.equal(boss.phase,2);assert.ok(boss.shieldFor>0);
  const hp=boss.hp;assert.equal(applyBossHit(boss,3).hit,false);assert.equal(boss.hp,hp);
  boss.shieldFor=0;boss.hp=Math.floor(boss.max/3)+1;
  assert.equal(applyBossHit(boss,3).phaseChanged,true);assert.equal(boss.phase,3);
  boss.shieldFor=0;boss.hp=2;assert.equal(applyBossHit(boss,3).defeated,true);
  assert.equal(boss.hp,0);
  assert.equal(bossPhase(90,100),1);assert.equal(bossPhase(50,100),2);assert.equal(bossPhase(15,100),3);
});
test('scripted arcade boss fans escalate while retaining visible warnings, speed limits, and openings',()=>{
  const early=bossArcadePattern(1,1,0),middle=bossArcadePattern(1,2,0),late=bossArcadePattern(7,3,0);
  assert.ok(early.angles.length<middle.angles.length&&middle.angles.length<late.angles.length);
  assert.ok(early.interval>middle.interval&&middle.interval>late.interval);
  assert.ok(early.speed<middle.speed&&middle.speed<late.speed);
  assert.notDeepEqual(bossArcadePattern(1,3,0).angles,bossArcadePattern(1,3,1).angles);
  for(const stage of [1,3,10,100])for(const phase of [1,2,3])for(const cycle of [0,1]){
    const p=bossArcadePattern(stage,phase,cycle);
    assert.ok(p.warning>=.3&&p.warning<p.interval&&p.speed<315&&p.interval>=.67);
    assert.ok(p.angles.length<=6&&p.angles.every(a=>Math.abs(a)<1));
    for(let i=1;i<p.angles.length;i++)assert.ok(p.angles[i]-p.angles[i-1]>=.28);
  }
});
test('asteroids spawn in distinct lanes above the arena and their difficulty remains bounded',()=>{
  const a=stageRules(1),b=stageRules(6);
  assert.ok(b.rockInterval<a.rockInterval&&b.rockSpeed>a.rockSpeed&&b.rockLimit>=a.rockLimit);
  const rocks=Array.from({length:7},(_,i)=>rockForStage(a,1,i,390));
  assert.equal(new Set(rocks.map(r=>r.x)).size,7);
  assert.equal(new Set(rocks.map(r=>r.kind)).size,4);
  assert.ok(rocks.every(r=>r.y<-r.radius&&r.x>=r.radius&&r.x<=390-r.radius&&r.hp>=1));
  const rock=rocks[0],before=rock.y;
  moveRock(rock,1,390);assert.ok(rock.y>before&&rock.angle!==0);
  assert.equal(rockCollision(rock,{x:rock.x,y:rock.y}),true);
  assert.equal(rockCollision(rock,{x:rock.x+rock.radius+60,y:rock.y}),false);
  assert.equal(rockCollision(rock,{x:rock.x+100,y:rock.y},{x:rock.x-100,y:rock.y}),true);
  rock.x=389;rock.vx=30;moveRock(rock,.2,390);
  assert.ok(rock.x<=390-rock.radius&&rock.vx<0);
});
test('fatal and boss explosions get a full visual finale before results; restart state is not affected',()=>{
  assert.ok(lossAnimationSeconds>=1.3&&bossVictorySeconds>=1);
  const loser={hearts:0,deathTimer:lossAnimationSeconds,bossDefeated:false};
  assert.equal(tickFinale(loser,.4),'animating');assert.equal(tickFinale(loser,2),'gameover');
  const winner={hearts:1,bossDefeated:true,victoryTimer:bossVictorySeconds};
  assert.equal(tickFinale(winner,.4),'animating');assert.equal(tickFinale(winner,4),'stage-clear');
  assert.equal(tickFinale({hearts:3,bossDefeated:false},1),null);
});

test('deep-space planets pass one at a time with long dark gaps and vary by stage and distance',()=>{
  assert.equal(planetPassAt(0,1,390,844),null);
  assert.equal(planetPassAt(planetPassLead-.01,1,390,844),null);
  const entry=planetPassAt(planetPassLead,1,390,844);
  const middle=planetPassAt(planetPassLead+planetPassDuration/2,1,390,844);
  const exit=planetPassAt(planetPassLead+planetPassDuration-.001,1,390,844);
  assert.ok(entry.y<-entry.radius&&Math.abs(middle.y-422)<1&&exit.y>844);
  assert.equal(planetPassAt(planetPassLead+planetPassDuration,1,390,844),null);
  assert.equal(planetPassAt(planetPassLead+planetPassInterval-.01,1,390,844),null);
  const next=planetPassAt(planetPassLead+planetPassInterval+5,1,390,844);
  assert.notEqual(next.kind,entry.kind);assert.notEqual(next.x,entry.x);
  const kinds=Array.from({length:4},(_,i)=>planetPassAt(planetPassLead+i*planetPassInterval+3,1,390,844).kind);
  assert.equal(new Set(kinds).size,4);
  assert.notEqual(planetPassAt(planetPassLead+3,2,390,844).kind,entry.kind);
  assert.ok(planetPassInterval-planetPassDuration>=16);
  assert.ok(planetPassAt(planetPassLead+3,1,320,700).radius<60);
});

test('decorative engine flame points opposite the craft nose and animates without leaking canvas transforms',async()=>{
  const {drawEngineFlame}=await import('../android-arcade/source/sky-guardian-scene.mjs');
  const collect=(direction,time)=>{
    const calls=[];
    const gradient={addColorStop(){}};
    const ctx=new Proxy({}, {get(_,key){
      return (...args)=>{calls.push([key,...args]);if(key==='createLinearGradient'||key==='createRadialGradient')return gradient;};
    },set(){return true}});
    drawEngineFlame(ctx,90,45,direction,5,50,time,0,'#43ffd0');
    assert.deepEqual(calls[0],['save']);assert.deepEqual(calls.at(-1),['restore']);
    assert.deepEqual(calls.find(c=>c[0]==='scale'),['scale',1,direction]);
    return calls.filter(c=>c[0]==='bezierCurveTo');
  };
  const p=collect(1,1.1);assert.ok(p.length>=4);
  assert.notDeepEqual(p,collect(1,1.2));
  assert.deepEqual(p,collect(-1,1.1));
});

test('a compact impact flash differs from the layered boss explosion and both restore canvas state',async()=>{
  const {drawBlast}=await import('../android-arcade/source/sky-guardian-scene.mjs');
  const collect=(kind,radius)=>{
    const calls=[],gradient={addColorStop(){}};
    const ctx=new Proxy({}, {get(_,key){return (...args)=>{calls.push([key,...args]);if(key==='createLinearGradient'||key==='createRadialGradient')return gradient;};},set(){return true}});
    drawBlast(ctx,{x:90,y:90,kind,radius,life:.6,max:1.08,seed:1});
    assert.deepEqual(calls[0],['save']);assert.deepEqual(calls.at(-1),['restore']);
    return calls;
  };
  const hit=collect('hit',19),boss=collect('boss',155);
  assert.ok(boss.filter(c=>c[0]==='arc').length>hit.filter(c=>c[0]==='arc').length);
  assert.ok(boss.filter(c=>c[0]==='createRadialGradient').length>hit.filter(c=>c[0]==='createRadialGradient').length+20);
  assert.ok(Math.max(...boss.filter(c=>c[0]==='arc').map(c=>c[3]))>6*Math.max(...hit.filter(c=>c[0]==='arc').map(c=>c[3])));
});

test('each owned aircraft gives distinct fictional arcade abilities and fixed-price power progression',async()=>{
  const {arcadeVolley,arcadeAircraftStyle}=await import('../android-arcade/source/sky-guardian-rules.mjs');
  const {guardianAircraft,defaultAircraft,activeAircraft}=await import('../android-arcade/source/sky-guardian-catalog.mjs');
  assert.deepEqual(guardianAircraft.map(c=>c.price),[0,1000000,2000000,3000000]);
  const state={weapon:1,power:1,player:{x:195,y:500},volleyNumber:0};
  const totals=guardianAircraft.map(c=>{
    const game={...state,aircraft:c.id};let damage=0;
    for(let i=0;i<8;i++)damage+=arcadeVolley(game).reduce((sum,shot)=>sum+shot.damage,0);
    return damage;
  });
  assert.equal(totals[0],16);
  for(let i=1;i<totals.length;i++)assert.ok(totals[i]>totals[i-1]);
  assert.ok(totals[3]<totals[0]*2.2);
  const first=guardianAircraft.map(c=>arcadeVolley({...state,aircraft:c.id}));
  assert.deepEqual(first.map(s=>s[0].kind),['bolt','plasma','laser','laser']);
  assert.ok(first[1][0].width>first[0][0].width);
  assert.ok(first[2][0].length>first[1][0].length);
  assert.equal(first[3].filter(s=>s.kind==='side-pulse').length,2);
  assert.deepEqual(first[3].filter(s=>s.kind==='side-pulse').map(s=>s.x),[165,225]);
  assert.ok(arcadeVolley({...state,aircraft:guardianAircraft[3].id,volleyNumber:1}).every(s=>s.kind==='laser'));
  assert.ok(arcadeVolley({...state,power:3,weapon:4,aircraft:guardianAircraft[3].id}).length<=7);
  assert.equal(arcadeAircraftStyle('unknown'),arcadeAircraftStyle(defaultAircraft));
  assert.equal(activeAircraft(guardianAircraft[3].id,[defaultAircraft]),defaultAircraft);
  assert.equal(activeAircraft(guardianAircraft[3].id,[defaultAircraft,guardianAircraft[3].id]),guardianAircraft[3].id);
});

test('shared aircraft labels are translated while Android hangar remains free-only',async()=>{
  const {gameActions}=await import('../android-arcade/source/interface-extra-copy.mjs');
  const {guardianAircraft}=await import('../android-arcade/source/sky-guardian-catalog.mjs');
  const {arcadeAircraftStyle}=await import('../android-arcade/source/sky-guardian-rules.mjs');
  const {readFileSync}=await import('node:fs');
  const cards=guardianAircraft.map(c=>arcadeAircraftStyle(c.id).label);
  for(const [code,rows] of Object.entries(gameActions))for(const label of cards){
    const key=Object.keys(gameActions.ar).find(key=>gameActions.ar[key]===label);
    assert.ok(key&&rows[key],code+' '+label);
    if(code!=='ar')assert.notEqual(rows[key],label);
  }
  const ui=readFileSync(new URL('../android-arcade/AndroidGuardianHangar.jsx',import.meta.url),'utf8');
  assert.match(ui,/selected:defaultAircraft,owned:\[defaultAircraft\],enabled:false/);
  assert.doesNotMatch(ui,/Pi\.createPayment|premiumQuote|premiumComplete|premiumGuardianEquip/);
});

test('plasma, laser and wing pulse render different silhouettes without leaking canvas state',async()=>{
  const {drawArcadeBolt}=await import('../android-arcade/source/sky-guardian-scene.mjs');
  const {arcadeVolley}=await import('../android-arcade/source/sky-guardian-rules.mjs');
  const {guardianAircraft}=await import('../android-arcade/source/sky-guardian-catalog.mjs');
  function render(shot,craft){
    const calls=[],gradient={addColorStop(){}};
    const ctx=new Proxy({}, {get(_,key){
      return (...args)=>{calls.push([key,...args]);if(key==='createLinearGradient')return gradient;};
    },set(_,key,value){calls.push(['set',key,value]);return true;}});
    drawArcadeBolt(ctx,shot,craft);
    assert.deepEqual(calls[0],['save']);assert.deepEqual(calls.at(-1),['restore']);
    return calls;
  }
  const state={weapon:1,power:1,player:{x:195,y:500},volleyNumber:0};
  const [free,plasma,laser,gold]=guardianAircraft.map(c=>arcadeVolley({...state,aircraft:c.id}));
  assert.ok(!render(free[0],guardianAircraft[0]).some(c=>c[0]==='arc'));
  assert.ok(render(plasma[0],guardianAircraft[1]).some(c=>c[0]==='arc'));
  assert.ok(render(laser[0],guardianAircraft[2]).some(c=>c[0]==='moveTo'&&c[2]===42));
  assert.ok(render(gold.find(s=>s.kind==='side-pulse'),guardianAircraft[3]).filter(c=>c[0]==='closePath').length===2);
});


test('dense stages stay bounded and offer a useful restart loadout after high checkpoint',async()=>{
  const {guardianEntityLimits,appendGuardianEntities,stageStartLoadout}=await import('../android-arcade/source/sky-guardian-rules.mjs');
  const initial=stageRules(1),high=stageRules(999999);
  assert.ok(initial.spawnInterval<=3&&high.spawnInterval>=1.5);
  assert.ok(initial.bossHealth>=390&&high.bossHealth<=2400&&high.bossHealth>initial.bossHealth*5);
  assert.ok(high.missLimit>=initial.missLimit&&high.missLimit<=12);
  for(const stage of [1,4,5,200,999999,1000000])for(const width of [320,390,844]){
    const row=formationRow(stage,3,200,width);assert.ok(row.count>=3&&row.count<=5&&row.lanes.every(Number.isFinite));
  }
  for(const limit of Object.values(guardianEntityLimits)){
    const array=[];for(let i=0;i<10000;i++){appendGuardianEntities(array,[{}],limit); assert.ok(array.length<=limit);}
  }
  assert.deepEqual(stageStartLoadout(1),{weapon:1,power:1,fireSpeed:1});
  assert.deepEqual(stageStartLoadout(200),{weapon:3,power:2,fireSpeed:2});
});

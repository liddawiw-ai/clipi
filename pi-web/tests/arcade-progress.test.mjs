import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {arcadeProgressKey,createArcadeProgressSession} from '../arcade-progress.mjs';
import {canClearStage,stageRules} from '../sky-guardian-rules.mjs';
function memoryStorage(){
  const map=new Map();
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value))};
}
function server(){
  const map=new Map(),calls=[];
  let account='pi:pilot',offline=false;
  const request=async(path,body)=>{
    calls.push({path,...body});
    if(offline||body.accountUid!==account)throw Error('unavailable');
    const key=arcadeProgressKey(account,body.kind),next=map.get(key)||1;
    if(body.op==='arcadeProgress')return {nextStage:next};
    assert.ok(body.completedStage<=next);
    if(body.completedStage===next)map.set(key,next+1);
    return {nextStage:map.get(key)||1};
  };
  return {request,calls,offline:value=>{offline=value},account:value=>{account=value}};
}
const create=(storage,backend,uid='pi:pilot',kind='guardian')=>createArcadeProgressSession({uid,kind,storage,request:backend.request});
test('after every Guardian boss clear save immediately; closing before transition resumes next stage',async()=>{
  const storage=memoryStorage(),backend=server();
  for(let stage=1;stage<=5;stage++){
    const game=create(storage,backend);await game.sync();
    assert.deepEqual(game.snapshot(),{nextStage:stage,ready:true});
    const rules=stageRules(stage),state={elapsed:rules.waveDuration*3,hearts:1,bossDefeated:true};
    assert.equal(canClearStage(rules,state),true);
    game.completeStage(stage);
    assert.equal(storage.getItem(arcadeProgressKey('pi:pilot','guardian')),String(stage+1));
    game.dispose(); // user exits during victory animation
    await game.sync();
  }
  // Another device with no browser cache recovers authenticated server progress.
  const otherDevice=create(memoryStorage(),backend);await otherDevice.sync();
  assert.equal(otherDevice.snapshot().nextStage,6);
  // No clear occurs on death, a partial stage, or just opening it again.
  assert.equal(canClearStage(stageRules(6),{elapsed:0,hearts:0,bossDefeated:false}),false);
  assert.equal(canClearStage(stageRules(6),{elapsed:0,hearts:3,bossDefeated:false}),false);
  otherDevice.dispose();
  const retry=create(storage,backend);await retry.sync();assert.equal(retry.snapshot().nextStage,6);
  retry.completeStage(9);retry.completeStage(2);await retry.sync();
  assert.equal(retry.snapshot().nextStage,6);
});
test('offline stage completion survives remount and synchronizes after reconnection',async()=>{
  const storage=memoryStorage(),backend=server();
  backend.offline(true);
  let game=create(storage,backend);await game.sync();
  game.completeStage(1);game.dispose();await game.sync();
  game=create(storage,backend);await game.sync();
  assert.equal(game.snapshot().nextStage,2);
  game.completeStage(2);game.dispose();await game.sync();
  backend.offline(false);
  game=create(storage,backend);await game.sync();
  assert.equal(game.snapshot().nextStage,3);
  const fresh=create(memoryStorage(),backend);await fresh.sync();
  assert.equal(fresh.snapshot().nextStage,3);
});
test('Rally and Guardian cache isolated, malformed data and account switch do not contaminate progress',async()=>{
  const storage=memoryStorage(),backend=server(),game=create(storage,backend);
  await game.sync();game.completeStage(1);await game.sync();
  const rally=create(storage,backend,'pi:pilot','rally');await rally.sync();
  assert.equal(rally.snapshot().nextStage,1);
  for(let stage=1;stage<=3;stage++){rally.completeStage(stage);await rally.sync()}
  rally.completeStage(4);assert.equal(rally.snapshot().nextStage,4);
  backend.account('pi:other');
  const other=create(storage,backend,'pi:other');await other.sync();assert.equal(other.snapshot().nextStage,1);
  game.completeStage(2);await game.sync(); // stale account request rejected
  await other.sync();assert.equal(other.snapshot().nextStage,1);
  storage.setItem(arcadeProgressKey('pi:other','guardian'),'not-a-number');
  const damaged=create(storage,backend,'pi:other');await damaged.sync();assert.equal(damaged.snapshot().nextStage,1);
});
test('Guardian component records the real boss victory before animation, starts saved stage, and leaves loss untouched',()=>{
  const source=readFileSync(new URL('../ClipiSkyGuardian.jsx',import.meta.url),'utf8');
  assert.match(source,/freshGame\(resumeStage,0,hangar\.selected\)/);
  assert.match(source,/s\.bossDefeated=true;s\.victoryTimer=bossVictorySeconds;[\s\S]*?if\(canClearStage\(rules,s\)\)completeStage\(s\.stage\);/);
  const loss=source.slice(source.indexOf('function finishLoss'),source.indexOf('function nextStage'));
  assert.doesNotMatch(loss,/completeStage/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {hubPlanes} from '../guardian-elite-catalog.mjs';
import {supportsStarPulses,collectStarCapsule,launchStarPulse,starPulseCapacity} from '../guardian-star-pulses.mjs';
const state=id=>({aircraft:id,hearts:3,bossDefeated:false,starCharges:0,shots:[],player:{x:30,y:300}});
test('exactly the three marked fictional Elite families collect at most three in-game stars and spend one per launch',()=>{
  const supported=hubPlanes.filter(p=>supportsStarPulses(p.id));
  assert.equal(supported.length,30);
  assert.ok(supported.every(p=>/^hub-(nova|prism|zenith)-/.test(p.id)));
  for(const p of supported){
    const s=state(p.id);
    assert.equal(launchStarPulse(s),false);assert.equal(s.shots.length,0);
    for(let i=0;i<starPulseCapacity;i++)assert.equal(collectStarCapsule(s),true);
    assert.equal(collectStarCapsule(s),false);assert.equal(s.starCharges,3);
    for(let i=0;i<3;i++){assert.equal(launchStarPulse(s),true);assert.equal(s.starCharges,2-i);assert.equal(s.shots.length,i+1);}
    assert.equal(launchStarPulse(s),false);assert.ok(s.shots.every(x=>x.kind==='star-mini-pulse'));
  }
});
test('unsupported aircraft cannot collect or launch even with fabricated local charges; stopped games cannot launch',()=>{
  for(const id of ['guardian-aurora','guardian-gold','hub-prism-99','unknown',...hubPlanes.filter(p=>!supportsStarPulses(p.id)).map(p=>p.id)]){
    const s=state(id);assert.equal(collectStarCapsule(s),false);s.starCharges=3;assert.equal(launchStarPulse(s),false);assert.equal(s.shots.length,0);
  }
  const s=state('hub-nova-01');collectStarCapsule(s);s.hearts=0;assert.equal(launchStarPulse(s),false);
  s.hearts=3;s.bossDefeated=true;assert.equal(launchStarPulse(s),false);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {gaitProfile,gaitFoot,advanceGait} from '../android-arcade/source/arena-gait.mjs';
import {arenaLookYaw,aimDragExceeded,ARENA_TAP_PULSE} from '../android-arcade/source/arena-input.mjs';
import {joystickVector} from '../android-arcade/source/arena-motion.mjs';
import {synthesizeArenaSound} from '../android-arcade/source/arena-sounds.mjs';
test('analog joystick and distance gait transition walk to run',()=>{
 const walk=joystickVector(16,0),run=joystickVector(45,0);assert.ok(walk.x>0&&walk.x<.5);assert.equal(run.x,1);
 const a=gaitProfile(walk.x),b=gaitProfile(run.x);assert.ok(a.cycle<b.cycle&&a.stance>b.stance&&a.lift<b.lift);
 for(const m of [.2,.4,1]){const g=gaitProfile(m),p=.12,q=.20,f=gaitFoot(p,1,m),n=gaitFoot(q,1,m);assert.ok(f.planted&&n.planted);assert.ok(Math.abs(f.reach-n.reach-(q-p)*g.cycle)<1e-8);assert.ok(advanceGait(0,0,6,m)>0);}
 assert.equal(advanceGait(.33,0,0,0),.33);
});
test('camera drag direction and trigger threshold',()=>{
 assert.ok(arenaLookYaw(0,20)>0);assert.ok(arenaLookYaw(0,-20)<0);assert.equal(arenaLookYaw(0,0),0);
 assert.equal(aimDragExceeded(3,4),false);assert.equal(aimDragExceeded(10,0),true);
 assert.ok(ARENA_TAP_PULSE>0&&ARENA_TAP_PULSE<150);
});
test('original arcade firing cues have sustained texture and finite nonzero signals',()=>{
 const values=['pistol','auto','shotgun','scout'].map(k=>synthesizeArenaSound(k));
 assert.equal(new Set(values.map(v=>v.length)).size,4);
 for(const v of values){assert.ok(v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));assert.ok(v.slice(220,1200).some(x=>Math.abs(x)>.3));assert.ok(v.slice(1500,2500).some(x=>Math.abs(x)>.015));}
});

import {readFileSync} from 'node:fs';
test('Android Arena parity keeps socket identity isolated from Pi',()=>{const source=readFileSync(new URL('../android-arcade/source/ClipiArena.jsx',import.meta.url),'utf8');assert.ok(source.includes("wss://clipi-mainnet.liddawiw.workers.dev/android-arena/socket/"));assert.ok(!source.includes("new URL('/arena/socket/"));});
test('touch firing decides on release, even if movement event was delayed',()=>{const source=readFileSync(new URL('../android-arcade/source/ClipiArena.jsx',import.meta.url),'utf8');const down=source.slice(source.indexOf('  function beginFire('),source.indexOf('  function changeFire('));const up=source.slice(source.indexOf('  function upFire('),source.indexOf('  useEffect(()=>{',source.indexOf('  function upFire(')));assert.ok(!down.includes('firing(true)')&&!down.includes('setTimeout('));assert.ok(up.includes('aimDragExceeded(total.x,total.y)'));assert.ok(up.includes('if(!cancel&&!f.dragged&&activeRef.current)'));assert.ok(source.includes('onPointerCancel={e=>upFire(e,true)}'));});

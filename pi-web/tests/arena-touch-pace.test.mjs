import test from 'node:test';import assert from 'node:assert/strict';
import {gaitProfile,gaitFoot,advanceGait} from '../arena-gait.mjs';
import {arenaLookYaw} from '../arena-input.mjs';
import {joystickVector} from '../arena-motion.mjs';
import {synthesizeArenaSound} from '../arena-sounds.mjs';
test('analog joystick and distance gait transition walk to run',()=>{
 const walk=joystickVector(16,0),run=joystickVector(45,0);assert.ok(walk.x>0&&walk.x<.5);assert.equal(run.x,1);
 const a=gaitProfile(walk.x),b=gaitProfile(run.x);assert.ok(a.cycle<b.cycle&&a.stance>b.stance&&a.lift<b.lift);
 for(const m of [.2,.4,1]){const g=gaitProfile(m),p=.12,q=.20,f=gaitFoot(p,1,m),n=gaitFoot(q,1,m);assert.ok(f.planted&&n.planted);assert.ok(Math.abs(f.reach-n.reach-(q-p)*g.cycle)<1e-8);assert.ok(advanceGait(0,0,6,m)>0);}
 assert.equal(advanceGait(.33,0,0,0),.33);
});
test('camera drag direction',()=>{
 assert.ok(arenaLookYaw(0,20)>0);assert.ok(arenaLookYaw(0,-20)<0);assert.equal(arenaLookYaw(0,0),0);
});
test('original arcade firing cues have sustained texture and finite nonzero signals',()=>{
 const values=['pistol','auto','shotgun','scout'].map(k=>synthesizeArenaSound(k));
 assert.equal(new Set(values.map(v=>v.length)).size,4);
 for(const v of values){assert.ok(v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));assert.ok(v.slice(220,1200).some(x=>Math.abs(x)>.3));assert.ok(v.slice(1500,2500).some(x=>Math.abs(x)>.015));}
});

test('independent virtual movement and fire finger lifetimes; cancellation and rotated screen',async()=>{
 const {bindArenaGesture,arenaLookPitch,gamePointerDelta}=await import('../arena-input.mjs');
 const events=[], handlers={};const el={contains:()=>true,addEventListener:(k,f)=>handlers[k]=f,removeEventListener:k=>delete handlers[k]};
 const clean=bindArenaGesture(el,{down:e=>events.push(['down',e.pointerId]),move:e=>events.push(['move',e.pointerId]),up:(e,c)=>events.push(['up',e.pointerId,c])});
 const t=id=>({identifier:id,clientX:10,clientY:20,target:el});const fire=(type,...changedTouches)=>handlers[type]({changedTouches,cancelable:true,preventDefault(){}});
 fire('touchstart',t(11));fire('touchstart',t(12));fire('touchmove',t(12));fire('touchcancel',t(11));fire('touchend',t(12));
 assert.deepEqual(events,[['down','touch:11'],['down','touch:12'],['move','touch:12'],['up','touch:11',true],['up','touch:12',false]]);
 assert.deepEqual(gamePointerDelta(8,12,true),{x:12,y:-8});assert.ok(arenaLookPitch(0,-30)>0&&arenaLookPitch(0,30)<0);assert.equal(arenaLookPitch(0,-1000),.95);
 clean();assert.equal(Object.keys(handlers).length,0);
});

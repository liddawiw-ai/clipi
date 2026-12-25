import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaEffects,createArenaSoundCursor,synthesizeArenaSound,ARENA_SOUND_KINDS} from '../arena-sounds.mjs';
const fake=()=>{
  const started=[],stopped=[],out={};
  const node=()=>({gain:{value:1},connect(next){this.next=next;return next},disconnect(){}});
  const ctx={state:'running',sampleRate:22050,currentTime:0,destination:out,createGain:node,createBuffer(_n,len){return {data:new Float32Array(len),copyToChannel(a){this.data.set(a)}}},createBufferSource(){const s={...node(),start(){started.push(this)},stop(){stopped.push(this);this.onended?.()}};return s;}};
  return {ctx,started,stopped};
};
test('original game cues are distinct, bounded and finite PCM',()=>{
  const four=['pistol','auto','shotgun','scout'].map(k=>synthesizeArenaSound(k));
  assert.equal(new Set(four.map(a=>Array.from(a.slice(15,120)).join(','))).size,4);
  for(const k of ARENA_SOUND_KINDS){const a=synthesizeArenaSound(k);assert.ok(a.length>0&&a.length<50000);assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));assert.ok(a.some(x=>Math.abs(x)>.002));}
});
test('one-shot burst, local priority, environment lifecycle and mute',()=>{
  const {ctx,started,stopped}=fake(),fx=createArenaEffects(ctx,{maxVoices:2});
  fx.prepare();assert.equal(fx.play('auto'),false);fx.setEnabled(true);fx.setEnvironment(true);
  assert.equal(fx.ambientActive(),true);assert.equal(started[0].loop,true);
  assert.equal(fx.play('auto',{local:true}),true);assert.equal(fx.play('auto',{local:true}),true);
  assert.equal(fx.activeCount(),2);assert.equal(fx.play('impact'),false);
  assert.equal(fx.play('scout',{local:true}),true);assert.equal(fx.activeCount(),2);
  assert.equal(started.filter(s=>s.loop).length,1);fx.setEnabled(false);
  assert.equal(fx.activeCount(),0);assert.equal(fx.ambientActive(),false);assert.ok(stopped.length>=4);
  fx.dispose();assert.equal(fx.play('pistol',{local:true}),false);
});
test('accepted snapshot impulses once, pickup and distance footsteps, no historical replay',()=>{
  const cursor=createArenaSoundCursor(),heard=[],play=(kind,o)=>{heard.push([kind,o.local]);return true};
  const p={id:'me',alive:true,x:0,y:0,vx:0,vy:0,travel:0,weapon:null};
  const snap=(events,player=p)=>({id:'r',status:'running',now:1000,players:[player],soundEvents:events});
  cursor.observe(snap([{id:1,kind:'pistol',owner:'me',x:0,y:0,time:999}]),'me',play);
  const changed={...p,weapon:'auto',travel:60,vx:240};
  const cues=[{id:2,kind:'auto',owner:'me',x:0,y:0,time:1000},{id:3,kind:'impact',owner:'me',x:5,y:5,time:1000}];
  cursor.observe(snap(cues,changed),'me',play);cursor.observe(snap(cues,changed),'me',play);
  assert.deepEqual(heard,[['equip',true],['run',true],['auto',true],['impact',true]]);
  cursor.reset();cursor.observe(snap(cues,changed),'me',play);assert.equal(heard.length,4);
});

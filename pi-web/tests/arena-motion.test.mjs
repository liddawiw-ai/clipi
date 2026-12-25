import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaMotion,joystickVector,angleLerp} from '../arena-motion.mjs';
import {arenaIndoor,cameraPathClear,smoothCameraBoom,toWorld,units} from '../arena-world.mjs';
const map={w:3000,h:3000,landRx:1400,landRy:1400,obstacles:[]};
const frame=(time,x,v=158,aim=0)=>({id:'r',startedAt:1,now:time,players:[{id:'a',alive:true,x,y:1500,vx:v,vy:0,aim,travel:x-1200}]});
test('deadzone, diagonal clamp and natural directional changes',()=>{
 assert.deepEqual(joystickVector(2,1),{x:0,y:0});assert.deepEqual(joystickVector(80,0),{x:1,y:0});
 const d=joystickVector(80,80);assert.ok(Math.abs(Math.hypot(d.x,d.y)-1)<1e-8);assert.ok(angleLerp(Math.PI-.1,-Math.PI+.1,.5)>3);
});
test('jittered server snapshots remain visually continuous, bounded and stop smoothly',()=>{
 const delays=[0,18,92,15,72,5,60,25,0,85,4,30],frames=[];
 for(let t=0;t<=2600;t+=100){const elapsed=Math.min(t,1800);frames.push({arrival:t+delays[(t/100)%delays.length],state:frame(t+1000,1200+elapsed*.158,t>=1800?0:158)})}
 frames.sort((a,b)=>a.arrival-b.arrival);const m=createArenaMotion(map);let current=frames.shift(),previous=null,rawPrevious=null,smooth=[],raw=[],travel=0;
 for(let now=0;now<=2600;now+=16){
  while(frames.length&&frames[0].arrival<=now)current=frames.shift();
  const player=m.sample(current.state,current.arrival,now,'a').players[0],rawX=current.state.players[0].x+current.state.players[0].vx*Math.min(.12,Math.max(0,(now-current.arrival)/1000));
  if(previous!==null&&now>350&&now<1600){smooth.push(player.x-previous);raw.push(rawX-rawPrevious)}
  assert.ok(player.travel>=travel-1e-7);travel=player.travel;previous=player.x;rawPrevious=rawX;
  if(now>2400){assert.ok(Math.abs(player.x-(1200+1800*.158))<.6);assert.ok(player.motionBlend<.03)}
 }
 const rms=a=>Math.sqrt(a.reduce((s,n)=>s+(n-158*.016)**2,0)/a.length);
 assert.ok(rms(smooth)<rms(raw)*.55);assert.ok(Math.max(...smooth)<Math.max(...raw));
 console.log('jitter frame-step RMS units',rms(raw).toFixed(3),'→',rms(smooth).toFixed(3));
});
test('a stalled connection caps extrapolation and does not move through a rock',()=>{
 const obstacle={...map,obstacles:[{kind:'rock',x:1240,y:1500,r:16}]},m=createArenaMotion(obstacle),s=frame(1000,1200);
 for(let t=0;t<1000;t+=16){const p=m.sample(s,0,t,'a').players[0];assert.ok(p.x<=1220)}
 const end=m.sample(s,0,2000,'a').players[0];assert.ok(end.motionBlend<.05);
});
test('camera shortens indoors, never clips on wall transitions and expands softly outdoors',()=>{
 const house={kind:'house',x:1500,y:1500,w:units(5),h:units(5),floors:2},world={...map,version:2,obstacles:[house]};let prior=null;
 for(let y=house.y+house.h/2+200;y>=house.y;y-=5){
  const [x,z]=toWorld(house.x,y,world),c=smoothCameraBoom(world,x,z,-Math.PI/2,prior,.016);
  assert.equal(c.y,1.65);assert.ok(cameraPathClear(world,x,z,c));if(arenaIndoor(world,x,z))assert.ok(c.distance<3);prior=c;
 }
 assert.ok(arenaIndoor(world,0,0));
 assert.ok(smoothCameraBoom(map,0,0,0,{x:-1,z:0},.016).distance<2);
});

test('low frame rate uses elapsed time and gait settles rather than slow-motion after release',()=>{
 const m=createArenaMotion(map);let last;
 for(let t=0;t<=3000;t+=250){
  const x=1200+Math.min(t,1250)*.158;
  last=m.sample(frame(t+1000,x,t<1250?158:0),t,t,'a').players[0];
 }
 assert.ok(Math.abs(last.x-1397.5)<1);assert.ok(last.motionBlend<.04);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {createContactGait} from '../android-arcade/source/arena-gait.mjs';
import {slideWalk,walkBlocked,cameraBoom,smoothCameraBoom,cameraPathClear,units} from '../android-arcade/source/arena-world.mjs';
const map={version:2,w:3000,h:3000,landRx:1400,landRy:1400,obstacles:[]};
test('a diagonal joystick glides around a round obstacle and remains within authoritative speed and collision',()=>{
 const world={...map,obstacles:[{kind:'tree',x:1500,y:1500,r:26}]};
 let p={x:1444,y:1471},distance=0;
 const origin={...p};
 for(let i=0;i<20;i++){const next=slideWalk(world,p,9.5,3.5);assert.ok(!walkBlocked(world,next.x,next.y));const d=Math.hypot(next.x-p.x,next.y-p.y);assert.ok(d<=Math.hypot(9.5,3.5)+.004);distance+=d;p=next;}
 assert.ok(p.x>origin.x+60&&distance>90,'glancing path must move along the trunk instead of sticking');
 const head=slideWalk(world,{x:1440,y:1500},40,0);assert.ok(head.x<1461);assert.equal(head.y,1500);
});
test('corner and door contact cannot penetrate, and stationary input has no drift',()=>{
 const world={...map,obstacles:[{kind:'house',x:1500,y:1500,w:units(5),h:units(5),floors:2}]};
 let p={x:1458,y:1760};for(let i=0;i<40;i++){const next=slideWalk(world,p,2,-12);assert.ok(!walkBlocked(world,next.x,next.y));p=next;}
 assert.ok(Math.abs(p.y-1500)<170);assert.deepEqual(slideWalk(world,p,0,0),p);
});
test('stance contact is stationary in world coordinates while avatar moves, and collision stop does not cycle',()=>{
 const gait=createContactGait();let earlier,last,stable=0,lifted=0;
 for(let t=0;t<=2200;t+=16){
  const snapshot=gait.sample({x:Math.min(t,1600)*.0024,z:0,yaw:-Math.PI/2,time:t,velocityX:t<1600?144:0,velocityZ:0,blend:t<1600?.91:0});
  if(earlier)for(let i=0;i<2;i++){if(earlier.feet[i].planted&&snapshot.feet[i].planted&&t<1500&&Math.hypot(snapshot.feet[i].x,snapshot.feet[i].z)<.39){
    const a=earlier.feet[i].world,b=snapshot.feet[i].world;if(Math.hypot(a.x-b.x,a.z-b.z)<1e-9)stable++;
   }if(snapshot.feet[i].lift>.05)lifted++;}
  if(t===1600)last=snapshot.phase;
  if(t>=1600)assert.equal(snapshot.phase,last);
  earlier=snapshot;
 }
 assert.ok(stable>35);assert.ok(lifted>5);assert.ok(earlier.feet.every(f=>f.lift===0&&f.planted));
});
test('camera remains in clear space, retracts/returns on a continuous path rather than alternating shoulders',()=>{
 const world={...map,obstacles:[{kind:'tree',x:1500-units(1.5),y:1500+units(.2),r:units(.45)}]};
 let previous=cameraBoom(world,0,-.7,0),maxJump=0;
 previous={...previous,subjectX:0,subjectZ:-.7};
 for(let i=0;i<100;i++){
  const z=-.7+i*.026,c=smoothCameraBoom(world,0,z,0,previous,.018);
  assert.ok(cameraPathClear(world,0,z,c));assert.equal(c.y,1.65);
  maxJump=Math.max(maxJump,Math.hypot(c.x-previous.x,c.z-previous.z));previous=c;
 }
 assert.ok(maxJump<.85,'camera may retract for safety but no lateral teleport');
});
test('stationary aim turning stages a single contact pivot, never a walk cycle',()=>{
 const gait=createContactGait();let lifted=0,snapshot;
 for(let t=0;t<1800;t+=16){
  const yaw=-Math.PI/2+Math.min(2.5,t*.0035);
  snapshot=gait.sample({x:0,z:0,yaw,time:t,velocityX:0,velocityZ:0,blend:0});
  assert.equal(snapshot.phase,0);
  assert.ok(snapshot.feet.filter(f=>f.lift>.001).length<=1);
  if(snapshot.feet.some(f=>f.lift>.02))lifted++;
 }
 assert.ok(lifted>0);assert.ok(snapshot.feet.every(f=>f.planted&&Math.abs(f.lift)<1e-7));
});

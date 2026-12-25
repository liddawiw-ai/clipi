import test from 'node:test';
import assert from 'node:assert/strict';
import {islandMap,makeLobby,join,start,input,advance} from './arena-engine.mjs';
import {ARENA_GEOMETRY_VERSION as VERSION,ACTOR_HEIGHT_M,ACTOR_SHOULDER_M,CAMERA_EYE_M,DOOR_WIDTH_M,DOOR_HEIGHT_M,CEILING_M,CAR_LENGTH_M,CAR_HEIGHT_M,TREE_MIN_HEIGHT_M,TREE_MAX_HEIGHT_M,ROCK_MIN_HEIGHT_M,housePhysical,units,meters,walkBlocked,segmentWalkable,cameraBoom,toWorld} from '../pi-web/arena-world.mjs';
test('actual common meter geometry adheres to the requested human and scenery sizes',()=>{
 assert.equal(ACTOR_HEIGHT_M,1.8);assert.equal(ACTOR_SHOULDER_M,.45);assert.equal(CAMERA_EYE_M,1.65);
 assert.equal(DOOR_WIDTH_M,.9);assert.equal(DOOR_HEIGHT_M,2.1);assert.equal(CEILING_M,3);
 for(let seed=0;seed<20;seed++){
  const map=islandMap(seed);assert.equal(map.version,VERSION);
  for(const o of map.obstacles){
   if(o.kind==='house'){
    const d=housePhysical(o);assert.ok(d.roomWidth>=4&&d.roomDepth>=4&&d.height>=3.5);
    assert.ok(d.doorHeight>ACTOR_HEIGHT_M&&d.doorWidth>ACTOR_SHOULDER_M);
    const outside={x:o.x,y:o.y+o.h/2+units(.8)},inside={x:o.x,y:o.y};
    assert.equal(segmentWalkable(map,outside,inside),true);
    for(const dx of [-.18,.18])assert.equal(segmentWalkable(map,{x:outside.x+units(dx),y:outside.y},{x:inside.x+units(dx),y:inside.y}),true);
    assert.equal(segmentWalkable(map,{x:outside.x+units(.35),y:outside.y},{x:inside.x+units(.35),y:inside.y}),false);
    assert.equal(segmentWalkable(map,inside,{x:o.x-o.w/2-units(.8),y:o.y}),false);
   }else if(o.kind==='tree'){assert.ok(o.height>=TREE_MIN_HEIGHT_M&&o.height<=TREE_MAX_HEIGHT_M&&o.height>3.67);}
   else if(o.kind==='car'){assert.equal(meters(Math.max(o.w,o.h)),CAR_LENGTH_M);assert.equal(o.height,CAR_HEIGHT_M);}
   else if(o.kind==='rock')assert.ok(o.height>=ROCK_MIN_HEIGHT_M);
  }
 }
});
test('twenty independent spawns and all pickups remain navigable over 20 map seeds',()=>{
 for(let seed=0;seed<20;seed++){
 const s=makeLobby({id:'r',room:'room',owner:'pi:0',seed,now:10000});
 for(let i=0;i<20;i++)join(s,{uid:'pi:'+i,id:'id'+i,visit:'v',name:'P'+i},10000);
 assert.ok(start(s,10000));
 for(const p of s.players){assert.equal(walkBlocked(s.map,p.x,p.y),false);assert.ok(s.pickups.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<units(1.5)&&segmentWalkable(s.map,p,q)));}
 for(const q of s.pickups)assert.equal(walkBlocked(s.map,q.x,q.y),false);
 }
});
test('four authoritative players walk through the actual door and stand apart inside a house',()=>{
 const begin=10000,s=makeLobby({id:'r',room:'room',owner:'pi:0',seed:18,now:begin});
 for(let i=0;i<4;i++)join(s,{uid:'pi:'+i,id:'id'+i,visit:'v',name:'P'+i},begin);
 assert.ok(start(s,begin));const h=s.map.obstacles.find(o=>o.kind==='house'&&o.floors===1);
 let now=begin; s.pickups=[];
 for(let i=0;i<4;i++){
  const p=s.players[i];Object.assign(p,{x:h.x,y:h.y+h.h/2+units(.6)});
  for(let j=0;j<17;j++){now+=100;assert.ok(input(s,p.uid,'v',{x:0,y:-1,fire:false},now));advance(s,now);}
  const targetX=h.x+units(i%2===0?-1:1),targetY=h.y+units(i<2?-.7:1);
  for(let j=0;j<18;j++){
   now+=100;const dx=targetX-p.x,dy=targetY-p.y,d=Math.hypot(dx,dy);
   input(s,p.uid,'v',{x:d>2?dx/Math.max(d,15):0,y:d>2?dy/Math.max(d,15):0,fire:false},now);advance(s,now);
  }
  input(s,p.uid,'v',{x:0,y:0,fire:false},now);
  assert.ok(Math.abs(p.x-h.x)<h.w/2-units(.24+.225)&&Math.abs(p.y-h.y)<h.h/2-units(.24+.225));
 }
 for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)assert.ok(Math.hypot(s.players[i].x-s.players[j].x,s.players[i].y-s.players[j].y)>units(.45));
});

test('eye-level camera recovers laterally beside trees and in doorways without crossing a wall',()=>{
 const map=islandMap(153),house=map.obstacles.find(o=>o.kind==='house'&&o.floors===2);
 for(const y of [house.y+house.h/2+units(.7),house.y+house.h/2,house.y,house.y-house.h/2+units(.36)]){
  const [x,z]=toWorld(house.x,y,map);
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const camera=cameraBoom(map,x,z,yaw);assert.equal(camera.y,CAMERA_EYE_M);assert.ok(camera.distance>.12);}
 }
 const open={...map,obstacles:[{kind:'tree',x:map.w/2-units(1.5),y:map.h/2+units(.20),r:units(.45),height:7}]};
 const c=cameraBoom(open,0,0,0);assert.equal(c.y,CAMERA_EYE_M);assert.ok(c.distance>2.5);
});

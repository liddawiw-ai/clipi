// Shared physical world contract: Worker authority and 3D renderer consume
// the same meter dimensions. No client-supplied geometry or positions.
export const ARENA_GEOMETRY_VERSION=2;
export const UNITS_PER_METER=60;
export const ACTOR_HEIGHT_M=1.80;
export const ACTOR_SHOULDER_M=.45;
export const PLAYER_RADIUS=ACTOR_SHOULDER_M/2*UNITS_PER_METER;
export const CAMERA_EYE_M=1.65;
export const DOOR_WIDTH_M=.90,DOOR_HEIGHT_M=2.10,CEILING_M=3;
export const WALL_THICKNESS_M=.24,MIN_ROOM_SIDE_M=4;
export const WORLD_WIDTH=3600,WORLD_HEIGHT=2760;
export const LAND_RX=1700,LAND_RY=1260;
export const CAR_LENGTH_M=4.5,CAR_HEIGHT_M=1.5,CAR_WIDTH_M=1.82;
export const TREE_MIN_HEIGHT_M=6,TREE_MAX_HEIGHT_M=9,ROCK_MIN_HEIGHT_M=1.2;
export const meters=n=>n/UNITS_PER_METER;
export const units=n=>n*UNITS_PER_METER;
export const toWorld=(x,y,map)=>[meters(x-map.w/2),meters(y-map.h/2)];
export function worldToScreen(x,z,map){return [units(x)+map.w/2,units(z)+map.h/2];}
export function housePhysical(o){
  const w=meters(o.w),depth=meters(o.h),floors=o.floors||1;
  return {width:w,depth,floors,wall:WALL_THICKNESS_M,roomWidth:w-2*WALL_THICKNESS_M,roomDepth:depth-2*WALL_THICKNESS_M,
    ceiling:CEILING_M,doorWidth:DOOR_WIDTH_M,doorHeight:DOOR_HEIGHT_M,height:floors*CEILING_M+.67};
}
export function houseWalls(o){
  // Ground-floor door faces +Y (world +Z). Rectangles match physical render
  // walls exactly. Door lintel is above a 1.80m player, not a hidden blocker.
  const wall=units(WALL_THICKNESS_M),door=units(DOOR_WIDTH_M),{x,y,w,h}=o;
  const sideWidth=(w-door)/2;
  return [
    {kind:'wall',x,y:y-h/2+wall/2,w,h:wall},
    {kind:'wall',x:x-w/2+wall/2,y,w:wall,h:h-2*wall},
    {kind:'wall',x:x+w/2-wall/2,y,w:wall,h:h-2*wall},
    {kind:'wall',x:x-(door+sideWidth)/2,y:y+h/2-wall/2,w:sideWidth,h:wall},
    {kind:'wall',x:x+(door+sideWidth)/2,y:y+h/2-wall/2,w:sideWidth,h:wall},
  ];
}
export function rectangleCollision(o,x,y,radius){
  return Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(y-o.y)-o.h/2))<radius;
}
export function groundColliders(map,o){
  // The old version had solid house boxes. Preserve it for an in-flight
  // pre-upgrade match. New geometry never silently mixes with old clients.
  return o.kind==='house'&&map.version===ARENA_GEOMETRY_VERSION?houseWalls(o):[o];
}
export function isRect(o){return ['house','wall','car'].includes(o.kind);}
export function onIsland(map,x,y,radius=PLAYER_RADIUS){
 const cx=map.w/2,cy=map.h/2,rx=(map.landRx??692)-radius,ry=(map.landRy??516)-radius;
 return ((x-cx)/rx)**2+((y-cy)/ry)**2<=1;
}
export function walkBlocked(map,x,y,radius=PLAYER_RADIUS){
 if(!onIsland(map,x,y,radius))return true;
 return map.obstacles.some(o=>groundColliders(map,o).some(c=>isRect(c)?rectangleCollision(c,x,y,radius):Math.hypot(c.x-x,c.y-y)<c.r+radius));
}
export function segmentWalkable(map,a,b,radius=PLAYER_RADIUS){
 const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(radius*.45)));
 for(let i=0;i<=steps;i++)if(walkBlocked(map,a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,radius))return false;
 return true;
}
export function cameraRelativeVector(x,y,yaw){
  // yaw is eye-camera forward world angle on X/Z. Screen joystick down is
  // backwards; right is the camera's local right. Server receives only this
  // normalized world-space movement and independently validates it.
  const fx=Math.cos(yaw),fz=Math.sin(yaw);
  return{x:x*(-fz)-y*fx,y:x*fx-y*fz};
}

// Collision-safe third-person boom with lateral recovery. Returns physical
// eye coordinates at exactly 1.65m; no model clipping if a wall/trunk is near.
const cameraColliders=new WeakMap();
function cameraBlocked(map,x,z){
 let colliders=cameraColliders.get(map);if(!colliders){colliders=map.obstacles.flatMap(o=>groundColliders(map,o));cameraColliders.set(map,colliders);}
 const [wx,wy]=worldToScreen(x,z,map);
 return colliders.some(c=>isRect(c)?rectangleCollision(c,wx,wy,units(.12)):Math.hypot(c.x-wx,c.y-wy)<c.r+units(.12));
}
export function arenaIndoor(map,x,z){
 const [wx,wy]=worldToScreen(x,z,map),wall=units(WALL_THICKNESS_M);
 return map.obstacles.some(o=>o.kind==='house'&&Math.abs(wx-o.x)<o.w/2-wall&&Math.abs(wy-o.y)<o.h/2-wall);
}
export function cameraPathClear(map,x,z,to){
 const dx=to.x-x,dz=to.z-z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.085));
 for(let i=1;i<=n;i++)if(cameraBlocked(map,x+dx*i/n,z+dz*i/n))return false;
 return true;
}
export function cameraBoom(map,x,z,yaw,previous=null){
 const fx=Math.cos(yaw),fz=Math.sin(yaw),rx=-fz,rz=fx,indoors=arenaIndoor(map,x,z);
 const back=indoors?2.05:3.65,side=indoors?.30:.52;
 function trace(lateral,length){
  const dx=-fx*length+rx*lateral,dz=-fz*length+rz*lateral,steps=Math.max(12,Math.ceil(Math.hypot(dx,dz)/.085));let allowed=1;
  for(let i=1;i<=steps;i++){const f=i/steps;if(cameraBlocked(map,x+dx*f,z+dz*f)){allowed=Math.max(0,(i-1)/steps);break;}}
  return{x:x+dx*allowed,y:CAMERA_EYE_M,z:z+dz*allowed,distance:Math.hypot(dx,dz)*allowed};
 }
 const preferred=trace(side,back);
 if(preferred.distance>=(indoors?1.45:2.65))return preferred;
 const alternatives=[preferred,trace(-side,back),trace(indoors?1:1.75,indoors?1.65:3),trace(indoors?-1:-1.75,indoors?1.65:3),trace(indoors?1.5:2.7,indoors?.8:1.75),trace(indoors?-1.5:-2.7,indoors?.8:1.75)];
 if(alternatives.every(a=>a.distance<.18))alternatives.push(trace(1.40,0),trace(-1.40,0),trace(0,-1.25));
 alternatives.sort((a,b)=>b.distance-a.distance);
 if(previous){const best=alternatives[0].distance,near=alternatives.filter(a=>a.distance>=best*.8);near.sort((a,b)=>Math.hypot(a.x-previous.x,a.z-previous.z)-Math.hypot(b.x-previous.x,b.z-previous.z));return near[0];}
 return alternatives[0];
}
export function smoothCameraBoom(map,x,z,yaw,previous,dt){
 const desired=cameraBoom(map,x,z,yaw,previous);
 if(!previous||!cameraPathClear(map,x,z,previous))return desired;
 const alpha=1-Math.exp(-Math.max(0,dt)/.115);
 const candidate={x:previous.x+(desired.x-previous.x)*alpha,y:CAMERA_EYE_M,z:previous.z+(desired.z-previous.z)*alpha};
 const distance=Math.hypot(candidate.x-x,candidate.z-z);
 if(arenaIndoor(map,x,z)&&distance>2.45){candidate.x=x+(candidate.x-x)*2.45/distance;candidate.z=z+(candidate.z-z)*2.45/distance;}
 if(!cameraPathClear(map,x,z,candidate))return desired;
 return {...candidate,distance:Math.hypot(candidate.x-x,candidate.z-z)};
}

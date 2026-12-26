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
// Resolve a continuous, radius-expanded walking path. The remaining input is
// projected along the actual contact normal instead of freezing one world axis.
// Pure game geometry shared between presentation and authoritative simulation.
function contactNormals(map,x,y,radius){
 const out=[],cx=map.w/2,cy=map.h/2,rx=(map.landRx??692)-radius,ry=(map.landRy??516)-radius;
 if(!onIsland(map,x,y,radius)){const a=-(x-cx)/(rx*rx),b=-(y-cy)/(ry*ry),n=Math.hypot(a,b);if(n)out.push({x:a/n,y:b/n});}
 for(const o of map.obstacles)for(const c of groundColliders(map,o)){
  if(isRect(c)){
   if(!rectangleCollision(c,x,y,radius))continue;
   let a=x-Math.max(c.x-c.w/2,Math.min(c.x+c.w/2,x)),b=y-Math.max(c.y-c.h/2,Math.min(c.y+c.h/2,y));
   if(!Math.hypot(a,b)){if(c.w/2-Math.abs(x-c.x)<c.h/2-Math.abs(y-c.y))a=x<c.x?-1:1;else b=y<c.y?-1:1;}
   const n=Math.hypot(a,b);out.push({x:a/n,y:b/n});
  }else{
   const a=x-c.x,b=y-c.y,n=Math.hypot(a,b);
   if(n<c.r+radius&&n>1e-7)out.push({x:a/n,y:b/n});
  }
 }
 return out;
}
export function slideWalk(map,start,dx,dy,radius=PLAYER_RADIUS){
 let x=start.x,y=start.y;const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(.5,radius*.32)));
 const sx=dx/count,sy=dy/count;
 for(let i=0;i<count;i++){
  let u=sx,v=sy;
  for(let turn=0;turn<3&&Math.hypot(u,v)>1e-5;turn++){
   if(!walkBlocked(map,x+u,y+v,radius)){x+=u;y+=v;break;}
   // Exact last legal point, then only use tangential remainder.
   let lo=0,hi=1;for(let k=0;k<10;k++){const f=(lo+hi)/2;if(walkBlocked(map,x+u*f,y+v*f,radius))hi=f;else lo=f;}
   const normal=contactNormals(map,x+u*hi,y+v*hi,radius);
   x+=u*lo;y+=v*lo;u*=1-lo;v*=1-lo;
   if(!normal.length)break;
   const before=Math.hypot(u,v);
   for(const n of normal){const into=u*n.x+v*n.y;if(into<0){u-=n.x*into;v-=n.y*into;}}
   if(Math.hypot(u,v)>=before-1e-7)break;
  }
 }
 return{x,y};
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
function cameraBlocked(map,x,z,margin=.12){
 let colliders=cameraColliders.get(map);if(!colliders){colliders=map.obstacles.flatMap(o=>groundColliders(map,o));cameraColliders.set(map,colliders);}
 const [wx,wy]=worldToScreen(x,z,map);
 return colliders.some(c=>isRect(c)?rectangleCollision(c,wx,wy,units(margin)):Math.hypot(c.x-wx,c.y-wy)<c.r+units(margin));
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
function traceCamera(map,x,z,dx,dz,margin=.12){
 const length=Math.hypot(dx,dz),steps=Math.max(16,Math.ceil(length/.065));let lo=1;
 for(let i=1;i<=steps;i++){const f=i/steps;if(cameraBlocked(map,x+dx*f,z+dz*f,.12+(margin-.12)*Math.min(1,length*f/.7))){lo=(i-1)/steps;break;}}
 const allowed=lo<1?Math.max(0,lo-.012):1;
 return{x:x+dx*allowed,y:CAMERA_EYE_M,z:z+dz*allowed,distance:length*allowed};
}
export function cameraBoom(map,x,z,yaw,previous=null){
 const fx=Math.cos(yaw),fz=Math.sin(yaw),rx=-fz,rz=fx,indoors=arenaIndoor(map,x,z),back=indoors?2.05:3.65,side=indoors?.24:.40;
 const trace=(lateral,length)=>traceCamera(map,x,z,-fx*length+rx*lateral,-fz*length+rz*lateral,.38);
 const preferred=trace(side,back);
 if(preferred.distance>(indoors?1.55:2.85))return preferred;
 const options=[preferred,trace(-side,back),trace(indoors?1:1.45,indoors?1.65:3.05),trace(indoors?-1:-1.45,indoors?1.65:3.05),trace(indoors?1.45:2.4,indoors?.65:1.7),trace(indoors?-1.45:-2.4,indoors?.65:1.7)];
 if(options.every(a=>a.distance<.22))options.push(trace(1.25,0),trace(-1.25,0),trace(0,-.95));
 const best=Math.max(...options.map(o=>o.distance));
 if(previous){
  // Keep the same relative shoulder/angle for a useful clear view. Switch
  // only if it loses substantial clearance and never teleport the camera.
  const px=previous.x-(previous.subjectX??x),pz=previous.z-(previous.subjectZ??z);
  const near=options.filter(o=>o.distance>=best-(indoors?.40:.65));
  near.sort((a,b)=>Math.hypot(a.x-x-px,a.z-z-pz)-Math.hypot(b.x-x-px,b.z-z-pz));
  return near[0];
 }
 options.sort((a,b)=>b.distance-a.distance);return options[0];
}
export function smoothCameraBoom(map,x,z,yaw,previous,dt){
 const desired=cameraBoom(map,x,z,yaw,previous);
 if(!previous)return {...desired,subjectX:x,subjectZ:z};
 // Translate the old camera with its moving subject, rather than lagging a
 // whole player behind it. Rotation/boom release still damp smoothly.
 const prior={x:previous.x+x-(previous.subjectX??x),z:previous.z+z-(previous.subjectZ??z)};
 const currentDistance=Math.hypot(prior.x-x,prior.z-z);
 // If switching shoulders would sweep through an obstruction, retract
 // before crossing that angle, then expand again. This removes the hard
 // one-frame jump when the other side of the same tree becomes clear.
 let aim=desired,limit=Infinity;
 for(let i=0;i<=6;i++){
  const f=i/6,dx=prior.x-x+(desired.x-prior.x)*f,dz=prior.z-z+(desired.z-prior.z)*f;
  const traced=traceCamera(map,x,z,dx,dz,.34);
  if(traced.distance<Math.hypot(dx,dz)-.08)limit=Math.min(limit,traced.distance);
 }
 if(Number.isFinite(limit)){
  const shortening=currentDistance>limit+.10,from=shortening?prior:desired,d=Math.hypot(from.x-x,from.z-z),fraction=Math.min(1,limit/(d||1));
  aim={x:x+(from.x-x)*fraction,z:z+(from.z-z)*fraction,distance:d*fraction};
 }
 const shrinking=aim.distance<currentDistance-.06;
 const nearing=traceCamera(map,x,z,prior.x-x,prior.z-z,.33).distance<currentDistance-.12;
 const alpha=1-Math.exp(-Math.max(0,dt)/(shrinking||nearing?.043:.15));
 const candidate={x:prior.x+(aim.x-prior.x)*alpha,y:CAMERA_EYE_M,z:prior.z+(aim.z-prior.z)*alpha};
 const distance=Math.hypot(candidate.x-x,candidate.z-z);
 const max=arenaIndoor(map,x,z)?2.35:3.75;
 if(distance>max){candidate.x=x+(candidate.x-x)*max/distance;candidate.z=z+(candidate.z-z)*max/distance;}
 // An occluding surface forces an immediate safe retract on the SAME ray,
 // never the previous side-switch behaviour.
 const visible=cameraPathClear(map,x,z,candidate)?candidate:traceCamera(map,x,z,candidate.x-x,candidate.z-z);
 return {...visible,subjectX:x,subjectZ:z,distance:Math.hypot(visible.x-x,visible.z-z)};
}

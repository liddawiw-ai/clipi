// Real meter-scale third-person WebGL renderer for Clipi Arena. Loaded only
// when the Arena panel opens; never initializes WebGL while browsing Clipi.
// Terrain/architecture/prop meshes are constructed once per authoritative map.
// No camera or visual operation controls server positions, shots, or results.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeHumanKit} from './arena-human-3d.mjs';
import {makeRiggedHumanKit} from './arena-rigged-human.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeArenaViewModel} from './arena-viewmodel.mjs';
import riggedSoldier from './assets/arena/real3d/arena-rigged-soldier.glb';
import tacticalBody from './assets/arena/real3d/arena-tactical-body.glb';
import coveredCar from './assets/arena/real3d/arena-covered-car.glb';
import arenaSky from './assets/arena/real3d/arena-sky.webp';
import {ARENA_GEOMETRY_VERSION,CAMERA_EYE_M,ACTOR_HEIGHT_M,DOOR_WIDTH_M,DOOR_HEIGHT_M,CEILING_M,WALL_THICKNESS_M,CAR_LENGTH_M,CAR_HEIGHT_M,CAR_WIDTH_M,meters,units,toWorld,worldToScreen,housePhysical,groundColliders,rectangleCollision,isRect,walkBlocked,cameraBoom,smoothCameraBoom,arenaIndoor} from './arena-world.mjs';
import grass from './assets/arena/real3d/grass-color.webp';import grassN from './assets/arena/real3d/grass-normal.webp';
import dirt from './assets/arena/real3d/dirt-color.webp';import dirtN from './assets/arena/real3d/dirt-normal.webp';
import sand from './assets/arena/real3d/sand-color.webp';import sandN from './assets/arena/real3d/sand-normal.webp';
import concrete from './assets/arena/real3d/concrete-color.webp';import concreteN from './assets/arena/real3d/concrete-normal.webp';
import brick from './assets/arena/real3d/brick-color.webp';import brickN from './assets/arena/real3d/brick-normal.webp';
import wood from './assets/arena/real3d/wood-color.webp';import woodN from './assets/arena/real3d/wood-normal.webp';
import rust from './assets/arena/real3d/rust-color.webp';import rustN from './assets/arena/real3d/rust-normal.webp';
import stone from './assets/arena/real3d/stone-color.webp';import stoneN from './assets/arena/real3d/stone-normal.webp';
import bark from './assets/arena/real3d/bark-color.webp';import barkN from './assets/arena/real3d/bark-normal.webp';
import roof from './assets/arena/real3d/roof-color.webp';import roofN from './assets/arena/real3d/roof-normal.webp';
import fabric from './assets/arena/real3d/uniform-fabric.webp';import fabricN from './assets/arena/real3d/uniform-fabric-normal.webp';import nylonTex from './assets/arena/real3d/uniform-nylon.webp';import nylonN from './assets/arena/real3d/uniform-nylon-normal.webp';import skinN from './assets/arena/real3d/uniform-skin-normal.webp';import skinDetail from './assets/arena/real3d/uniform-skin-detail.webp';
import foliage from './assets/arena/real3d/foliage.webp';import camo from './assets/arena/real3d/camo.webp';import water from './assets/arena/real3d/water.webp';

const PI=Math.PI,TAU=PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const seedRng=seed=>{let t=seed|0;return()=>{t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,t|1);r^=r+Math.imul(r^r>>>7,r|61);return((r^r>>>14)>>>0)/4294967296;};};
const sources={sky:arenaSky,grass,grassN,dirt,dirtN,sand,sandN,concrete,concreteN,brick,brickN,wood,woodN,rust,rustN,stone,stoneN,bark,barkN,roof,roofN,foliage,camo,water,fabric,fabricN,nylonTex,nylonN,skinN,skinDetail};
let shared=null;
export function preloadArena3D(){
 if(!shared)shared=Promise.all(Object.entries(sources).map(async([key,url])=>{
  const texture=await new THREE.TextureLoader().loadAsync(url);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=key.endsWith('N')?THREE.NoColorSpace:THREE.SRGBColorSpace;
  texture.anisotropy=key.startsWith('skin')?8:4;return[key,texture];
 })).then(async entries=>{const loader=new GLTFLoader();const [rigged,tactical,car]=await Promise.all([riggedSoldier,tacticalBody,coveredCar].map(url=>loader.loadAsync(url).catch(()=>null)));return {...Object.fromEntries(entries),rigged,tactical,coveredCar:car}}).catch(e=>{shared=null;throw e;});
 return shared;
}
function quality(){
 const dpr=window.devicePixelRatio||1,cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory;
 const low=(mem!=null&&mem<=3)||cores<=4,mid=(mem!=null&&mem<=5)||cores<=6;
 return {dpr:Math.min(dpr,low?1.15:mid?1.55:2.0),shadow:low?1024:1536,low};
}
function makeMaterials(t){
 const p=(name,color='#ffffff',roughness=.9,meter=2)=>{const m=new THREE.MeshStandardMaterial({color,roughness,map:t[name],normalMap:t[name+'N']||null,normalScale:new THREE.Vector2(.64,.64)});m.userData.tile=meter;return m;};
 const flat=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const leaves=new THREE.MeshStandardMaterial({color:'#adc68d',map:t.foliage,alphaTest:.47,side:THREE.DoubleSide,roughness:.85,depthWrite:true});
 return {grass:p('grass','#d9d8bc',.97,3.1),dirt:p('dirt','#d2c1a4',.98,2.3),sand:p('sand','#e7d6a6',.98,3.1),concrete:p('concrete','#d7d4cc',.89,2.1),brick:p('brick','#baae9d',.89,1.6),wood:p('wood','#c2b297',.90,1.7),rust:p('rust','#9b9a88',.72,1.3),stone:p('stone','#d9d7d1',.94,1.5),bark:p('bark','#9a8a68',.96,1.5),roof:p('roof','#d1b193',.88,1.4),
  water:new THREE.MeshStandardMaterial({color:'#76adae',map:t.water,roughness:.34,metalness:.10}),
  leaves,leafDark:flat('#426b37',.92),window:new THREE.MeshStandardMaterial({color:'#344a52',roughness:.28,metalness:.16,transparent:true,opacity:.83}),
  timber:flat('#584939'),darkMetal:flat('#2d3839',.61,.30),trim:flat('#938d7b'),tire:flat('#262a28',.96),rim:flat('#79817f',.54,.47),light:flat('#fff4c7',.30),
  car0:flat('#45574f',.63,.22),car1:flat('#65777c',.61,.24),car2:flat('#8c8167',.78,.19),crate:flat('#786e46',.86),medical:flat('#963e39',.79),shield:flat('#547c84',.73),pickupAccent:flat('#d8c28c',.70),gearBody:flat('#666966',.72,.18),gearTrim:flat('#333a3a',.80,.12),gearLight:flat('#b4ac96',.68,.12)};
}
function tileBox(g,w,h,d,m){
 const scale=m.userData.tile||1;if(!m.map||!m.userData.tile)return g;
 const uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<uv.count;i++){const pair=dim[Math.floor(i/4)]||dim[0];uv.setXY(i,uv.getX(i)*pair[0]/scale,uv.getY(i)*pair[1]/scale);}
 uv.needsUpdate=true;return g;
}
function staticBox(parent,m,w,h,d,x,y,z,rot=0){
 if(Math.min(w,h,d)<=.0001)return null;
 const g=tileBox(new THREE.BoxGeometry(w,h,d),w,h,d,m),o=new THREE.Mesh(g,m);
 o.position.set(x,y,z);o.rotation.y=rot;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function addMesh(parent,g,m,x,y,z,rotation=null){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);if(rotation)o.rotation.set(...rotation);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function flatEllipse(m,rx,rz,y,mapScale=2){
 const g=new THREE.CircleGeometry(1,160),uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*rx*2/mapScale,uv.getY(i)*rz*2/mapScale);
 const o=new THREE.Mesh(g,m);o.rotation.x=-PI/2;o.scale.set(rx,rz,1);o.position.y=y;o.receiveShadow=true;return o;
}
function boxUVGeometry(m,w,h,d){return tileBox(new THREE.BoxGeometry(w,h,d),w,h,d,m);}
function lineRoad(group,mat,a,b,width){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.04)return;
 const o=staticBox(group,mat,width,.016,len+width*.25,(a[0]+b[0])/2,.009,(a[1]+b[1])/2,Math.atan2(dx,dz));if(o)o.castShadow=false;
}
function windowsOnWall(group,mats,centerX,centerZ,length,axis,floor,frontDoor){
 // Build real window and door openings out of solid masonry segments;
 // glass fills window holes (non-traversable) and the door remains open.
 const wall=WALL_THICKNESS_M,base=floor*CEILING_M;
 const windows=[{x:-length*.28,w:1.0,bottom:.95,height:1.12},{x:length*.28,w:1.0,bottom:.95,height:1.12}];
 const openings=frontDoor?[...windows,{x:0,w:DOOR_WIDTH_M,bottom:0,height:DOOR_HEIGHT_M,door:true}]:windows;
 openings.sort((a,b)=>a.x-b.x);
 const M=(x,y,w,h,material=mats.concrete,thick=wall,offset=0)=>{
  if(axis==='x')return staticBox(group,material,w,h,thick,centerX+x,base+y,centerZ+offset);
  return staticBox(group,material,thick,h,w,centerX+offset,base+y,centerZ+x);
 };
 let cursor=-length/2;
 for(const q of openings){
  const left=q.x-q.w/2,right=q.x+q.w/2;if(left>cursor)M((cursor+left)/2,CEILING_M/2,left-cursor,CEILING_M);
  if(q.bottom>0)M(q.x,q.bottom/2,q.w,q.bottom);
  const upper=CEILING_M-q.bottom-q.height;if(upper>0)M(q.x,q.bottom+q.height+upper/2,q.w,upper);
  const frame=.055;
  // Door jambs outside the opening: the clear width stays exactly .90m.
  M(left-frame/2,q.bottom+q.height/2,frame,q.height,mats.wood,wall+.055);
  M(right+frame/2,q.bottom+q.height/2,frame,q.height,mats.wood,wall+.055);
  M(q.x,q.bottom+q.height+frame/2,q.w+2*frame,frame,mats.wood,wall+.06);
  if(!q.door){
   M(q.x,q.bottom+q.height/2,q.w-.045,q.height-.045,mats.window,.028);
   M(q.x,q.bottom-frame/2,q.w+.13,.075,mats.trim,wall+.16);
   M(q.x,q.bottom+q.height/2,.045,q.height,mats.timber,.035);
   M(q.x,q.bottom+q.height*.55,q.w,.038,mats.timber,.035);
  }
  cursor=right;
 }
 if(cursor<length/2)M((cursor+length/2)/2,CEILING_M/2,length/2-cursor,CEILING_M);
}
function roofPanel(group,mats,w,d,height,rise,side){
 const z0=0,z1=side*d/2,vertices=new Float32Array([-w/2,height+rise,z0,w/2,height+rise,z0,w/2,height,z1,-w/2,height,z1]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(vertices,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,w/1.4,0,w/1.4,d/2/1.4,0,d/2/1.4],2));
 g.setIndex(side>0?[0,2,1,0,3,2]:[0,1,2,0,2,3]);g.computeVertexNormals();
 mats.roof.side=THREE.DoubleSide;return addMesh(group,g,mats.roof,0,0,0);
}
function buildHouse(group,mats,o,map){
 const [cx,cz]=toWorld(o.x,o.y,map),p=housePhysical(o),house=new THREE.Group();house.position.set(cx,0,cz);group.add(house);
 const w=p.width,d=p.depth,t=p.wall,floors=p.floors;
 // Flat ground-floor interior exactly measured; no hidden stair or false door.
 const floor=staticBox(house,mats.wood,w-2*t,.045,d-2*t,0,.005,0);floor.castShadow=false;
 staticBox(house,mats.concrete,w+.15,.14,d+.15,0,-.077,0);
 for(let f=0;f<floors;f++){
  windowsOnWall(house,mats,0,d/2-t/2,w,'x',f,f===0);
  windowsOnWall(house,mats,0,-d/2+t/2,w,'x',f,false);
  windowsOnWall(house,mats,w/2-t/2,0,d-2*t,'z',f,false);
  windowsOnWall(house,mats,-w/2+t/2,0,d-2*t,'z',f,false);
  // Ceiling underside and architectural slab on each level. Player stays
  // ground-level; upper floors are visual architecture, no fake stairway.
  staticBox(house,mats.concrete,w,.15,d,0,(f+1)*CEILING_M+.075,0);
  // Masonry base-band and subtle facade framing.
  if(f>0)staticBox(house,mats.trim,w+.048,.13,d+.048,0,f*CEILING_M,0);
 }
 // Real door threshold flush with floor, porch slab outside the .90m gap.
 staticBox(house,mats.concrete,1.30,.06,.62,0,.002,d/2+.18);
 const top=floors*CEILING_M+.09,rise=.58;
 for(const side of [-1,1]){
   roofPanel(house,mats,w+.42,d+.42,top,rise,side);
   staticBox(house,mats.wood,w+.46,.10,.075,0,top-.02,side*(d+.42)/2);
 }
 // Pitched gable surfaces and realistic roof ridge trim.
 const gw=w/2,gd=d/2;
 for(const side of [-1,1]){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([side*gw,top,-gd,side*gw,top,gd,side*gw,top+rise,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d/2,0,d/4,rise],2));g.setIndex([0,1,2]);g.computeVertexNormals();const mm=mats.brick;mm.side=THREE.DoubleSide;addMesh(house,g,mm,0,0,0);
 }
 staticBox(house,mats.roof,w+.44,.085,.095,0,top+rise,0);
 // Downpipes and worn concrete window surrounds visible at human eye level.
 for(const side of [-1,1])staticBox(house,mats.rust,.042,floors*CEILING_M,.042,side*(w/2-.07),floors*CEILING_M/2,-d/2-.035);
 return house;
}
function buildCar(group,mats,o,map){
 const [x,z]=toWorld(o.x,o.y,map),car=new THREE.Group();car.position.set(x,0,z);car.rotation.y=o.orientation?0:PI/2;group.add(car);
 const mat=mats['car'+o.style%3],paint=mat;
 const add=(g,m,x,y,z,rot=null)=>addMesh(car,g,m,x,y,z,rot);
 const rounded=(w,h,d,r)=>new RoundedBoxGeometry(w,h,d,3,r);
 // Meter-accurate parked body: 4.50m overall length, 1.50m roof height.
 add(rounded(CAR_WIDTH_M,.67,CAR_LENGTH_M,.18),paint,0,.66,0);
 add(rounded(1.56,.57,2.06,.19),paint,0,1.215,-.26);
 // Glass surfaces, roof, door divisions, cabin trim and weathering.
 add(rounded(1.45,.37,.037,.013),mats.window,0,1.22,-1.31,[-.32,0,0]);
 add(rounded(1.44,.34,.032,.012),mats.window,0,1.20,.81,[.32,0,0]);
 for(const side of [-1,1]){
  add(rounded(.038,.33,1.84,.015),mats.window,side*.788,1.225,-.26);
  add(rounded(.051,.39,.075,.008),mats.darkMetal,side*.808,1.224,-.27);
  for(const zz of [-.45,.64])add(rounded(.026,.035,.15,.01),mats.trim,side*.916,.887,zz);
  // Four rubber tires and actual hub geometry, no buried placeholder wheels.
  for(const zz of [-1.50,1.50]){
   const tire=new THREE.CylinderGeometry(.34,.34,.22,24,1);
   add(tire,mats.tire,side*.80,.34,zz,[0,0,PI/2]);
   add(new THREE.CylinderGeometry(.205,.205,.018,22),mats.rim,side*.914,.34,zz,[0,0,PI/2]);
   add(new THREE.CylinderGeometry(.075,.075,.027,14),mats.darkMetal,side*.929,.34,zz,[0,0,PI/2]);
  }
 }
 add(rounded(1.71,.12,.088,.035),mats.darkMetal,0,.40,-2.205);
 add(rounded(1.71,.12,.088,.035),mats.darkMetal,0,.40,2.205);
 for(const side of [-1,1]){
  add(rounded(.35,.145,.035,.015),mats.light,side*.59,.73,-2.235);
  add(rounded(.26,.13,.034,.01),new THREE.MeshStandardMaterial({color:'#8b372a',roughness:.55}),side*.63,.73,2.235);
  add(rounded(.36,.055,.028,.005),mats.rust,side*.55,.49,-2.229);
 }
 return car;
}
function combineStatic(group,scene){
 // Real material surfaces remain unique, while geometry is batched per
 // material+cast-shadow flag. Static structures cost tens, not hundreds, of draws.
 group.updateMatrixWorld(true);const groups=new Map();
 group.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material))return;let g=o.geometry.clone();if(g.index){const ng=g.toNonIndexed();g.dispose();g=ng;}
  g.applyMatrix4(o.matrixWorld);const key=o.material.uuid+'|'+o.castShadow,entry=groups.get(key)||{m:o.material,cast:o.castShadow,geos:[]};entry.geos.push(g);groups.set(key,entry);
 });
 for(const {m,cast,geos} of groups.values()){
  const g=mergeGeometries(geos,false);geos.forEach(x=>x.dispose());if(!g)continue;
  g.computeBoundingSphere();const o=new THREE.Mesh(g,m);o.castShadow=cast;o.receiveShadow=true;scene.add(o);
 }
 group.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
}
function addInstances(scene,g,m,transforms,shadow=true){
 if(!transforms.length){g.dispose();return null;}
 const mesh=new THREE.InstancedMesh(g,m,transforms.length);const matrix=new THREE.Matrix4(),quat=new THREE.Quaternion();
 transforms.forEach((v,i)=>{quat.copy(v.q||new THREE.Quaternion());matrix.compose(V(...v.p),quat,V(...v.s));mesh.setMatrixAt(i,matrix);if(v.color)mesh.setColorAt(i,new THREE.Color(v.color));});
 mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=shadow;mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
function treeTransforms(map){
 const trunks=[],leaves=[],twigs=[];const up=V(0,1,0),random=seedRng(map.seed^0xa661);
 function segment(a,b,rad,list){const A=V(...a),B=V(...b),d=B.clone().sub(A);list.push({p:A.add(B).multiplyScalar(.5).toArray(),s:[rad*2,d.length(),rad*2],q:new THREE.Quaternion().setFromUnitVectors(up,d.normalize())});}
 for(const o of map.obstacles.filter(o=>o.kind==='tree')){
  const [x,z]=toWorld(o.x,o.y,map),h=o.height,tr=meters(o.r);
  const leanX=(random()-.5)*.45,leanZ=(random()-.5)*.45;
  const trunkTop=h*.73;segment([x,0,z],[x+leanX,trunkTop,z+leanZ],tr,trunks);
  const pine=o.style===1,crownR=pine?1.55:2.10;
  for(let k=0;k<12;k++){
   const a=k*TAU/12+random()*.32,level=h*(.52+(k%4)*.09),
   length=crownR*(pine?(1-(level/h-.5)*1.35):(.74+random()*.3));
   const sx=x+leanX*.65,sz=z+leanZ*.65,tx=sx+Math.cos(a)*length,tz=sz+Math.sin(a)*length,ty=level+(.45+random()*.55);
   segment([sx,level-1,sz],[tx,ty,tz],tr*(.28+random()*.14),twigs);
   const count=pine?15:19;
   for(let j=0;j<count;j++){
    const theta=random()*TAU,ri=Math.sqrt(random())*.83;
    const px=tx+Math.cos(theta)*ri,pz=tz+Math.sin(theta)*ri,py=ty+(random()-.5)*1.2;
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler((random()-.5)*PI,random()*TAU,(random()-.5)*PI));
    const size=(pine?.94:1.1)*(.80+random()*.40);const colors=['#9bb678','#6c944f','#7c9b57','#b0c886'];
    leaves.push({p:[px,py,pz],s:[size,size,1],q,color:colors[Math.floor(random()*4)]});
   }
  }
  for(let j=0;j<45;j++){
   const a=random()*TAU,r=Math.sqrt(random())*crownR*.78,py=h-.65+random()*.65;
   const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(random()*PI,random()*TAU,random()*PI));
   leaves.push({p:[x+leanX+Math.cos(a)*r,py,z+leanZ+Math.sin(a)*r],s:[1.05,1.05,1],q,color:'#a0be80'});
  }
 }
 return{trunks,twigs,leaves};
}
function buildRockGeometry(style){
 const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.10*Math.sin(x*8+y*5+style)+.065*Math.sin(z*11-y*4+style*2);
  p.setXYZ(i,x*k,Math.max(-.73,y*k),z*k);
 }
 p.needsUpdate=true;g.computeVertexNormals();
 // Derive UV from the spherical geometry built in; real scanned stone maps
 // and normal texture give uneven granular mineral surfaces.
 return g;
}
function buildWorld(map,mats,scene,assets){
 const rx=meters(map.landRx),rz=meters(map.landRy),sand=flatEllipse(mats.sand,rx+.25,rz+.25,-.012,3.2),grass=flatEllipse(mats.grass,rx-.65,rz-.65,0,3.1);
 scene.add(sand,grass);
 const oceanGeom=new THREE.PlaneGeometry(175,175);const ouv=oceanGeom.attributes.uv;for(let i=0;i<ouv.count;i++)ouv.setXY(i,ouv.getX(i)*24,ouv.getY(i)*24);
 const ocean=new THREE.Mesh(oceanGeom,mats.water);ocean.rotation.x=-PI/2;ocean.position.y=-.061;ocean.receiveShadow=true;scene.add(ocean);
 const staticWorld=new THREE.Group(),roads=[[[8,23],[18,23],[30,23],[43,23],[52,23]],[[24,8],[24,20],[24,32],[24,38]],[[37,7],[37,21],[37,34],[37,39]]];
 for(const path of roads)for(let i=0;i<path.length-1;i++)lineRoad(staticWorld,mats.dirt,toWorld(units(path[i][0]),units(path[i][1]),map),toWorld(units(path[i+1][0]),units(path[i+1][1]),map),1.7);
 for(const o of map.obstacles){
  if(o.kind==='house'){
   buildHouse(staticWorld,mats,o,map);
   const [x,z]=toWorld(o.x,o.y,map),frontZ=z+meters(o.h)/2;lineRoad(staticWorld,mats.dirt,[x,frontZ],[x,frontZ+2.25],1.20);
  }else if(o.kind==='car'&&assets?.coveredCar?.scene){
   const visual=assets.coveredCar.scene.clone(true),bb=new THREE.Box3().setFromObject(visual),size=bb.getSize(V()),center=bb.getCenter(V());const [x,z]=toWorld(o.x,o.y,map);
   const sx=meters(o.w)/Math.max(.001,size.x),sz=meters(o.h)/Math.max(.001,size.z),sy=Math.min(sx,sz);visual.scale.set(sx,sy,sz);visual.position.set(x-center.x*sx,-bb.min.y*sy,z-center.z*sz);visual.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});scene.add(visual);
  }else if(o.kind==='car')buildCar(staticWorld,mats,o,map);
 }
 combineStatic(staticWorld,scene);
 const trees=treeTransforms(map);
 // Tapered branching trunks, 3D leaf layers and actual bark material.
 addInstances(scene,new THREE.CylinderGeometry(.36,.50,1,12),mats.bark,trees.trunks);
 addInstances(scene,new THREE.CylinderGeometry(.20,.50,1,7),mats.bark,trees.twigs);
 const leafGeom=new THREE.PlaneGeometry(1,1);addInstances(scene,leafGeom,mats.leaves,trees.leaves,true);
 for(let i=0;i<3;i++){
  const rocks=map.obstacles.filter(o=>o.kind==='rock'&&o.style%3===i).map(o=>{const [x,z]=toWorld(o.x,o.y,map),ry=o.height/1.8;
   return {p:[x,ry*.72,z],s:[meters(o.r)*.95,ry,meters(o.r)*.95],q:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,i*1.7,0))};});
  addInstances(scene,buildRockGeometry(i),mats.stone,rocks,true);
 }
}
function makeMinimap(map){
 const cv=document.createElement('canvas');cv.width=276;cv.height=206;const c=cv.getContext('2d'),sx=cv.width/map.w,sy=cv.height/map.h;
 c.fillStyle='#28626b';c.fillRect(0,0,cv.width,cv.height);c.beginPath();c.ellipse(cv.width/2,cv.height/2,map.landRx*sx,map.landRy*sy,0,0,TAU);c.fillStyle='#537c46';c.fill();c.strokeStyle='#a6c2a0';c.stroke();
 const rect=o=>{c.fillRect((o.x-o.w/2)*sx,(o.y-o.h/2)*sy,o.w*sx,o.h*sy);};
 for(const o of map.obstacles){if(o.kind==='house'){c.fillStyle='#d6b593';rect(o);}else if(o.kind==='car'){c.fillStyle='#b8c6c2';rect(o);}else{c.beginPath();c.arc(o.x*sx,o.y*sy,Math.max(1.7,o.r*sx),0,TAU);c.fillStyle=o.kind==='rock'?'#b4b2a6':'#254b30';c.fill();}}
 return cv;
}
function makePickup(p,mats){
 const group=new THREE.Group(),medical=p.kind==='heal',shield=p.kind==='shield',blast=p.kind==='blast';
 // Original recognizable fictional silhouettes: purely representational
 // static game artwork, no physical mechanism or functional parts.
 const part=(w,h,d,x,y,z,m,r=.012,rot=0)=>{
  const mesh=addMesh(group,new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/3,h/3,d/3)),m,x,y,z);
  mesh.rotation.y=rot;mesh.castShadow=false;return mesh;
 };
 if(blast){
  // Distinct olive segmented spherical game collectible, with dark
  // decorative band and bright cap so it reads as the throwable item.
  const pulse=addMesh(group,new THREE.SphereGeometry(.115,20,16),mats.car0,0,.134,0);pulse.scale.set(.92,1.10,.92);pulse.castShadow=false;
  for(const y of [.082,.131,.18]){const band=addMesh(group,new THREE.TorusGeometry(.102-.8*Math.abs(y-.131),.006,6,24),mats.gearTrim,0,y,0,[Math.PI/2,0,0]);band.castShadow=false;}
  part(.110,.04,.105,0,.24,0,mats.gearTrim,.014);
  part(.064,.027,.068,0,.268,0,mats.gearLight,.009);
 }else if(medical||shield){
  const m=medical?mats.medical:mats.shield;
  part(.32,.16,.28,0,.095,0,m,.025);
  part(.36,.045,.30,0,.187,0,mats.gearTrim,.012);
  for(const side of [-1,1])part(.032,.18,.283,side*.108,.1,0,mats.gearTrim,.006);
  if(medical){part(.12,.012,.032,0,.222,0,mats.light);part(.032,.012,.12,0,.222,0,mats.light);}
  else {part(.19,.026,.19,0,.226,0,mats.gearLight,.025);}
 }else{
  const pistol=p.kind==='pistol',scout=p.kind==='scout',shotgun=p.kind==='shotgun',length=pistol?.24:scout?.65:shotgun?.56:.49;
  part(length*.53,.072,.065,-length*.09,.10,0,mats.gearBody,.010);
  part(length*.47,.030,.052,-length*.08,.151,0,mats.gearTrim,.007);
  const tube=addMesh(group,new THREE.CylinderGeometry(pistol?.014:.018,pistol?.014:.018,length*.45,16),mats.gearTrim,length*.32,.107,0,[0,0,Math.PI/2]);tube.castShadow=false;
  const muzzle=addMesh(group,new THREE.CylinderGeometry(.024,.024,.03,16),mats.gearLight,length*.51,.107,0,[0,0,Math.PI/2]);muzzle.castShadow=false;
  part(.055,.083,.046,-length*.23,.058,.044,mats.gearTrim,.012,.24);
  if(!pistol){
   part(length*.22,.065,.080,-length*.44,.102,0,mats.gearLight,.016);
   part(length*.28,.055,.075,length*.16,.10,0,mats.gearBody,.015);
   part(.065,.062,.065,-length*.035,.054,.046,mats.gearTrim,.012,.20);
  }
  if(scout){const optic=addMesh(group,new THREE.CylinderGeometry(.024,.024,.155,18),mats.gearTrim,-.015,.19,0,[0,0,Math.PI/2]);optic.castShadow=false;}

 }
 const ring=new THREE.Mesh(new THREE.RingGeometry(.24,.252,24),new THREE.MeshBasicMaterial({color:medical?'#ff9d89':shield?'#91dcf1':blast?'#ffc375':'#efd297',transparent:true,side:THREE.DoubleSide,depthWrite:false}));
 ring.rotation.x=-PI/2;ring.position.y=.014;group.add(ring);
 const batches=new Map();
 for(const mesh of [...group.children]){mesh.updateMatrix();let geom=mesh.geometry.clone().applyMatrix4(mesh.matrix);if(geom.index){const next=geom.toNonIndexed();geom.dispose();geom=next;}const list=batches.get(mesh.material)||[];list.push(geom);batches.set(mesh.material,list);group.remove(mesh);mesh.geometry.dispose();}
 for(const [material,geos] of batches){const geom=mergeGeometries(geos,false);for(const g of geos)g.dispose();if(geom){const mesh=new THREE.Mesh(geom,material);mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);}}
 return group;
}
function cameraPoint(map,x,z,yaw){const p=cameraBoom(map,x,z,yaw);return V(p.x,p.y,p.z);}
export function createArena3D(canvas,mini,assets,map){
 if(map.version!==ARENA_GEOMETRY_VERSION)throw Error('Arena geometry version mismatch');
 const q=quality(),renderer=new THREE.WebGLRenderer({canvas,antialias:!q.low,powerPreference:'high-performance',alpha:false});
 renderer.setPixelRatio(q.dpr);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new THREE.Scene();if(assets.sky){assets.sky.mapping=THREE.EquirectangularReflectionMapping;scene.background=assets.sky;scene.backgroundIntensity=.91;}else scene.background=new THREE.Color('#c0d8e4');scene.fog=new THREE.Fog('#c0d8e4',28,85);
 const camera=new THREE.PerspectiveCamera(60,1,.06,125);camera.position.set(0,CAMERA_EYE_M,0);
 const ambient=new THREE.HemisphereLight('#e7f2ff','#9f9b83',2.65);scene.add(ambient);
 const indoorFill=new THREE.PointLight('#fff0d4',0,7,2);scene.add(indoorFill);
 const sun=new THREE.DirectionalLight('#fff1d9',3.1);sun.position.set(-28,50,18);sun.castShadow=true;sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.camera.left=-33;sun.shadow.camera.right=33;sun.shadow.camera.top=27;sun.shadow.camera.bottom=-27;sun.shadow.camera.near=.5;sun.shadow.camera.far=100;sun.shadow.normalBias=.030;sun.shadow.bias=-.0003;scene.add(sun,sun.target);
 const mats=makeMaterials(assets);buildWorld(map,mats,scene,assets);
 const foreground=makeArenaViewModel();
 const kit=makeRiggedHumanKit(makeHumanKit(assets),assets.rigged,assets.tactical),humans=new Map(),pickups=new Map(),shots=new Map(),blasts=new Map(),seenBlasts=new Set();
 const blastGeo=new THREE.SphereGeometry(1,20,12),blastRingGeo=new THREE.RingGeometry(.89,1,40);
 const minimap=makeMinimap(map),mc=mini?.getContext('2d',{alpha:false});
 const zoneGeom=new THREE.RingGeometry(.992,1.0,128),zoneMat=new THREE.MeshBasicMaterial({color:'#e27264',side:THREE.DoubleSide,transparent:true,opacity:.88,depthWrite:false});
 const zoneMesh=new THREE.Mesh(zoneGeom,zoneMat);zoneMesh.rotation.x=-PI/2;zoneMesh.position.y=.026;scene.add(zoneMesh);
 const tracerGeo=new THREE.SphereGeometry(.032,8,6),tracerMat=new THREE.MeshBasicMaterial({color:'#ffd698'});
 let cameraState=null,previousViewer=null,disposed=false,viewYaw=null;
 let lastWidth=0,lastHeight=0,lastMini=0,frame=0,camReady=false,pixelRatio=q.dpr,frameMs=32,lastFrame=0,qualityAt=0,samples=0;const frustum=new THREE.Frustum(),proj=new THREE.Matrix4(),sphere=new THREE.Sphere(V(),1.1);
 function render(state,viewer,ownId,yaw,delta,now,perspective='third',pitch=0){
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
  // Native backing pixels on capable displays; lower resolution only after
  // sustained slow frames, with hysteresis, never upscale a blurred buffer.
  const renderDt=lastFrame?clamp((now-lastFrame)/1000,0,.75):0;
  if(lastFrame&&now-lastFrame<2500){frameMs=frameMs*.90+Math.min(320,now-lastFrame)*.10;samples++;}
  lastFrame=now;
  if(samples>14&&now-qualityAt>1400){
   let next=pixelRatio;
   if(frameMs>85&&pixelRatio>.75)next=Math.max(.75,pixelRatio-.22);
   else if(frameMs>65&&pixelRatio>1.0)next=Math.max(1,pixelRatio-.28);
   else if(samples>32&&frameMs>46&&pixelRatio>1.0)next=Math.max(1,pixelRatio-.18);
   else if(frameMs<29&&pixelRatio<q.dpr&&samples>100&&now-qualityAt>4500)next=Math.min(q.dpr,pixelRatio+.10);
   if(Math.abs(next-pixelRatio)>.025){pixelRatio=next;renderer.setPixelRatio(pixelRatio);renderer.setSize(width,height,false);qualityAt=now;samples=0;}
  }

  if(lastWidth!==width||lastHeight!==height){renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();lastWidth=width;lastHeight=height;}
  const subject=state.players.find(p=>p.id===viewer&&p.alive)||state.players.find(p=>p.alive);
  const pos=subject?toWorld(subject.x,subject.y,map):[0,0];
  if(previousViewer!==viewer){cameraState=null;viewYaw=null;previousViewer=viewer;}
  viewYaw=viewYaw===null?yaw:viewYaw+Math.atan2(Math.sin(yaw-viewYaw),Math.cos(yaw-viewYaw))*(1-Math.exp(-renderDt/.06));
  cameraState=smoothCameraBoom(map,pos[0],pos[1],viewYaw,cameraState,renderDt);
  camera.position.set(cameraState.x,cameraState.y,cameraState.z);if(perspective==='first')camera.position.set(pos[0],CAMERA_EYE_M,pos[1]);camReady=true;
  const indoors=arenaIndoor(map,pos[0],pos[1]);
  indoorFill.position.set(pos[0],2.3,pos[1]);indoorFill.intensity+=(Number(indoors)*2.3-indoorFill.intensity)*(1-Math.exp(-renderDt/.24));
  // Keep eye-height exact, including during interpolation and doorway passage.
  camera.position.y=CAMERA_EYE_M;
  const forward=V(Math.cos(viewYaw),0,Math.sin(viewYaw));
  const dist=Math.hypot(camera.position.x-pos[0],camera.position.z-pos[1]);
  const targetFov=perspective==='first'?75:60+15*clamp((1.7-dist)/1.15,0,1);camera.fov+=(targetFov-camera.fov)*(1-Math.exp(-renderDt/.12));camera.updateProjectionMatrix();
  if(perspective==='first')camera.lookAt(pos[0]+forward.x*5,CAMERA_EYE_M+Math.tan(pitch)*5,pos[1]+forward.z*5);else camera.lookAt(pos[0]+forward.x*(dist<1.2?1.4:1.65),(dist<1.2?1.38:1.12)+Math.tan(pitch)*(dist+1.65),pos[1]+forward.z*(dist<1.2?1.4:1.65));
  camera.updateMatrixWorld();proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(proj);
  const active=new Set();
  for(const p of state.players){if(!p.alive)continue;active.add(p.id);
   let model=humans.get(p.id);if(!model){model=kit.make(p);humans.set(p.id,model);scene.add(model.root);}
   const [x,z]=toWorld(p.x,p.y,map);model.root.position.set(x,0,z);
   sphere.center.set(x,.9,z);model.root.visible=(p.id===viewer?dist>=.95:frustum.intersectsSphere(sphere));
   if(model.root.visible)model.pose(p,now,p.id===ownId);
  }
  for(const [id,model] of humans)if(!active.has(id)){model.dispose();humans.delete(id);}
  const loot=new Set();for(const p of state.pickups){loot.add(p.id);let o=pickups.get(p.id);if(!o){o=makePickup(p,mats);pickups.set(p.id,o);scene.add(o);}const [x,z]=toWorld(p.x,p.y,map);o.position.set(x,0,z);o.rotation.y=.4+p.id*.68;}
  for(const [id,o] of pickups)if(!loot.has(id)){scene.remove(o);o.traverse(obj=>{if(obj.isMesh){obj.geometry.dispose();if(obj.material.isMeshBasicMaterial)obj.material.dispose();}});pickups.delete(id);}
  const shotIds=new Set();
  for(const p of state.shots){shotIds.add(p.id);let o=shots.get(p.id);if(!o){o=new THREE.Mesh(tracerGeo,tracerMat);shots.set(p.id,o);scene.add(o);}
   const [x,z]=toWorld(p.x+p.vx*delta,p.y+p.vy*delta,map);o.position.set(x,1.22,z);}
  for(const [id,o] of shots)if(!shotIds.has(id)){scene.remove(o);shots.delete(id);}
  if(state.zone){const [x,z]=toWorld(state.zone.x,state.zone.y,map),r=meters(state.zone.r);zoneMesh.position.set(x,.026,z);zoneMesh.scale.set(r,r,1);}
  // Original brief fictional game pulse visuals. Positions and event IDs
  // originate from accepted game events, never from client hit prediction.
  for(const ev of state.soundEvents||[]){if(ev.kind!=='blast'||seenBlasts.has(ev.id))continue;
   seenBlasts.add(ev.id);if(seenBlasts.size>64)seenBlasts.delete(seenBlasts.values().next().value);
   const [x,z]=toWorld(ev.x,ev.y,map),g=new THREE.Group(),flash=new THREE.Mesh(blastGeo,new THREE.MeshBasicMaterial({color:'#ffbf74',transparent:true,opacity:.48,depthWrite:false})),ring=new THREE.Mesh(blastRingGeo,new THREE.MeshBasicMaterial({color:'#ffe0a2',transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));
   flash.position.y=.3;ring.rotation.x=-PI/2;ring.position.y=.05;g.position.set(x,0,z);g.add(flash,ring);scene.add(g);blasts.set(ev.id,{g,flash,ring,start:now});
  }
  for(const [id,b] of blasts){const t=(now-b.start)/580;if(t>=1){scene.remove(b.g);b.flash.material.dispose();b.ring.material.dispose();blasts.delete(id);continue;}
   const scale=.15+t*2.4;b.flash.scale.set(scale,.65*scale,scale);b.ring.scale.setScalar(scale);b.flash.material.opacity=(1-t)*.42;b.ring.material.opacity=(1-t)*.85;
  }
  // Real shadow maps are refreshed at a lower cadence than geometry to
  // preserve performance for 20 moving humans on mobile.
  if(frame++%(frameMs>48?5:3)===0)renderer.shadowMap.needsUpdate=true;
  renderer.render(scene,camera);const hasProp=perspective==='first'&&subject?.alive&&foreground.render(renderer,width,height,subject,now);canvas.dataset.firstPersonProp=hasProp?'1':'0';
  if(mc&&now-lastMini>155){lastMini=now;const w=mini.width,h=mini.height,sx=w/map.w,sy=h/map.h;mc.drawImage(minimap,0,0,w,h);
    if(state.zone){mc.beginPath();mc.ellipse(state.zone.x*sx,state.zone.y*sy,state.zone.r*sx,state.zone.r*sy,0,0,TAU);mc.strokeStyle='#f7a08d';mc.lineWidth=1.4;mc.stroke();}
    for(const p of state.players)if(p.alive){mc.fillStyle=p.id===ownId?'#b7ffe0':'#f9d693';mc.beginPath();mc.arc(p.x*sx,p.y*sy,p.id===ownId?2.7:1.6,0,0+TAU);mc.fill();}
  }
  if(subject){canvas.dataset.motionT=now.toFixed(2);canvas.dataset.motionX=subject.x.toFixed(2);canvas.dataset.motionY=subject.y.toFixed(2);canvas.dataset.motionBlend=(subject.motionBlend??0).toFixed(3);}
  canvas.dataset.arenaArt='real3d';canvas.dataset.riggedHuman=assets.rigged?'1':'0';canvas.dataset.tacticalHuman=assets.tactical?'1':'0';canvas.dataset.perspective=perspective;canvas.dataset.cameraHeight=String(camera.position.y);canvas.dataset.arenaDrawCalls=String(renderer.info.render.calls);canvas.dataset.arenaDpr=pixelRatio.toFixed(2);canvas.dataset.arenaFrameMs=frameMs.toFixed(1);
 }
 function dispose(){if(disposed)return;disposed=true;foreground.dispose();for(const model of humans.values())model.dispose();kit.dispose();for(const b of blasts.values()){b.flash.material.dispose();b.ring.material.dispose();}blastGeo.dispose();blastRingGeo.dispose();scene.traverse(o=>{if(o.isMesh)o.geometry?.dispose();if(o.isInstancedMesh)o.dispose?.();});for(const pickup of pickups.values())pickup.traverse(o=>{if(o.isMesh&&o.material?.isMeshBasicMaterial)o.material.dispose();});humans.clear();pickups.clear();shots.clear();blasts.clear();seenBlasts.clear();for(const m of Object.values(mats))m.dispose();zoneMat.dispose();tracerMat.dispose();sun.shadow.map?.dispose();renderer.renderLists.dispose();renderer.dispose();renderer.forceContextLoss();}
 return{render,dispose};
}

// Original Clipi rig over CC0 generic anatomical head + fitted cloth shell.
// Real meter proportions, continuous skinned garments and articulated limbs.
// All player position, aim, weapon and motion come from server snapshots.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import anatomy from './assets/arena/real3d/human-anatomy.json';
import {ACTOR_HEIGHT_M,ACTOR_SHOULDER_M} from './arena-world.mjs';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),from=a=>V(...a);
const bonesData=anatomy.bones.map(b=>({...b,a:from(b.start),b:from(b.end)}));
const boneIndex=Object.fromEntries(bonesData.map((b,i)=>[b.name,i]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function geo(d,skin=false){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(d.positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(d.uv,2));g.setIndex(d.indices);g.computeVertexNormals();
 for(const [s,n,m] of d.groups)g.addGroup(s,n,m);
 if(skin){g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(d.skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(d.skinWeights,4));}
 g.computeBoundingSphere();return g;
}
const MAT=(color,roughness=.8,extra={})=>new THREE.MeshStandardMaterial({color,roughness,...extra});
function box(w,h,d,rad=.02){return new RoundedBoxGeometry(w,h,d,2,Math.min(rad,w/3,h/3,d/3));}
function add(parent,geometry,material,x,y,z,rot=null){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);if(rot)m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function copyMesh(parent,m){const c=m.clone();c.geometry=m.geometry;c.material=m.material;parent.add(c);return c;}
function createHead(){
 const geometry=geo(anatomy.head);const p=geometry.attributes.position;const cols=[];
 const base=new THREE.Color('#bd8d70'),warm=new THREE.Color('#986354'),lip=new THREE.Color('#94514c'),shadow=new THREE.Color('#8f6955');
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),c=base.clone();
   const variation=(Math.sin(x*95+y*87)*Math.sin(z*81+y*50))*.036;c.multiplyScalar(1+variation);
   const cheeks=Math.exp(-((Math.abs(x)-.043)**2/.00027+(y-1.624)**2/.00024+(z+.142)**2/.0006));c.lerp(warm,cheeks*.36);
   const lips=Math.exp(-(x*x/.00048+(y-1.568)**2/.000033+(z+.153)**2/.00022));c.lerp(lip,lips*.8);
   const chin=Math.exp(-(x*x/.0010+(y-1.546)**2/.00026+(z+.12)**2/.0005));c.lerp(shadow,chin*.20);
   cols.push(c.r,c.g,c.b);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));return geometry;
}
const ringGeometry=(points,seg=24)=>new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),seg);
export function makeHumanKit(textures){
 const clothMap=textures.camo;clothMap.wrapS=clothMap.wrapT=THREE.RepeatWrapping;clothMap.repeat.set(2,2);clothMap.colorSpace=THREE.SRGBColorSpace;
 const shirt=MAT('#c3c9a7',.93,{map:clothMap});const pants=MAT('#a1ab83',.94,{map:clothMap});
 const skin=MAT('#ffffff',.66,{vertexColors:true});const glove=MAT('#202721',.92);
 const helmet=MAT('#828b68',.78,{map:clothMap});const nylon=MAT('#343f2a',.91);const pack=MAT('#919976',.93,{map:clothMap});
 const strap=MAT('#282f23',.83),sole=MAT('#252622',.88),boot=MAT('#403e2b',.82),buckle=MAT('#6b7062',.54,{metalness:.14});
 const prop=MAT('#343e3e',.57,{metalness:.23}),propAccent=MAT('#9cab9a',.50,{metalness:.20});
 const clothGeometry=geo(anatomy.cloth,true),headGeometry=createHead(),handGeometries={l:geo(anatomy.hands.l),r:geo(anatomy.hands.r)};
 // Static costume templates share geometry/materials for every actor.
 const accessories=new THREE.Group();
 add(accessories,headGeometry,skin,0,0,0);
 const eyeWhite=MAT('#d8cebb',.40),iris=MAT('#554c3c',.45),pupil=MAT('#171c18',.39);
 for(const eye of anatomy.eyes){
  add(accessories,new THREE.SphereGeometry(.012,12,8),eyeWhite,...eye);
  add(accessories,new THREE.SphereGeometry(.0063,10,8),iris,eye[0],eye[1],eye[2]-.0098);
  add(accessories,new THREE.SphereGeometry(.003,8,6),pupil,eye[0],eye[1],eye[2]-.014);
 }
 // Generic protective helmet: adult anatomy face survives beneath visor rim.
 // No replica equipment, brands or real-world weapon model.
 const hg=ringGeometry([[.105,1.665],[.116,1.685],[.118,1.704],[.111,1.742],[.094,1.772],[.060,1.796],[.013,ACTOR_HEIGHT_M]],32);
 hg.scale(.91,1,1.06);add(accessories,hg,helmet,0,0,-.041);
 const rim=ringGeometry([[.109,1.667],[.111,1.682],[.116,1.684],[.114,1.669]],28);rim.scale(.92,1,1.08);add(accessories,rim,strap,0,0,-.041);
 add(accessories,box(.058,.038,.026,.007),buckle,0,1.711,-.164);
 for(const side of [-1,1]){
  add(accessories,box(.023,.043,.045,.007),strap,side*.104,1.699,-.03);
  add(accessories,box(.012,.024,.018,.003),buckle,side*.113,1.704,-.049);
  const curve=new THREE.LineCurve3(V(side*.096,1.679,-.041),V(side*.057,1.555,-.093));
  add(accessories,new THREE.TubeGeometry(curve,6,.006,6,false),strap,0,0,0);
 }
 // Tailored vest, hiking rig, sewn pockets, webbing and buckles sit on a
 // continuous anatomical garment rather than disconnected doll segments.
 add(accessories,box(.326,.360,.125,.038),nylon,0,1.245,-.112);
 add(accessories,box(.282,.270,.038,.018),pack,0,1.245,-.183);
 for(const side of [-1,1]){
  add(accessories,box(.046,.192,.026,.01),strap,side*.116,1.390,-.126,[.13,0,0]);
  add(accessories,box(.034,.032,.025,.003),buckle,side*.115,1.310,-.163);
  add(accessories,box(.052,.121,.115,.018),nylon,side*.165,1.174,-.008);
  add(accessories,box(.024,.210,.013,.003),strap,side*.096,1.255,-.210);
  add(accessories,box(.04,.037,.018,.004),buckle,side*.10,1.195,-.224);
 }
 for(const x of [-.094,0,.094]){
  add(accessories,box(.081,.138,.072,.014),pack,x,1.115,-.205);
  add(accessories,box(.077,.038,.013,.004),strap,x,1.160,-.245);
  add(accessories,box(.044,.008,.007,.002),buckle,x,1.134,-.251);
 }
 // Rear backpack, seams and smaller accessory pouch.
 add(accessories,box(.265,.343,.156,.042),pack,0,1.247,.149);
 add(accessories,box(.204,.123,.044,.017),nylon,0,1.149,.246);
 for(const side of [-1,1]){
  add(accessories,box(.028,.290,.010,.003),strap,side*.091,1.253,.235);
  add(accessories,box(.052,.027,.018,.004),buckle,side*.09,1.190,.248);
  for(const offset of [-.07,0,.07])add(accessories,box(.052,.007,.005,.001),strap,side*.076,1.25+offset,.256);
 }
 add(accessories,box(.258,.042,.173,.018),strap,0,.967,.003);add(accessories,box(.045,.036,.018,.005),buckle,0,.966,-.119);
 const footwear=new THREE.Group();
 add(footwear,box(.112,.119,.133,.031),boot,0,-.004,-.018);
 add(footwear,box(.118,.072,.217,.037),boot,0,-.038,-.074);
 add(footwear,box(.120,.018,.222,.015),sole,0,-.065,-.076);
 for(let i=0;i<3;i++)add(footwear,box(.071,.010,.009,.002),strap,0,.025-i*.012,-.105+i*.012);
 const pickupProp=new THREE.Group();
 // Purely fictional visually representational game item, no actual firearm
 // engineering or reproduction. Shape changes distinguish game cosmetics.
 add(pickupProp,box(.070,.115,.390,.015),prop,0,.018,-.16);
 add(pickupProp,box(.045,.043,.085,.008),propAccent,0,.043,-.385);
 add(pickupProp,box(.048,.077,.072,.009),prop,0,-.050,-.176);
 add(pickupProp,box(.060,.039,.098,.008),propAccent,0,.073,-.12);
 function batch(group){
  const byMaterial=new Map();
  for(const obj of [...group.children]){
    obj.updateMatrix();let g=obj.geometry.clone().applyMatrix4(obj.matrix);
    if(g.index)g=g.toNonIndexed();
    const list=byMaterial.get(obj.material)||[];list.push(g);byMaterial.set(obj.material,list);
    group.remove(obj);
  }
  for(const [mat,list] of byMaterial){const g=mergeGeometries(list,false);for(const item of list)item.dispose();if(g){const obj=new THREE.Mesh(g,mat);obj.castShadow=true;obj.receiveShadow=true;group.add(obj);}}
 }
 batch(accessories);batch(footwear);batch(pickupProp);
 const restDirs=bonesData.map(b=>b.b.clone().sub(b.a).normalize());
 const restLengths=bonesData.map(b=>b.a.distanceTo(b.b));
 function boneSeg(skeleton,name,a,b){
  const i=boneIndex[name],bone=skeleton[i];bone.position.copy(a);bone.quaternion.setFromUnitVectors(restDirs[i],b.clone().sub(a).normalize());
 }
 function twoBone(hip,target,L,M,bend){
  const d=target.clone().sub(hip),length=clamp(d.length(),.05,L+M-.0001),axis=d.normalize();
  const along=(L*L-M*M+length*length)/(2*length),off=Math.sqrt(Math.max(0,L*L-along*along));
  const normal=bend.clone().addScaledVector(axis,-bend.dot(axis)).normalize();
  return [hip.clone().addScaledVector(axis,along).addScaledVector(normal,off),hip.clone().addScaledVector(axis,length)];
 }
 function make(player){
  const root=new THREE.Group(),cloth=new THREE.SkinnedMesh(clothGeometry,[shirt,pants]),bones=[];
  cloth.castShadow=true;cloth.receiveShadow=true;cloth.frustumCulled=false;
  for(const b of bonesData){const bn=new THREE.Bone();bn.name=b.name;bn.position.copy(b.a);cloth.add(bn);bones.push(bn);}
  root.add(cloth);cloth.bind(new THREE.Skeleton(bones));
  for(const m of accessories.children)copyMesh(root,m);
  const propObject=new THREE.Group();for(const m of pickupProp.children)copyMesh(propObject,m);root.add(propObject);propObject.visible=false;
  for(const prefix of ['l','r']){
   const foot=bones[boneIndex[prefix+'Foot']],hand=bones[boneIndex[prefix+'Hand']];
   for(const m of footwear.children)copyMesh(foot,m);
   const mitten=new THREE.Mesh(handGeometries[prefix],glove);mitten.castShadow=true;hand.add(mitten);
   // Cloth webbing on outer thigh and compact boot/knee reinforcement,
   // anchored to the actual bones and following natural movement.
   const thigh=bones[boneIndex[prefix+'Thigh']],shin=bones[boneIndex[prefix+'Shin']],side=prefix==='l'?1:-1;
   add(thigh,box(.073,.095,.105,.016),pack,side*.071,-.16,0);
   add(shin,box(.086,.105,.030,.018),nylon,0,-.008,-.052);
   add(hand,box(.032,.048,.055,.010),glove,0,-.006,-.012);
  }
  const marker=new THREE.Mesh(new THREE.RingGeometry(.28,.303,32),new THREE.MeshBasicMaterial({color:player.color||'#8ee1cc',transparent:true,opacity:.87,side:THREE.DoubleSide,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.position.y=.018;root.add(marker);
  const labelCanvas=document.createElement('canvas');labelCanvas.width=256;labelCanvas.height=64;
  const labelTex=new THREE.CanvasTexture(labelCanvas);labelTex.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTex,transparent:true,depthTest:true,depthWrite:false}));
  label.scale.set(.95,.2375,1);label.position.y=2.04;root.add(label);
  let previousLabel='';
  const updateLabel=(p,own)=>{
   const key=p.name+'|'+p.health+'|'+p.shield+'|'+p.champion+'|'+own;
   if(key===previousLabel)return;previousLabel=key;
   const ctx=labelCanvas.getContext('2d');ctx.clearRect(0,0,256,64);ctx.textAlign='center';ctx.font='700 29px Arial,sans-serif';
   ctx.strokeStyle='#16201c';ctx.lineWidth=6;const text=(p.champion?'♛ ':'')+(p.name||'Player').slice(0,17);
   ctx.strokeText(text,128,33,247);ctx.fillStyle=own?'#c8ffeb':'#eff6de';ctx.fillText(text,128,33,247);
   ctx.fillStyle='#172b23';ctx.fillRect(65,40,126,7);ctx.fillStyle=p.health<30?'#e56859':'#77c18c';ctx.fillRect(65,40,126*p.health/100,7);
   if(p.shield){ctx.fillStyle='#8bd9ef';ctx.fillRect(65,48,126*p.shield/60,4);}labelTex.needsUpdate=true;
  };
  function pose(p,t,own){
   const moving=Math.hypot(p.vx||0,p.vy||0)>7,phase=(p.travel||0)/34*Math.PI*2;
   const yaw=-Math.PI/2-(p.aim||0);root.rotation.y=yaw;
   root.position.y=0;const armed=!!p.weapon,hipBob=moving?.012*Math.cos(phase*2):0;
   for(const [prefix,side] of [['l',1],['r',-1]]){
    const i=boneIndex[prefix+'Thigh'],j=boneIndex[prefix+'Shin'],k=boneIndex[prefix+'Foot'];
    const hip=bonesData[i].a.clone();hip.y+=hipBob;
    const stride=moving?side*Math.cos(phase)*.235:0,raised=moving?Math.max(0,side*Math.sin(phase))*.14:0;
    const target=V(side*.111,.075+raised,-stride);
    const [knee,ankle]=twoBone(hip,target,restLengths[i],restLengths[j],V(0,0,-1));
    boneSeg(bones,prefix+'Thigh',hip,knee);boneSeg(bones,prefix+'Shin',knee,ankle);
    bones[k].position.copy(ankle);bones[k].quaternion.setFromAxisAngle(V(1,0,0),moving?.20*side*Math.sin(phase):0);
    const u=boneIndex[prefix+'UpperArm'],f=boneIndex[prefix+'Forearm'],h=boneIndex[prefix+'Hand'],shoulder=bonesData[u].a.clone();
    shoulder.y+=hipBob*.45;
    let wrist;
    if(armed)wrist=V(side*.078,1.215,-.365);
    else wrist=V(side*.205,1.02+(moving?.035*Math.abs(Math.cos(phase)):0),moving?stride*.83:-.025);
    const [elbow,wristFinal]=twoBone(shoulder,wrist,restLengths[u],restLengths[f],V(side*.8,-.30,.56));
    boneSeg(bones,prefix+'UpperArm',shoulder,elbow);boneSeg(bones,prefix+'Forearm',elbow,wristFinal);
    bones[h].position.copy(wristFinal);bones[h].quaternion.setFromUnitVectors(restDirs[h],wristFinal.clone().sub(elbow).normalize());
   }
   propObject.visible=armed;
   if(armed){propObject.position.set(0,1.225,-.37);propObject.scale.setScalar(p.weapon==='scout'?1.22:p.weapon==='auto'?1.04:.84);}
   marker.visible=own;marker.material.color.set('#8ef3c9');updateLabel(p,own);
  }
  function dispose(){labelTex.dispose();label.material.dispose();marker.geometry.dispose();marker.material.dispose();cloth.skeleton.dispose();root.removeFromParent();}
  return {root,pose,dispose};
 }
 return {make,dimensions:{height:ACTOR_HEIGHT_M,shoulders:ACTOR_SHOULDER_M},dispose(){for(const m of [shirt,pants,skin,glove,helmet,nylon,pack,strap,sole,boot,buckle,prop,propAccent,eyeWhite,iris,pupil])m.dispose();clothGeometry.dispose();headGeometry.dispose();handGeometries.l.dispose();handGeometries.r.dispose();for(const g of [accessories,footwear,pickupProp])for(const m of g.children)if(m.geometry&&m.geometry!==headGeometry)m.geometry.dispose();}};
}

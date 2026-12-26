// Original Clipi rig over CC0 generic anatomical head + fitted cloth shell.
// Real meter proportions, continuous skinned garments and articulated limbs.
// All player position, aim, weapon and motion come from server snapshots.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import anatomy from './assets/arena/real3d/human-anatomy.json';
import {ACTOR_HEIGHT_M,ACTOR_SHOULDER_M} from './arena-world.mjs';
import {gaitFoot,advanceGait,gaitProfile} from './arena-gait.mjs';
import {arenaAppearance} from './arena-catalog.mjs';
import {adultFacialPoint,adultTorsoPoint} from './arena-anatomy-detail.mjs';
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
 const geometry=geo(anatomy.head),p=geometry.attributes.position,cols=[];
 // Subtle adult male facial morphology from the anatomical base. Gaussian
 // regions change contours without changing the head/helmet height or rig.
 for(let i=0;i<p.count;i++){
  p.setXYZ(i,...adultFacialPoint(p.getX(i),p.getY(i),p.getZ(i)));
 }
 p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();

 const skin=new THREE.Color('#bd916f'),rose=new THREE.Color('#a77259'),lip=new THREE.Color('#966657'),beard=new THREE.Color('#5f534c'),brow=new THREE.Color('#3d3025'),eyeShade=new THREE.Color('#896655');
 const exp=(v)=>Math.exp(-v);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),c=skin.clone(),ax=Math.abs(x);
  const noise=Math.sin(x*459+y*371)*Math.sin(z*527+x*157)*.022+Math.sin(y*112+z*96)*.025;
  c.multiplyScalar(1+noise);
  const front=clamp((-z-.045)/.08,0,1),cheek=exp((ax-.056)**2/.00049+(y-1.615)**2/.00060+(z+.133)**2/.0010);
  c.lerp(rose,cheek*.32+exp((y-1.609)**2/.00031+(z+.173)**2/.00015+x*x/.0003)*.27);
  const underEye=exp((ax-.031)**2/.00042+(y-1.626)**2/.00012+(z+.139)**2/.00052);
  c.lerp(eyeShade,underEye*.35);
  const lips=exp(x*x/.00055+(y-1.568)**2/.000025+(z+.152)**2/.00020);
  c.lerp(lip,lips*.93);
  const jaw=exp((y-1.548)**2/.00103+(z+.099)**2/.0043)*front;
  const moustache=exp(x*x/.0013+(y-1.584)**2/.000065+(z+.147)**2/.00045);
   // Short beard shadow, individual fine stubble hue, natural temple hair.
  const stubble=Math.abs(Math.sin(x*879+y*583+z*619)*Math.sin(y*929-z*713));
  c.lerp(beard,Math.min(.68,jaw*.57+moustache*.32)*(.76+stubble*.35));
  const sideburn=exp((ax-.089)**2/.00028+(y-1.639)**2/.00050+(z+.045)**2/.0010);
  c.lerp(beard,sideburn*.72);

  const eyebrow=exp((ax-.030)**2/.00053+(y-(1.663-.010*Math.abs(ax-.03)/.03))**2/.000026+(z+.137)**2/.00045);
  c.lerp(brow,Math.min(.97,eyebrow*(.90+stubble*.12)));
  const ear=exp((ax-.113)**2/.00025+(y-1.619)**2/.0010);
  c.lerp(rose,ear*.28);
  cols.push(c.r,c.g,c.b);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));return geometry;
}
function shadeCloth(g){
 const p=g.attributes.position,c=[],si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
 for(let i=0;i<p.count;i++){
   const q=V(p.getX(i),p.getY(i),p.getZ(i));const original=q.clone(),ax=Math.abs(q.x);
   // Athletic torso: visible chest depth and natural taper, not oversized
   // shoulders. Clothing silhouette around shoulder stays <= .45m.
   q.set(...adultTorsoPoint(q.x,q.y,q.z));
   // Biceps/triceps and forearms swell modestly through uniform. Apply
   // based on actual skin weights, never to joints or gameplay collision.
   for(let j=0;j<4;j++){
     const index=si.getComponent(i,j),weight=sw.getComponent(i,j),b=bonesData[index];
     if(!weight||!b||!/(UpperArm|Forearm)$/.test(b.name))continue;
     const d=b.b.clone().sub(b.a),t=clamp(original.clone().sub(b.a).dot(d)/d.lengthSq(),0,1);
     const axis=b.a.clone().addScaledVector(d,t),rad=original.clone().sub(axis);
     const swell=Math.sin(Math.PI*t)**1.7*(b.name.endsWith('UpperArm')?.14:.085)*weight;
     q.addScaledVector(rad,swell);
   }
   p.setXYZ(i,q.x,q.y,q.z);
 }
 p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();

 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x);
   const seam=Math.exp(-((ax-(y<.96?.18:.20))**2)/.00007);
   const fold=.033*Math.sin(y*68+x*24+z*41)+.024*Math.cos(y*123-z*29);
   const dirt=Math.max(0,.05-y)*.6+Math.exp(-((y-.48)**2)/.005)*.045;
   const v=clamp(.96+fold-seam*.09-dirt,.68,1.0);c.push(v,v,v);
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g;
}
const ringGeometry=(points,seg=24)=>new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),seg);
export function makeHumanKit(textures){
 const clothMap=textures.fabric,clothNormal=textures.fabricN,nylonMap=textures.nylonTex,nylonNormal=textures.nylonN;
 for(const t of [clothMap,clothNormal,nylonMap,nylonNormal,textures.skinN,textures.skinDetail]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);}
 const clothProps={map:clothMap,normalMap:clothNormal,normalScale:new THREE.Vector2(.43,.43),vertexColors:true};
 const nylonProps={map:nylonMap,normalMap:nylonNormal,normalScale:new THREE.Vector2(.36,.36)};
 const shirt=MAT('#848b80',.88,clothProps);const pants=MAT('#5a5a54',.93,clothProps);
 const skin=MAT('#ffffff',.77,{vertexColors:true,map:textures.skinDetail,normalMap:textures.skinN,normalScale:new THREE.Vector2(.17,.17)});const glove=MAT('#333735',.90,nylonProps);
 const helmet=MAT('#727872',.72,{map:clothMap,normalMap:clothNormal,normalScale:new THREE.Vector2(.18,.18)}),nylon=MAT('#484b43',.90,nylonProps),pack=MAT('#7a7467',.92,nylonProps);
 const strap=MAT('#383b37',.88,nylonProps),sole=MAT('#242625',.88),boot=MAT('#615a4a',.82,nylonProps),buckle=MAT('#797c72',.55,{metalness:.18});
 const patch=MAT('#b3ad91',.83,nylonProps),patchDark=MAT('#303731',.88,nylonProps),vis=MAT('#273534',.48,{metalness:.15});
 const prop=MAT('#444e4f',.62,{metalness:.23}),propAccent=MAT('#878d85',.56,{metalness:.18});
 const clothGeometry=shadeCloth(geo(anatomy.cloth,true)),headGeometry=createHead(),handGeometries={l:geo(anatomy.hands.l),r:geo(anatomy.hands.r)};
 // Static costume templates share geometry/materials for every actor.
 const accessories=new THREE.Group();
 add(accessories,headGeometry,skin,0,0,0);
 const eyeWhite=MAT('#c6c1b3',.57),iris=MAT('#5f5546',.50),pupil=MAT('#28231d',.47);
 for(const eye of anatomy.eyes){
  const sclera=add(accessories,new THREE.SphereGeometry(.0115,18,12),eyeWhite,eye[0],eye[1],eye[2]+.0015);
  // Flattened anatomical iris surface on the eyeball, not protruding balls.
  const irisMesh=add(accessories,new THREE.SphereGeometry(.0053,18,12),iris,eye[0],eye[1],eye[2]-.0095);irisMesh.scale.z=.18;
  const pupilMesh=add(accessories,new THREE.SphereGeometry(.00245,12,8),pupil,eye[0],eye[1],eye[2]-.0106);pupilMesh.scale.z=.12;

 }
 // Generic protective helmet: adult anatomy face survives beneath visor rim.
 // No replica equipment, brands or real-world weapon model.
 const hg=ringGeometry([[.105,1.665],[.116,1.685],[.118,1.704],[.111,1.742],[.094,1.772],[.060,1.796],[.013,ACTOR_HEIGHT_M]],32);
 hg.scale(.99,1,1.04);add(accessories,hg,helmet,0,0,-.041);
 const rim=ringGeometry([[.109,1.667],[.111,1.682],[.116,1.684],[.114,1.669]],28);rim.scale(.99,1,1.08);add(accessories,rim,strap,0,0,-.041);
 // Realistic fabric-covered helmet: reinforced rim, front fabric badge and side fasteners.
 add(accessories,box(.052,.028,.011,.006),patchDark,0,1.708,-.163);
 add(accessories,box(.031,.013,.012,.004),patch,0,1.711,-.170);
 for(const side of [-1,1]){
  add(accessories,box(.032,.008,.033,.003),buckle,side*.094,1.706,-.026);
  add(accessories,box(.021,.008,.040,.003),nylon,side*.103,1.72,.009);
 }

 for(const side of [-1,1]){
  add(accessories,box(.023,.043,.045,.007),strap,side*.104,1.699,-.03);
  add(accessories,box(.012,.024,.018,.003),buckle,side*.113,1.704,-.049);
  const curve=new THREE.LineCurve3(V(side*.096,1.679,-.041),V(side*.057,1.555,-.093));
  add(accessories,new THREE.TubeGeometry(curve,6,.006,6,false),strap,0,0,0);
 }
 // Raised woven collar visually separates the adult neck from fabric.
 const collar=ringGeometry([[.067,1.465],[.079,1.466],[.081,1.482],[.070,1.494]],32);
 collar.scale(1,1,1.08);add(accessories,collar,strap,0,0,-.030);
 // Tailored vest, hiking rig, sewn pockets, webbing and buckles sit on a
 // continuous anatomical garment rather than disconnected doll segments.
 const carrierShape=new THREE.Shape();carrierShape.moveTo(-.143,.172);carrierShape.lineTo(-.067,.188);carrierShape.quadraticCurveTo(0,.14,.067,.188);carrierShape.lineTo(.143,.172);carrierShape.lineTo(.165,.095);carrierShape.lineTo(.150,-.167);carrierShape.quadraticCurveTo(0,-.188,-.150,-.167);carrierShape.lineTo(-.165,.095);carrierShape.closePath();
 const carrierGeo=new THREE.ExtrudeGeometry(carrierShape,{depth:.10,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.013,bevelThickness:.012,curveSegments:8});carrierGeo.translate(0,0,-.05);
 add(accessories,carrierGeo,nylon,0,1.245,-.111);

 // Woven webbing, zipper track, seam piping and identification strips.
 for(const y of [1.15,1.195,1.24,1.285,1.33])add(accessories,box(.282,.013,.009,.003),strap,0,y,-.182);
 add(accessories,box(.013,.252,.016,.003),buckle,0,1.272,-.183);
 for(const side of [-1,1]){
  add(accessories,box(.108,.020,.009,.003),patchDark,side*.082,1.365,-.171);
  add(accessories,box(.077,.010,.009,.002),patch,side*.082,1.365,-.177);
 }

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
 add(accessories,box(.265,.343,.156,.035),pack,0,1.247,.149);
 // Soft pack layers, reinforced shoulder straps and weathered zipper seams.
 add(accessories,box(.224,.176,.036,.019),nylon,0,1.31,.232);
 add(accessories,box(.192,.012,.009,.003),buckle,0,1.354,.254);
 for(const side of [-1,1]){
   add(accessories,box(.022,.260,.018,.004),strap,side*.112,1.249,.227);
   add(accessories,box(.042,.022,.012,.004),patchDark,side*.091,1.328,.254);
 }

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
 for(let i=0;i<5;i++){
  add(footwear,box(.073,.006,.009,.002),strap,0,.030-i*.008,-.102+i*.009);
  for(const side of [-1,1])add(footwear,box(.008,.006,.009,.002),buckle,side*.038,.03-i*.008,-.102+i*.009);
 }
 for(let j=0;j<6;j++)add(footwear,box(.09,.009,.009,.002),sole,0,-.073,-.16+j*.025);

 // Original fictional game props, with readable silhouettes and contrasting
 // surface materials. Artistic shapes only; no functional mechanisms.
 const propDark=MAT('#20292c',.45,{metalness:.42}),propGlow=MAT('#93b7ab',.32,{metalness:.35});
 const propVariants={};
 function artProp(kind){
  const g=new THREE.Group(),small=kind==='pistol',long=kind==='scout',heavy=kind==='shotgun';
  const body=small?.23:long?.48:heavy?.39:.36,front=small?.24:long?.59:heavy?.48:.43;
  add(g,box(small?.077:.085,.094,body,.018),prop,0,.015,-body*.30);
  add(g,box(small?.064:.073,.047,body*.85,.012),propDark,0,.066,-body*.32);
  add(g,box(.055,.118,.084,.016),propDark,0,-.081,.028,[.28,0,0]);
  add(g,box(.035,.039,.085,.009),propAccent,0,.047,-front*.89);
  // Contrasting trim, chamfered dark nose, and decorative illuminated strip.
  add(g,box(.052,.042,front*.91,.009),propDark,0,.018,-front*.52);
  add(g,box(.053,.052,.084,.013),propDark,0,.018,-front);
  for(const side of [-1,1]){
   add(g,box(.010,.030,body*.48,.004),propAccent,side*.043,.024,-body*.30);
   add(g,box(.011,.010,body*.18,.003),propGlow,side*.049,.026,-body*.42);
  }
  if(!small){
   add(g,box(.070,.087,.12,.017),propDark,0,-.003,.13);
   add(g,box(.060,.14,.095,.014),propAccent,0,-.085,-.095,[.16,0,0]);
   add(g,box(.073,.069,.17,.018),propDark,0,.0,-front*.64);
   for(let i=0;i<4;i++)for(const side of [-1,1])add(g,box(.012,.030,.016,.004),propAccent,side*.039,.002,-front*.48-i*.030);
  }
  if(long){add(g,box(.055,.038,.15,.011),propDark,0,.105,-.10);add(g,box(.068,.052,.052,.014),propAccent,0,.105,-.16);add(g,box(.062,.052,.053,.014),propAccent,0,.105,-.035);}
  else add(g,box(.047,.034,.065,.008),propAccent,0,.092,-body*.24);
  return g;
 }
 for(const kind of ['pistol','auto','shotgun','scout'])propVariants[kind]=artProp(kind);
 function batch(group,disposeSource=false){
  const byMaterial=new Map();
  for(const obj of [...group.children]){
    obj.updateMatrix();let g=obj.geometry.clone().applyMatrix4(obj.matrix);
    if(g.index)g=g.toNonIndexed();
    const list=byMaterial.get(obj.material)||[];list.push(g);byMaterial.set(obj.material,list);
    group.remove(obj);if(disposeSource)obj.geometry.dispose();
  }
  for(const [mat,list] of byMaterial){const g=mergeGeometries(list,false);for(const item of list)item.dispose();if(g){const obj=new THREE.Mesh(g,mat);obj.castShadow=true;obj.receiveShadow=true;group.add(obj);}}
 }
 batch(accessories);batch(footwear);for(const group of Object.values(propVariants))batch(group,true);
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
  const root=new THREE.Group(),ownedMaterials=new Map(),cloneMaterial=m=>{if(!ownedMaterials.has(m))ownedMaterials.set(m,m.clone());return ownedMaterials.get(m);};
  const coloredCopy=(parent,m)=>{const c=copyMesh(parent,m);c.material=cloneMaterial(m.material);return c;};
  const cloth=new THREE.SkinnedMesh(clothGeometry,[cloneMaterial(shirt),cloneMaterial(pants)]),bones=[];
  let previousAppearance='';
  function updateAppearance(value){
   let key=JSON.stringify(value||{});if(key===previousAppearance)return;previousAppearance=key;
   const a=arenaAppearance(value||{}),w=a.wardrobe||{},h=a.helmet||{};
   const tint=(mat,c)=>{if(c)cloneMaterial(mat).color.set(c);};
   tint(shirt,w.jacket);tint(pants,w.pants);tint(nylon,w.vest);tint(pack,w.vest);tint(boot,w.boots);tint(patch,w.accent);
   tint(helmet,h.shell);tint(strap,h.trim);tint(vis,h.visor);
   return a;
  }
  let appearance=updateAppearance(player.appearance);

  cloth.castShadow=true;cloth.receiveShadow=true;cloth.frustumCulled=false;
  for(const b of bonesData){const bn=new THREE.Bone();bn.name=b.name;bn.position.copy(b.a);cloth.add(bn);bones.push(bn);}
  root.add(cloth);cloth.bind(new THREE.Skeleton(bones));
  const upperBody=new THREE.Group();root.add(upperBody);for(const m of accessories.children)coloredCopy(upperBody,m);
  const props={};for(const [kind,source] of Object.entries(propVariants)){const g=new THREE.Group();for(const m of source.children)coloredCopy(g,m);upperBody.add(g);g.visible=false;props[kind]=g;}
  for(const prefix of ['l','r']){
   const foot=bones[boneIndex[prefix+'Foot']],hand=bones[boneIndex[prefix+'Hand']];
   for(const m of footwear.children)coloredCopy(foot,m);
   const mitten=new THREE.Mesh(handGeometries[prefix],glove);mitten.castShadow=true;hand.add(mitten);
   // Cloth webbing on outer thigh and compact boot/knee reinforcement,
   // anchored to the actual bones and following natural movement.
   const thigh=bones[boneIndex[prefix+'Thigh']],shin=bones[boneIndex[prefix+'Shin']],side=prefix==='l'?1:-1;
   add(thigh,box(.074,.125,.105,.012),cloneMaterial(pack),side*.073,-.163,.006);
   add(thigh,box(.080,.021,.103,.004),cloneMaterial(strap),side*.075,-.11,.004);
   add(shin,box(.092,.117,.031,.018),cloneMaterial(nylon),0,-.008,-.056);
   add(shin,box(.093,.013,.036,.003),cloneMaterial(strap),0,-.061,-.054);
   add(shin,box(.093,.013,.036,.003),cloneMaterial(strap),0,.045,-.054);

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
  let previousTravel=null,phase=0;
  const torsoPivot=V(0,.94,0),bodyQ=new THREE.Quaternion(),bodyOffset=V(0,0,0);
  const bodyPoint=v=>v.applyQuaternion(bodyQ).add(bodyOffset);
  function pose(p,t,own){
   const next=updateAppearance(p.appearance);if(next)appearance=next;
   const movement=clamp(p.motionBlend??(Math.hypot(p.vx||0,p.vy||0)>7?1:0),0,1);
   phase=advanceGait(phase,previousTravel,p.travel||0,movement);previousTravel=p.travel||0;
   const yaw=-Math.PI/2-(p.aim||0);root.rotation.y=yaw;root.position.y=0;
   const velocity=V(p.vx||0,0,p.vy||0).applyAxisAngle(V(0,1,0),-yaw);
   if(velocity.lengthSq()<.01)velocity.set(0,0,-1);else velocity.normalize();
   const swing=Math.sin(phase*Math.PI*2),double=Math.cos(phase*Math.PI*4);
   const pace=gaitProfile(movement),hipBob=pace.idle*(-.025-.037*pace.run-(.006+.008*pace.run)*double),armed=!!props[p.weapon];
   // Torso, head and fitted gear move together around the pelvis; hands use
   // the same body transform so they stay on the held fictional game prop.
   bodyQ.setFromEuler(new THREE.Euler(movement*.045*velocity.z,movement*.055*swing*(armed?.35:1),movement*.021*swing,'YXZ'));
   bodyOffset.copy(torsoPivot).sub(torsoPivot.clone().applyQuaternion(bodyQ));bodyOffset.y+=hipBob;
   upperBody.position.copy(bodyOffset);upperBody.quaternion.copy(bodyQ);
   const torso=bones[boneIndex.torso];torso.position.copy(bodyOffset);torso.quaternion.copy(bodyQ);
   for(const [prefix,side] of [['l',1],['r',-1]]){
    const i=boneIndex[prefix+'Thigh'],j=boneIndex[prefix+'Shin'],k=boneIndex[prefix+'Foot'];
    const hip=bodyPoint(bonesData[i].a.clone());
    const foot=gaitFoot(phase,side,movement);
    const target=V(side*.145+velocity.x*foot.reach,.075+foot.lift,velocity.z*foot.reach+(1-movement)*side*.018);
    const [knee,ankle]=twoBone(hip,target,restLengths[i],restLengths[j],V(side*.11,0,-1));
    boneSeg(bones,prefix+'Thigh',hip,knee);boneSeg(bones,prefix+'Shin',knee,ankle);
    bones[k].position.copy(ankle);bones[k].quaternion.setFromAxisAngle(V(1,0,0),foot.pitch);
    const u=boneIndex[prefix+'UpperArm'],f=boneIndex[prefix+'Forearm'],h=boneIndex[prefix+'Hand'];
    const shoulder=bodyPoint(bonesData[u].a.clone());
    let wrist;
    if(armed){
      // One hand wraps the rear grip silhouette, the other supports the
      // front or meets it on the smaller prop, with elbows naturally bent.
      wrist=side<0?V(-.052,1.207,-.264):p.weapon==='pistol'?V(.043,1.195,-.325):V(.055,1.238,p.weapon==='scout'?-.49:-.436);
    }else{
      const opposite=-foot.reach*(.40+.22*pace.run);
      wrist=V(side*(.205+movement*.022),.95+pace.idle*(.040+.045*pace.run+.025*Math.abs(swing)),opposite*velocity.z-.018);
    }
    wrist=bodyPoint(wrist);
    const [elbow,wristFinal]=twoBone(shoulder,wrist,restLengths[u],restLengths[f],V(side*.78,-.45,.48));
    boneSeg(bones,prefix+'UpperArm',shoulder,elbow);boneSeg(bones,prefix+'Forearm',elbow,wristFinal);
    bones[h].position.copy(wristFinal);bones[h].quaternion.setFromUnitVectors(restDirs[h],wristFinal.clone().sub(elbow).normalize());
   }
   for(const [kind,g] of Object.entries(props))g.visible=armed&&kind===p.weapon;
   if(armed){const g=props[p.weapon];g.position.set(-.025,1.263,-.29);const w=appearance?.[p.weapon];if(w?.body)cloneMaterial(prop).color.set(w.body);if(w?.accent)cloneMaterial(propAccent).color.set(w.accent);}
   marker.visible=own&&!p.preview;label.visible=!p.preview;marker.material.color.set('#8ef3c9');if(!p.preview)updateLabel(p,own);
  }
  function dispose(){labelTex.dispose();label.material.dispose();marker.geometry.dispose();marker.material.dispose();cloth.skeleton.dispose();for(const m of ownedMaterials.values())m.dispose();root.removeFromParent();}
  return {root,pose,dispose};
 }
 return {make,dimensions:{height:ACTOR_HEIGHT_M,shoulders:ACTOR_SHOULDER_M},dispose(){for(const m of [shirt,pants,skin,glove,helmet,nylon,pack,strap,sole,boot,buckle,prop,propAccent,propDark,propGlow,patch,patchDark,vis,eyeWhite,iris,pupil])m.dispose();clothGeometry.dispose();headGeometry.dispose();handGeometries.l.dispose();handGeometries.r.dispose();for(const g of [accessories,footwear,...Object.values(propVariants)])for(const m of g.children)if(m.geometry&&m.geometry!==headGeometry)m.geometry.dispose();}};
}

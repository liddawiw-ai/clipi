import * as T from 'three';
import {GEMS,COURSE,OUTFITS,PLOTS,blockTarget,addBlock,removeBlock,collect,loadProgress,progressStats,updatePlayer,clamp} from './rules.mjs';
const palette={sky:0x89d8f1,grass:0x66b876,stone:0xdfd2b8,path:0xe8c18b,teal:0x168d96,navy:0x263853,gold:0xfac35f};
export function createWorld(host,{initial,save,change,notice,sound}){
 const scene=new T.Scene();scene.background=new T.Color(palette.sky);scene.fog=new T.Fog(palette.sky,86,170);
 const camera=new T.PerspectiveCamera(64,1,.1,220);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 host.appendChild(renderer.domElement);
 const hemi=new T.HemisphereLight(0xcceeff,0x8c6946,2.35);scene.add(hemi);
 const sun=new T.DirectionalLight(0xffe0a7,2.5); sun.position.set(-24,52,35);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-40;sun.shadow.camera.right=40;sun.shadow.camera.top=40;sun.shadow.camera.bottom=-40;sun.shadow.normalBias=.05;scene.add(sun);
 const mats=new Map(),boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,10,8);
 const material=c=>{if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.87}));return mats.get(c)};
 function box(w,h,d,x,y,z,col,parent=scene,shadow=true){const m=new T.Mesh(boxGeo,material(col));m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m}
 function ball(r,x,y,z,col,parent=scene){const m=new T.Mesh(sphereGeo,material(col));m.scale.setScalar(r);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
 function cone(r,h,x,y,z,col,parent=scene,sides=6){const m=new T.Mesh(new T.ConeGeometry(r,h,sides),material(col));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
 const solids=[];
 const obstacle=(x,z,w,d,h,col)=>{box(w,h,d,x,h/2,z,col);solids.push({x,z,w,d,h,walkable:false})};
 const ground=box(106,2,106,0,-1,0,palette.grass,scene,false);box(240,.2,240,0,-2.25,0,0x3facc8,scene,false);
 box(24,.12,24,0,.06,0,palette.stone,scene,false);
 for(let i=-5;i<=5;i++){box(.045,.01,24,i*2,.135,0,0xb9a78c,scene,false);box(24,.01,.045,0,.135,i*2,0xb9a78c,scene,false)}
 box(6,.08,44,0,.04,25,palette.path,scene,false);box(42,.08,5,-27,.04,-6,palette.path,scene,false);box(42,.08,5,27,.04,-6,palette.path,scene,false);
 // Plaza: central fountain, boutiques, cafe, signs, lamps and benches.
 const fountain=new T.Mesh(new T.CylinderGeometry(3.25,3.45,.65,12),material(0xeeecdf));fountain.position.set(0,.32,-2);scene.add(fountain);fountain.castShadow=true;
 const pool=new T.Mesh(new T.CylinderGeometry(2.7,2.7,.1,16),material(0x43c6ee));pool.position.set(0,.69,-2);scene.add(pool);solids.push({x:0,z:-2,w:5.5,d:5.5,h:.8,walkable:false});
 const column=new T.Mesh(new T.CylinderGeometry(.42,.7,2.6,8),material(0xe0bb77));column.position.set(0,1.3,-2);scene.add(column);ball(.7,0,2.8,-2,0x57d6f2);
 function sign(text,x,y,z,col='#10324c'){const cv=document.createElement('canvas');cv.width=512;cv.height=128;const c=cv.getContext('2d');c.fillStyle=col;c.fillRect(0,0,512,128);c.strokeStyle='#eac77d';c.lineWidth=9;c.strokeRect(8,8,496,112);c.font='bold 52px system-ui';c.fillStyle='#fff3d6';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,65);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(5.6,1.4),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}));mesh.position.set(x,y,z);scene.add(mesh);return mesh}
 function building(x,z,w,d,h,col,label){obstacle(x,z,w,d,h,col);box(w+.7,.28,d+.7,x,h+.14,z,0x223c53);box(w*.36,2,.14,x,1,z+d/2+.09,0x263b54);for(let k=-1;k<=1;k++){box(.64,1,.12,x+k*1.38,h*.67,z+d/2+.08,0xa9e7f3);box(.08,1,.15,x+k*1.38,h*.67,z+d/2+.12,0xf5dfad)}sign(label,x,h-0.8,z+d/2+.14)}
 building(-14,4,7,6,5.4,0x177f8c,'OUTFITS');building(14,4,7,6,4.7,0xe99552,'CAFE');building(-13,-12,7,6,5.7,0xb380ca,'STUDIO');building(13,-12,7,6,5.7,0x5d98bd,'ARCADE');
 // The plaza's skyline provides depth and visible destinations in portrait mode.
 building(-7,-21,5.5,5.5,8.4,0x36a4b2,'HUB');
 building(7,-22,6,6,10,0xdc845c,'WORKSHOP');
 building(-3.5,-34,6,7,12.8,0x7c76bc,'SKY CLUB');
 building(5,-35,6.5,6,9.5,0x5799ba,'GALLERY');
 for(const [cx,cz,col] of [[-5,-9,0xf3ab57],[5,-9,0x42bfb0]]){
   box(2.8,.2,2.5,cx,.1,cz,0xc99f70);
   for(const x of [-1.15,1.15])for(const z of [-.9,.9])box(.13,2.5,.13,cx+x,1.3,cz+z,0x6d4830);
   box(3,.4,2.5,cx,2.65,cz,col);for(let i=-2;i<=2;i+=2)box(.35,.12,2.55,cx+i*.52,2.9,cz,0xffedd5);
   box(2,.65,.65,cx,.8,cz+.5,0xb17744);for(let i=-1;i<=1;i++)ball(.24,cx+i*.5,1.25,cz+.5,i===0?0x59bf95:0xf5cf58);
 }
 function lamp(x,z){box(.22,3,.22,x,1.5,z,0x273a4d);box(.55,.45,.55,x,3.15,z,0xffeb9f);box(.7,.12,.7,x,3.44,z,0x273a4d)}
 for(const x of [-10,10])for(const z of [-8,5,12])lamp(x,z);
 function tree(x,z,s=1){box(.55*s,2.5*s,.55*s,x,1.25*s,z,0x92673c);cone(2*s,3.9*s,x,3.3*s,z,0x267c4e);cone(1.5*s,3*s,x,4.6*s,z,0x4ab86f);solids.push({x,z,w:.65*s,d:.65*s,h:3*s,walkable:false})}
 let rnd=147;const rand=()=>{rnd=(rnd*1664525+1013904223)>>>0;return rnd/4294967296};
 for(let i=0;i<32;i++){const x=-19-rand()*29,z=-30+rand()*36;if(GEMS.some(g=>Math.hypot(g[1]-x,g[3]-z)<2.5))continue;tree(x,z,.75+rand()*.8)}
 for(let i=0;i<18;i++){const x=-47+rand()*94,z=16+rand()*32;if(Math.abs(x)<14&&z>22)continue;tree(x,z,.8+rand()*.6)}
 for(const x of [-9,9])for(const z of [-14,15])tree(x,z,.65);
 for(let i=0;i<10;i++){
   const x=-64+i*15,z=-70-rand()*18,y=27+rand()*13;
   for(let k=0;k<3;k++){const cloud=ball(2.8+rand()*1.5,x+k*3.5,y+rand(),z,0xf3fcff);cloud.scale.y*=.58;cloud.castShadow=false;}
 }
 function arch(x,z,col,label){box(.8,4,.8,x-3,2,z,col);box(.8,4,.8,x+3,2,z,col);box(6.8,.65,.9,x,4,z,col);sign(label,x,4.8,z+.2)}
 arch(0,-17,0x207c92,'CLIPI WORLD');arch(-22,-6,0x387954,'CRYSTAL FOREST');arch(23,-6,0xc48453,'SKY TRAIL');arch(0,26,0x327e97,'BUILD ISLAND');
 // Parkour course, elevated stepping stones and finish crown.
 for(let i=0;i<COURSE.length;i++){const b=COURSE[i],base=Math.max(0,b.h-.55);box(b.w,.55,b.d,b.x,b.h-.275,b.z,i%2?0xf2bd64:0x4aa6cd);box(.45,base,.45,b.x,base/2,b.z,0xa6a59a);solids.push({...b,base,walkable:true});box(b.w+.08,.08,.15,b.x,b.h+.03,b.z-b.d/2,0xfff1b9)}
 sign('FINISH',42,10.5,-34);const trophy=cone(.75,1.5,42,9.4,-34,0xffd249);
 // Separate construction zone.
 box(26,.09,20,0,.045,36,0x9bb8ad,scene,false);
 for(let x=-13;x<=13;x+=2)box(.045,.015,20,x,.105,36,0xc9ddd2,scene,false);
 for(let z=26;z<=46;z+=2)box(26,.015,.045,0,.105,z,0xc9ddd2,scene,false);
 for(const x of [-13,13])for(const z of [26,46])box(.26,1,.26,x,.5,z,0x0b7b90);
 const buildGroup=new T.Group();scene.add(buildGroup);
 const ghost=new T.Mesh(boxGeo,new T.MeshBasicMaterial({color:0x9dffff,transparent:true,opacity:.5,wireframe:true}));ghost.scale.set(1.9,1.9,1.9);ghost.visible=false;scene.add(ghost);
 let progress=loadProgress(initial),blockSolids=[];
 function rebuild(){buildGroup.clear();blockSolids=[];for(const b of progress.blocks){box(1.92,1.92,1.92,b.x,b.y*2+1,b.z,b.color,buildGroup);blockSolids.push({x:b.x,z:b.z,w:1.92,d:1.92,base:b.y*2,h:b.y*2+1.92,walkable:true});}}
 rebuild();
 // Original block-shaped character and distinct non-player guides.
 function avatar(col){const group=new T.Group(),body=new T.Group();group.add(body);const shirt=box(.78,.88,.5,0,1.05,0,col,body);const head=box(.64,.65,.58,0,1.88,0,0xe8b18b,body);box(.72,.23,.64,0,2.16,0,0x31374f,body);box(.88,.11,.76,0,2.04,.09,col,body);
 for(const x of [-.15,.15])box(.08,.085,.018,x,1.92,.30,0x213144,body,false);
 box(.2,.04,.02,0,1.79,.30,0x884e42,body,false);
 const arms=[],legs=[];for(const side of [-1,1]){const a=new T.Group();a.position.set(side*.55,1.29,0);body.add(a);box(.27,.65,.29,0,-.28,0,col,a);box(.28,.22,.3,0,-.66,0,0xe8b18b,a);arms.push(a);const l=new T.Group();l.position.set(side*.22,.67,0);body.add(l);box(.35,.62,.36,0,-.31,0,0x273b55,l);box(.39,.18,.53,0,-.58,.08,0xf5e4bb,l);legs.push(l)}return {group,body,shirt,arms,legs}}
 const playerAvatar=avatar(progress.outfit);scene.add(playerAvatar.group);
 const npcs=[[-7,6,0xf4a137],[21,-3,0xbd72f5],[-20,-2,0x28cc94],[0,24,0xd95669]].map(([x,z,col])=>{const a=avatar(col);a.group.position.set(x,0,z);a.group.rotation.y=Math.atan2(-x,-z);scene.add(a.group);return a});
 const crystals=new Map();for(const g of GEMS){const mesh=new T.Mesh(new T.OctahedronGeometry(.43),new T.MeshStandardMaterial({color:0x48e1fd,emissive:0x16a7ed,emissiveIntensity:.75,metalness:.24,roughness:.3}));mesh.position.set(g[1],g[2]+1,g[3]);mesh.visible=!progress.gems.includes(g[0]);scene.add(mesh);crystals.set(g[0],mesh)}
 const p={x:0,y:0,z:9,vy:0,grounded:true,heading:Math.PI};
 let yaw=0,pitch=.23,zoom=11.5,keys={},stick={x:0,y:0},jump=false,run=false,buildingMode=false,paused=false,raf=0,prev=0,elapsed=0,reportAt=0,courseTimer=null,lastSave=0;
 let pointer=null;
 function commit(next){if(next===progress)return;progress=next;save(progress);change(progress,progressStats(progress));}
 function emit(msg){notice(msg);sound?.(msg)}
 function use(action,color){if(action==='place'||action==='remove'){if(!buildingMode)return;const t=blockTarget(p,progress.blocks);if(!t){emit('plot');return;}const next=action==='place'?addBlock(progress,t,color||progress.outfit):removeBlock(progress,t);if(next!==progress){commit(next);rebuild();emit(action);}}else if(action==='outfit'&&OUTFITS.includes(color)){commit({...progress,outfit:color});playerAvatar.shirt.material=material(color);for(const a of playerAvatar.arms)a.children[0].material=material(color);playerAvatar.body.children[3].material=material(color);emit('outfit')}else if(action==='reset'){p.x=0;p.y=0;p.z=9;p.vy=0;courseTimer=null;}else if(action==='build'){buildingMode=!buildingMode;emit(buildingMode?'building':'explore')}}
 const resetInput=()=>{keys={};stick={x:0,y:0};jump=false;run=false;pointer=null;};
 const keydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','w','a','s','d','Shift'].includes(e.key)){e.preventDefault();keys[e.key.toLowerCase()]=true}};
 const keyup=e=>{keys[e.key.toLowerCase()]=false};window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',resetInput);
 renderer.domElement.addEventListener('pointerdown',e=>{pointer={id:e.pointerId,x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId)});
 renderer.domElement.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;yaw-=(e.clientX-pointer.x)*.008;pitch=clamp(pitch+(e.clientY-pointer.y)*.006,.15,.85);pointer.x=e.clientX;pointer.y=e.clientY});
 const endPointer=()=>pointer=null;renderer.domElement.addEventListener('pointerup',endPointer);renderer.domElement.addEventListener('pointercancel',endPointer);
 renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom+e.deltaY*.01,5.8,13)}, {passive:false});
 const resize=()=>{const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};const observer=new ResizeObserver(resize);observer.observe(host);resize();
 function tick(t){raf=requestAnimationFrame(tick);const dt=Math.min(.035,(t-prev||16)/1000);prev=t;if(paused)return;elapsed+=dt;
  const ix=clamp(stick.x+(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),-1,1),iz=clamp(stick.y+(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0),-1,1);const mag=Math.max(1,Math.hypot(ix,iz));
  const x=(Math.cos(yaw)*ix+Math.sin(yaw)*iz)/mag,z=(-Math.sin(yaw)*ix+Math.cos(yaw)*iz)/mag;
  if(Math.hypot(x,z)>.04)p.heading=Math.atan2(x,z);
  updatePlayer(p,{x,z,run:run||keys.shift,jump:jump||keys[' ']},dt,[...solids,...blockSolids]);jump=false;
  const a=playerAvatar;a.group.position.set(p.x,p.y,p.z);a.group.rotation.y=p.heading;const gait=Math.hypot(x,z)>.04?Math.sin(elapsed*(run?14:9))*.55:0;a.arms[0].rotation.x=gait;a.arms[1].rotation.x=-gait;a.legs[0].rotation.x=-gait;a.legs[1].rotation.x=gait;a.body.position.y=Math.abs(gait)*.04;
  for(const [id,c] of crystals){if(!c.visible)continue;c.rotation.y=elapsed*1.7;c.position.y=(GEMS.find(g=>g[0]===id)[2]||0)+1+Math.sin(elapsed*2+id.length)*.16;}
  const next=collect(progress,p);if(next!==progress){crystals.get(next.gems.at(-1)).visible=false;commit(next);emit('gem')}
  for(let i=0;i<npcs.length;i++){npcs[i].body.rotation.z=Math.sin(elapsed*.8+i)*.025;}
  trophy.rotation.y=elapsed;
  if(courseTimer===null&&Math.abs(p.x-30)<3&&Math.abs(p.z+10)<3)courseTimer=elapsed;
  if(courseTimer!==null&&Math.abs(p.x-42)<2.7&&Math.abs(p.z+34)<2.2&&p.y>7.9){const sec=Math.round((elapsed-courseTimer)*100)/100;commit({...progress,course:true,best:progress.best===null?sec:Math.min(sec,progress.best)});courseTimer=null;emit('course')}
  if(courseTimer!==null&&Math.hypot(p.x-32,p.z+20)>26)courseTimer=null;
  const target=buildingMode?blockTarget(p,progress.blocks):null;ghost.visible=!!target;if(target)ghost.position.set(target.x,target.y*2+1,target.z);
  const height=2.4+zoom*Math.sin(pitch),distance=zoom*Math.cos(pitch);camera.position.lerp(new T.Vector3(p.x+Math.sin(yaw)*distance,p.y+height,p.z+Math.cos(yaw)*distance),.18);camera.lookAt(p.x-Math.sin(yaw)*2.6,p.y+1.8,p.z-Math.cos(yaw)*2.6);renderer.render(scene,camera);
  if(elapsed-reportAt>.2){reportAt=elapsed;change(progress,progressStats(progress),{x:p.x,z:p.z,building:buildingMode,target,elapsed:courseTimer===null?null:elapsed-courseTimer});}
 }
 playerAvatar.group.position.set(p.x,p.y,p.z);camera.position.set(p.x,p.y+4.9,p.z+11.5);camera.lookAt(p.x-Math.sin(yaw)*2.6,p.y+1.8,p.z-Math.cos(yaw)*2.6);renderer.render(scene,camera);change(progress,progressStats(progress),{x:p.x,z:p.z,building:false,target:null,elapsed:null});raf=requestAnimationFrame(tick);
 return {input:(x,y)=>{stick={x,y}},jump:()=>{jump=true},run:v=>{run=v},use,zoom:n=>{zoom=clamp(zoom+n,5.8,13)},pause:v=>{paused=v;resetInput()},dispose:()=>{cancelAnimationFrame(raf);observer.disconnect();window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',resetInput);scene.traverse(m=>{m.geometry?.dispose();if(m.material){m.material.map?.dispose();m.material.dispose()}});renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}};
}

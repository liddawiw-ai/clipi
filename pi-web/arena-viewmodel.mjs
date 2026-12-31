// Visual-only first-person props in their own render layer. No combat logic.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import a from './assets/arena/real3d/arena-fp-auto.glb';
import p from './assets/arena/real3d/arena-fp-pistol.glb';
import s from './assets/arena/real3d/arena-fp-scout.glb';
import h from './assets/arena/real3d/arena-fp-shotgun.glb';
const urls={auto:a,pistol:p,scout:s,shotgun:h},cache=new Map(),loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const get=key=>{if(!cache.has(key))cache.set(key,loader.loadAsync(urls[key]).catch(()=>null));return cache.get(key)};
export function makeArenaViewModel(){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(53,1,.04,12),holder=new THREE.Group();scene.add(holder);
 scene.add(new THREE.HemisphereLight(0xeaf5ff,0x80816f,2));const light=new THREE.DirectionalLight(0xffead2,2.8);light.position.set(-1,3,1);scene.add(light);
 let current=null,want=null,dead=false,mixer=null,baseY=0;
 function setWeapon(key){
  if(key===want)return;want=key;holder.clear();current=null;if(!urls[key])return;
  get(key).then(g=>{
   if(!g||dead||want!==key)return;
   const rig=cloneSkeleton(g.scene);rig.updateMatrixWorld(true);
   const bbox=new THREE.Box3().setFromObject(rig),size=bbox.getSize(new THREE.Vector3()),center=bbox.getCenter(new THREE.Vector3());const scale=.82/Math.max(size.x,size.y,size.z);
   rig.scale.setScalar(scale);rig.position.set(-center.x*scale,-center.y*scale,-center.z*scale);holder.add(rig);
   holder.position.set(.20,-.28,-.72);baseY=holder.position.y;
   rig.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false}});
   if(g.animations?.length){mixer=new THREE.AnimationMixer(rig);mixer.clipAction(g.animations[0]).play();mixer.update(0);}
   current=key;
  })
 }
 return {render(renderer,width,height,subject,now){setWeapon(subject?.weapon);if(!current)return false;camera.aspect=width/height;camera.updateProjectionMatrix();holder.position.y=baseY+Math.sin(now*.007)*.009*(subject?.motionBlend||0);renderer.clearDepth();const auto=renderer.autoClear;renderer.autoClear=false;renderer.render(scene,camera);renderer.autoClear=auto;return true},dispose(){dead=true;mixer?.stopAllAction();holder.clear();current=null;want=null}};
}

import * as THREE from 'three';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {ACTOR_HEIGHT_M} from './arena-world.mjs';
import {arenaAppearance} from './arena-catalog.mjs';
// Visual animation retarget adapter, derived from IRONLINE MIT © 2026 Kwuang Tang. See asset credits.
const boneKey=n=>n.replace(/^mixamorig:?/,'').replace(/_\d+$/,'');
function retargetClips(clips, srcScene, dstScene) {
  srcScene.updateMatrixWorld(true); dstScene.updateMatrixWorld(true);
  const S = new Map(), D = new Map();
  srcScene.traverse((o) => { if (o.isBone && !S.has(boneKey(o.name))) S.set(boneKey(o.name), o); });
  dstScene.traverse((o) => { if (o.isBone && !D.has(boneKey(o.name))) D.set(boneKey(o.name), o); });
  const sh = S.get('Hips'), dh = D.get('Hips');
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const legS = wp(sh).y - wp(S.get('LeftFoot')).y, legD = wp(dh).y - wp(D.get('LeftFoot')).y;
  const k = legD / legS;
  const PsQ = sh.parent.getWorldQuaternion(new THREE.Quaternion()), PdQ = dh.parent.getWorldQuaternion(new THREE.Quaternion());
  const convQ = PdQ.clone().invert().multiply(PsQ);
  const Ps = sh.parent.matrixWorld.clone(), PdInv = dh.parent.matrixWorld.clone().invert();
  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  return clips.map((clip) => {
    const tracks = [];
    for (const t of clip.tracks) {
      const dot = t.name.lastIndexOf('.');
      const node = t.name.slice(0, dot), prop = t.name.slice(dot + 1);
      const key = boneKey(node), d = D.get(key);
      if (!d) continue;
      if (prop === 'quaternion') {
        const vals = t.values.slice();
        if (key === 'Hips') for (let i = 0; i < vals.length; i += 4) { q.fromArray(vals, i).premultiply(convQ).toArray(vals, i); }
        tracks.push(new THREE.QuaternionKeyframeTrack(d.name + '.quaternion', t.times.slice(), vals));
      } else if (prop === 'position' && key === 'Hips') {
        const vals = t.values.slice();
        for (let i = 0; i < vals.length; i += 3) { v.fromArray(vals, i).applyMatrix4(Ps).multiplyScalar(k).applyMatrix4(PdInv).toArray(vals, i); }
        tracks.push(new THREE.VectorKeyframeTrack(d.name + '.position', t.times.slice(), vals));
      }
    }
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  });
}

/** Presentation only. Authoritative server snapshots own movement, health, weapon selection, hits and outcomes. */
export function makeRiggedHumanKit(base,asset,tactical){
 if(!asset?.scene||!asset.animations?.length)return base;
 const body=tactical?.scene||asset.scene;let clips=asset.animations;try{if(tactical?.scene)clips=retargetClips(clips,asset.scene,body)}catch{tactical=null}
 const selected=tactical?.scene||asset.scene;const bbox=new THREE.Box3().setFromObject(selected),height=bbox.max.y-bbox.min.y;
 if(!Number.isFinite(height)||height<=0)return base;
 const scale=ACTOR_HEIGHT_M/height;
 return {dimensions:base.dimensions,make(player){
  const old=base.make(player);old.setRigged?.(true);
  const rig=cloneSkeleton(selected);rig.scale.setScalar(scale);rig.position.y=-bbox.min.y*scale;rig.rotation.y=Math.PI;old.root.add(rig);
  const materials=new Set();
  rig.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;const colorize=m=>{const c=m.clone();c.userData.baseColor=c.color.clone();materials.add(c);return c};o.material=Array.isArray(o.material)?o.material.map(colorize):colorize(o.material)});
  let appearanceKey='';function recolor(p){const key=JSON.stringify(p.appearance||{});if(key===appearanceKey)return;appearanceKey=key;const a=arenaAppearance(p.appearance||{});for(const m of materials){if(/Clothes|Fabric/i.test(m.name))m.color.copy(m.userData.baseColor).multiply(new THREE.Color(a.wardrobe?.jacket||'#788378'));else if(/Armor/i.test(m.name))m.color.copy(m.userData.baseColor).multiply(new THREE.Color(a.wardrobe?.vest||'#6c7474'));else if(/Iron|Elements/i.test(m.name))m.color.copy(m.userData.baseColor).multiply(new THREE.Color(a.helmet?.shell||'#788080'));}}
  const mixer=new THREE.AnimationMixer(rig),actions=new Map(clips.map(c=>[c.name,mixer.clipAction(c)]));
  let active=actions.get('aim_idle'),lastTime=null;active?.play();
  const pose=(p,t,own)=>{old.pose(p,t,own);recolor(p);const moving=(p.motionBlend??(Math.hypot(p.vx||0,p.vy||0)>7?1:0))>.15;const next=actions.get(moving?'aim_walk':'aim_idle')||active;if(next&&next!==active){active?.fadeOut(.12);next.reset().fadeIn(.12).play();active=next;}const dt=lastTime===null?0:Math.max(0,Math.min(.12,(t-lastTime)/1000));lastTime=t;mixer.update(dt)};
  return{root:old.root,pose,dispose(){mixer.stopAllAction();mixer.uncacheRoot(rig);rig.removeFromParent();for(const m of materials)m.dispose();old.dispose()}};
 },dispose(){base.dispose()}};
}

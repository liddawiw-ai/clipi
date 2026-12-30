// Fictional arcade game state only. Star capsules are collectible screen icons,
// never a paid SKU, wallet balance, external score, or real-world model.
import {byPlaneId} from './guardian-elite-catalog.mjs';
export const starPulseCapacity=3;
const families=Object.freeze(['hub-nova-','hub-prism-','hub-zenith-']);
export function supportsStarPulses(id){
  return typeof id==='string'&&!!byPlaneId(id)&&families.some(prefix=>id.startsWith(prefix));
}
export function collectStarCapsule(state){
  if(!supportsStarPulses(state.aircraft))return false;
  const current=Math.max(0,Math.min(starPulseCapacity,Math.floor(state.starCharges)||0));
  state.starCharges=Math.min(starPulseCapacity,current+1);
  return state.starCharges>current;
}
export function launchStarPulse(state){
  if(!supportsStarPulses(state.aircraft)||state.hearts<=0||state.bossDefeated||!Number.isInteger(state.starCharges)||state.starCharges<1||state.starCharges>starPulseCapacity)return false;
  state.starCharges-=1;
  // Abstract light sprite in the existing pixel-space arcade engine. Its
  // damage is ordinary game HP, unrelated to physical energy or weapons.
  state.shots.push({x:state.player.x,y:state.player.y-35,vx:0,vy:-620,damage:4,kind:'star-mini-pulse',width:10,length:34,hitRadius:3});
  return true;
}

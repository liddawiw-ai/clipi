import {wealthGateId} from '../wealth-gate-media.mjs';
import {faresId} from '../fares-media.mjs';
import {astronautId} from '../astronaut-media.mjs';
// Use the actual verified owner gift identifier. Never match an entrance or
// another person's look-alike name, and don't alter other small gifts.
export function isWealthGateGift(gift,inRoomGift){
  return Boolean(inRoomGift&&gift?.[3]===wealthGateId);
}
export function framedGiftId(gift,inRoomGift){
  if(!inRoomGift)return null;
  if(gift?.[3]===wealthGateId)return 'wealth-gate';
  if(gift?.[3]===faresId)return 'fares';
  if(gift?.[3]===astronautId)return 'astronaut';
  return null;
}
export function wealthGateFrame(roomHeight,footerTop,headerBottom=0){
  const available=Math.max(0,Math.min(roomHeight,Number.isFinite(footerTop)?footerTop:roomHeight));
  const top=Math.min(available,Math.max(available*.10,headerBottom+5));
  return {top,height:Math.max(0,Math.min(available*.80,available-top-8))};
}

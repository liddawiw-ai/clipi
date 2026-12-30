import {hubPlanes} from './guardian-elite-catalog.mjs';
// Pi-only fictional arcade aircraft. Prices are fixed by this server-shared
// catalog (integer millionths of Pi); arcade abilities are local game state.
// Approved price ladder: keep existing prices; append new aircraft at the
// next whole Pi (4, 5, …) instead of increasing earlier models' prices.
export const defaultAircraft='guardian-aurora';
export const guardianAircraft=Object.freeze([
  {id:defaultAircraft,art:'hero',label:'أورورا',color:'#43ffd0',core:'#ecfff4',price:0},
  {id:'guardian-crimson',art:'crimson',label:'الصقر القرمزي',color:'#ff7fd7',core:'#fff0fc',price:1_000_000},
  {id:'guardian-phantom',art:'phantom',label:'الشبح الأزرق',color:'#74b8ff',core:'#f0f8ff',price:2_000_000},
  {id:'guardian-gold',art:'gold',label:'الجناح الذهبي',color:'#f9dd68',core:'#fffbe4',price:3_000_000}
].map(Object.freeze));
export const paidAircraft=Object.freeze(guardianAircraft.filter(item=>item.price>0));
// Preserve the four original aircraft, prices and separate classic display.
// Elite commerce uses the same server-owned SKU namespace and verified receipts.
export const eliteAircraft=Object.freeze(hubPlanes.map(p=>Object.freeze({
  id:p.id,art:'elite',label:p.ar,labelEn:p.en,color:p.hull.accent,core:p.hull.core,price:p.price,level:p.level
})));
export const commerceAircraft=Object.freeze([...guardianAircraft,...eliteAircraft]);
export const commercePaidAircraft=Object.freeze([...paidAircraft,...eliteAircraft]);
const byId=new Map(commerceAircraft.map(item=>[item.id,item]));
const eliteIds=new Set(eliteAircraft.map(item=>item.id));
export const isEliteAircraft=id=>eliteIds.has(id);
export const aircraftById=id=>byId.get(id);
export const guardianAircraftById=id=>aircraftById(id)??guardianAircraft[0];
export const isPaidAircraft=id=>(aircraftById(id)?.price??0)>0;
export function activeAircraft(selected,owned){
  return selected===defaultAircraft||isPaidAircraft(selected)&&owned.includes(selected)?selected:defaultAircraft;
}

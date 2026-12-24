// Pi-only fictional game cosmetics. The price is fixed by this server-shared
// catalog (integer millionths of Pi). Flight stats and score are identical.
export const defaultAircraft='guardian-aurora';
export const guardianAircraft=Object.freeze([
  {id:defaultAircraft,art:'hero',label:'أورورا',color:'#43ffd0',core:'#ecfff4',price:0},
  {id:'guardian-crimson',art:'crimson',label:'الصقر القرمزي',color:'#ff7fd7',core:'#fff0fc',price:5_000_000},
  {id:'guardian-phantom',art:'phantom',label:'الشبح الأزرق',color:'#74b8ff',core:'#f0f8ff',price:10_000_000},
  {id:'guardian-gold',art:'gold',label:'الجناح الذهبي',color:'#f9dd68',core:'#fffbe4',price:15_000_000}
].map(Object.freeze));
export const paidAircraft=Object.freeze(guardianAircraft.filter(item=>item.price>0));
export const aircraftById=id=>guardianAircraft.find(item=>item.id===id);
export const guardianAircraftById=id=>aircraftById(id)??guardianAircraft[0];
export const isPaidAircraft=id=>paidAircraft.some(item=>item.id===id);
export function activeAircraft(selected,owned){
  return selected===defaultAircraft||isPaidAircraft(selected)&&owned.includes(selected)?selected:defaultAircraft;
}

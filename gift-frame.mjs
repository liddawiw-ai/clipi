export const wealthGateGiftId='38a1d77d-86f6-4b42-a15d-7ce701714ae8';
export const wealthGateFrameInset='12.5%';
// Match the owner-created gift, never an entrance or a different gift sharing
// similar imagery. Arabic display titles are the catalog keys on Android.
export function isWealthGateGift(gift){
  if(!Array.isArray(gift)||!gift[7]?.path)return false;
  if(gift[3]===wealthGateGiftId||gift[7].id===wealthGateGiftId||gift[7].path.split('?')[0]==='/custom-gift-media/'+wealthGateGiftId)return true;
  const titles=[gift[7].nameAr,gift[7].nameEn,gift[1]].map(title=>String(title||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase());
  return titles.some(title=>title==='بوابة الثراء'||title==='wealth gate'||title==='gate of wealth');
}

// The verified owner custom gift is named "دخول الفارس". Use its immutable
// catalog ID (not that title, which may also be used by an entrance).
export const faresGiftId='be136169-c7fb-4fcd-9790-19ebddaef384';
export function isFaresGift(gift){
  if(!Array.isArray(gift)||typeof gift[7]?.path!=='string')return false;
  return gift[3]===faresGiftId||gift[7].id===faresGiftId||
    gift[7].path.split('?')[0]==='/custom-gift-media/'+faresGiftId;
}
// Exact astronaut custom gift; don't match any entrance title or object.
export const astronautGiftId='b397a600-4be3-4915-a588-f5df2fd21b27';
export function isAstronautGift(gift){
  if(!Array.isArray(gift)||typeof gift[7]?.path!=='string')return false;
  return gift[3]===astronautGiftId||gift[7].id===astronautGiftId||
    gift[7].path.split('?')[0]==='/custom-gift-media/'+astronautGiftId;
}
export const isIlluminatedGift=gift=>isWealthGateGift(gift)||isFaresGift(gift)||isAstronautGift(gift);

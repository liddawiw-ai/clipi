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

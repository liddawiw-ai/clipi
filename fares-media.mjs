// Existing owner-created Fares gift, verified legacy custom_gift revision 1.
// Keep the original durable-object media available for later owner updates.
export const faresId='be136169-c7fb-4fcd-9790-19ebddaef384';
export const faresOriginalPath='/custom-gift-media/'+faresId;
export const faresVersion='fares-audio-v1';
export const faresVersionedPath=faresOriginalPath+'?v='+faresVersion;
export const faresAssetPath='/gift-scenes/fares-audio-v1.mp4';
export function isOriginalFares(row){
  return row?.id===faresId&&row.name==='دخول الفارس'&&row.mime==='video/mp4'&&Number(row.revision)===1&&row.media_id==null;
}

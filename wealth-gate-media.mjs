// Existing owner-created legacy gift. The original media remains in its
// original durable-object store. Only this revision receives the remux.
export const wealthGateId='38a1d77d-86f6-4b42-a15d-7ce701714ae8';
export const wealthGateOriginalPath='/custom-gift-media/'+wealthGateId;
export const wealthGateVersion='wealth-gate-audio-v1';
export const wealthGateVersionedPath=wealthGateOriginalPath+'?v='+wealthGateVersion;
export const wealthGateAssetPath='/gift-scenes/wealth-gate-audio-v1.mp4';
export function isOriginalWealthGate(row){
  return row?.id===wealthGateId&&row.name==='بوابة الثراء'&&row.mime==='video/mp4'&&Number(row.revision??0)===0&&row.media_id==null;
}

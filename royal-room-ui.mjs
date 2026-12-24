// Read-only presentation helpers. The snapshot comes from the authenticated
// room session; the gift total always comes from hostCard.sessionTotal.
export const royalRoom=Object.freeze({
  canvas:'#0B292B',deep:'#071D23',glass:'#173B3BE6',glassSoft:'#173B3BAA',
  outline:'#D6BB7866',gold:'#E8CE88',goldDark:'#A27B42',mint:'#9DEBC7',
  white:'#F4FBF5',muted:'#BFD8CF',live:'#E95464',ink:'#132C29'
});
export function roomViewerCount(snapshot,ownerUid,audio){
  if(!snapshot||snapshot.bootstrap||!Array.isArray(snapshot.people))return null;
  return new Set(snapshot.people.map(person=>person?.uid).filter(uid=>
    typeof uid==='string'&&uid&&(audio||uid!==ownerUid))).size;
}
export function roomSessionGiftTotal(summary){
  return Number.isSafeInteger(summary?.sessionTotal)&&summary.sessionTotal>=0?summary.sessionTotal:null;
}
export const micSlots=Object.freeze([0,1,2,3,4,5,6,7,8]);

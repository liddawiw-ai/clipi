export const ANDROID_HOST_FINANCE_V2='android-2026-12-v2';
export function hostOnlyVideoGift(audio,version){return audio===false&&version===ANDROID_HOST_FINANCE_V2}
export function filterVideoGiftRecipients(people,{audio,version,ownerUid}){
  return hostOnlyVideoGift(audio,version)?people.filter(person=>person.uid===ownerUid):people;
}
export function validVideoGiftTarget(uid,{audio,version,ownerUid}){
  return !hostOnlyVideoGift(audio,version)||uid==null||uid===ownerUid;
}

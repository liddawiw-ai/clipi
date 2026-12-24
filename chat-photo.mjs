// Native chat attachments are scoped to an authenticated message on the server;
// only an opaque UUID may trigger retrieval. Never render arbitrary URLs as chat photos.
export const CHAT_PHOTO_MAX_BYTES=300*1024;
export const CHAT_PHOTO_MAX_EDGE=1280;
const prefix='data:image/jpeg;base64,';
export function isChatPhotoId(value){
  return typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
}
export function chatPhotoData(base64){
  if(typeof base64!=='string'||!base64.startsWith('/9j/')||base64.length>Math.ceil(CHAT_PHOTO_MAX_BYTES/3)*4||
     base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))return null;
  return prefix+base64;
}
export function isChatPhoto(value){
  return typeof value==='string'&&value.startsWith(prefix)&&chatPhotoData(value.slice(prefix.length))===value;
}
export function chatDraftValid(text,photo,max){
  return typeof text==='string'&&text.trim().length<=max&&
    (!photo||isChatPhoto(photo))&&(!!text.trim()||!!photo);
}
export function sameChatDraft(previous,body,photo){
  return previous?.body===body&&previous?.photo===photo&&typeof previous?.nonce==='string';
}

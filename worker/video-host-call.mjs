// Audio seat reservations use 2..10. These values mark explicit video-room calls on the same waiting list.
const waiting={audio:11,video:12};
export function callWaiting(mode){
  return Object.hasOwn(waiting,mode)?waiting[mode]:null;
}
export function pendingCallMode(value){
  return value===waiting.audio?'audio':value===waiting.video?'video':undefined;
}

// Native-authenticated, non-financial game bridge. The browser cannot choose an account.
export const PROGRESS_OPS=Object.freeze(['androidArcadeProgress','androidArcadeStageClear']);
export function progressPayload(op,body){
 if(!PROGRESS_OPS.includes(op)||!body||typeof body!=='object'||!['guardian','rally'].includes(body.kind))throw Error('ARCADE_INVALID');
 const payload={op,kind:body.kind};
 if(op==='androidArcadeStageClear'){
  if(!Number.isSafeInteger(body.completedStage)||body.completedStage<1||body.completedStage>(body.kind==='rally'?3:999999))throw Error('ARCADE_INVALID');
  payload.completedStage=body.completedStage;
 }
 return payload;
}
export function safeGameAccount(uid){return typeof uid==='string'&&uid.length>0&&uid.length<=128&&!uid.startsWith('pi:')&&!/\s/.test(uid)}

const publicOperations=new Set(['androidArenaPublicProfile','androidArenaPublicEquip','androidArenaPublicLeaderboard','androidArenaPublicQueue','androidArenaPublicTicket']);
const roomOperations=new Set(['androidArenaTicket','androidArenaProfile','androidArenaEquip','androidArenaLeaderboard','androidArenaInviteChoices','androidArenaInvite']);
const uuid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/i.test(value);
const safeText=(v,max=128)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\s\x00-\x1f]/.test(v);
export function arenaPayload(op,body,roomMode){
 if(!body||typeof body!=='object'||!(roomMode?roomOperations:publicOperations).has(op))throw Error('ARENA_INVALID');
 const p={op};
 if(!roomMode){
  if(!uuid(body.visit))throw Error('ARENA_INVALID');p.visit=body.visit;
 }
 if(op.endsWith('Queue')){
  if(!['join','poll','cancel'].includes(body.action))throw Error('ARENA_INVALID');p.action=body.action;
 }
 if(op.endsWith('Ticket')){
  if(!Number.isSafeInteger(body.geometryVersion))throw Error('ARENA_INVALID');
  p.geometryVersion=body.geometryVersion;
  if(roomMode)p.create=body.create===true;
  else{if(!safeText(body.room,100)||!body.room.startsWith('android-arena-public-'))throw Error('ARENA_INVALID');p.room=body.room}
 }
 if(op.endsWith('Equip')){
  if(!safeText(body.category,32)||!safeText(body.id,64))throw Error('ARENA_INVALID');p.category=body.category;p.id=body.id;
 }
 if(op.endsWith('Invite')||op.endsWith('InviteChoices')){
  if(!safeText(body.round,100))throw Error('ARENA_INVALID');p.round=body.round;
  if(op.endsWith('Invite')){if(!safeGameAccount(body.recipientUid))throw Error('ARENA_INVALID');p.uid=body.recipientUid;}
  else if(body.after){if(!safeGameAccount(body.after))throw Error('ARENA_INVALID');p.after=body.after;}
 }
 return p;
}

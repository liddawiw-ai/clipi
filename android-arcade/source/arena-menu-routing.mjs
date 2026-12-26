// Pure discovery rules for the Pi Arena entry. Server room admission and
// its arenaEnabled response remain the final authority, including PIN/bans.
export function isEligibleArenaRoom(room,uid,blocked=[],helpId='clipi-admin-help'){
 return typeof uid==='string'&&uid.startsWith('pi:')&&!!room&&typeof room.id==='string'&&room.id!==helpId&&
  room.status==='open'&&['audio','video'].includes(room.type)&&typeof room.ownerUid==='string'&&room.ownerUid.startsWith('pi:')&&
  !blocked.includes(room.ownerUid);
}
export function eligibleArenaRooms(rooms,uid,blocked,helpId){return (Array.isArray(rooms)?rooms:[]).filter(room=>isEligibleArenaRoom(room,uid,blocked,helpId));}
export function arenaEntryDecision(activeRoom,uid,blocked,helpId){
 return isEligibleArenaRoom(activeRoom,uid,blocked,helpId)?'resume':activeRoom?.ownerUid===uid?'host-blocked':'choose';
}

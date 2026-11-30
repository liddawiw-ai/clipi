// These authenticated community operations are shared with mobile sign-ins. Payments retain their Pi sign-in requirements.
const account=new Set(['supervisorAccess','supervisorLookup','supervisorSet','supervisorResolve','supervisorRoster','supervisorQueue','supervisorDecision','supervisorStart','caseCreate','caseList','shortComment','shortComments','shortList','shortLookup','shortState','shortProfileList','shortProfileSocial','shortProfileFollow','shortProfilePeople','shortFriend','shortOfficialState','shortOfficialFollow']);
const room=new Set(['join','poll','leave','message','supervisorLive','move','request','cancel','stepDown','approve','reject','mute','unmute','eject','roomAdmins','setRoomAdmin','resumeBroadcast','currentBroadcast']);
export function communityPath(path,body){
  if(path==='/account-number'&&account.has(body?.op)||path==='/room-control'&&room.has(body?.op)||path==='/token'&&Boolean(body?.session))return '/mobile-community'+path;
  return path;
}

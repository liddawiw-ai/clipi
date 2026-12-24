// Keep received-room audio separate from local publishing. Refresh the SDK's
// authoritative participants, not just a transient rendered hook snapshot.
export function applyRoomReceiveVolume(room,participants,local,speakerMuted,blocked,source){
 const remotes=new Map();
 for(const participant of [...(participants||[]),...(room?.remoteParticipants?.values?.()||[])]){
   if(participant&&participant!==local&&participant.identity!==local?.identity)remotes.set(participant.identity,participant);
 }
 for(const participant of remotes.values()){
   const volume=speakerMuted||blocked.includes(participant.identity)?0:1;
   for(const trackSource of [source.Microphone,source.ScreenShareAudio]){
     try{participant.setVolume?.(volume,trackSource);}catch{/* A stale publication must not silence other seats. */}
   }
 }
}
export function preferredRoomAudioOutput(outputs){
 for(const route of ['bluetooth','headset','speaker','earpiece'])if(outputs?.includes(route))return route;
 return null;
}
export async function restoreRoomOutput(audioSession,isCurrent){
 if(!audioSession?.getAudioOutputs||!isCurrent())return;
 const outputs=await audioSession.getAudioOutputs();
 const route=preferredRoomAudioOutput(outputs);
 if(route&&isCurrent())await audioSession.selectAudioOutput(route);
}

// Pure room-permission gate. Never infers audio permission from Arena membership.
export function arenaVoiceMode(voice,participant){
  if(!participant||!voice)return 'hidden';
  if(voice.locked||voice.muted)return 'locked';
  if(voice.eligible){
    if(!voice.mediaControls||typeof voice.mediaControls.mic!=='function')return 'connecting';
    if(voice.mediaControls.micLocked)return 'locked';
    if(voice.mediaControls.micOn)return 'on';
    return 'off';
  }
  if(voice.waiting&&typeof voice.onCancel==='function')return 'waiting';
  if(voice.canRequest&&typeof voice.onRequest==='function')return 'request';
  return 'return';
}
export async function executeArenaVoiceAction(voice,participant,action){
  const mode=arenaVoiceMode(voice,participant);
  if(mode==='hidden'||mode==='locked'||mode==='connecting'||voice.mediaControls?.busy)return false;
  if((mode==='on'&&action==='mute')||(mode==='off'&&action==='enable')){
    await voice.mediaControls.mic();return true;
  }
  if(mode==='request'&&action==='request'){await voice.onRequest();return true;}
  if(mode==='waiting'&&action==='cancel'){await voice.onCancel();return true;}
  if(mode==='return'&&action==='return'&&typeof voice.onReturn==='function'){voice.onReturn();return true;}
  return false;
}

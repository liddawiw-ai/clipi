// A local capture failure is distinct from a muted publication or a quiet speaker.
const participantEvents=['localTrackPublished','localTrackUnpublished','trackMuted','trackUnmuted'];
const inputEvents=['mute','unmute','ended'];

export function monitorMicrophone({participant,source,publish,foreground,onReady,schedule=setTimeout,cancel=clearTimeout}){
 let track,input,timer,stopped=false,busy=false,attempts=0;
 function state(){
  const publication=participant.getTrackPublication(source);
  if(publication?.isMuted||publication?.track?.isMuted)return 'muted';
  const media=publication?.track?.mediaStreamTrack;
  if(!media)return publication?'waiting':'missing';
  return media.muted===true||media.readyState==='ended'?'broken':'ready';
 }
 function replace(nextTrack){
  if(track!==nextTrack){
   track?.off?.('restarted',refresh);
   track=nextTrack;
   track?.on?.('restarted',refresh);
  }
  const nextInput=track?.mediaStreamTrack;
  if(input!==nextInput){
   for(const event of inputEvents){
    input?.removeEventListener?.(event,refresh);
    nextInput?.addEventListener?.(event,refresh);
   }
   input=nextInput;
  }
 }
 function refresh(){
  if(stopped)return;
  replace(participant.getTrackPublication(source)?.track);
  const status=state();
  onReady(status==='ready');
  if(status==='ready')attempts=0;
  if(status==='ready'||status==='muted'||!foreground()){
   cancel(timer);timer=undefined;
  }else if(!busy&&timer===undefined&&attempts<2){
   timer=schedule(()=>{timer=undefined;void repair();},attempts===0?850:2300);
  }
 }
 async function repair(manual=false,manualPublish){
  if(stopped||busy||!foreground())return;
  const status=state();
  if(status==='muted'||status==='ready'||(!manual&&attempts>=2))return;
  cancel(timer);timer=undefined;
  attempts++;busy=true;
  try{
   const current=participant.getTrackPublication(source)?.track;
   if(status==='broken'&&current?.restartTrack)await current.restartTrack();
   else if(status==='missing')await (manualPublish||publish)();
   else if(status==='waiting'&&manual&&foreground()){
    // Explicit microphone retry can clear a stuck publication without a track.
    await participant.setMicrophoneEnabled(false);
    if(foreground())await (manualPublish||publish)();
   }
  }catch{/* A bounded retry handles transient media device or signaling failures. */}
  finally{busy=false;refresh();}
 }
 for(const event of participantEvents)participant.on?.(event,refresh);
 refresh();
 return {
  refresh,retry:confirmedPublish=>repair(true,confirmedPublish),
  stop(){
   stopped=true;cancel(timer);replace(undefined);
   for(const event of participantEvents)participant.off?.(event,refresh);
  }
 };
}

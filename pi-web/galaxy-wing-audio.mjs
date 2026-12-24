// Native video remains uncaptured by a MediaElementSource. Only when native
// audio autoplay is rejected do we decode the exact AAC-only stream into the
// room's already unlocked effects context. This path never generates sound.
const decodedByContext=new WeakMap();
async function originalBytes(){
  const {galaxyWingOriginalAudioBase64}=await import('./galaxy-wing-original-audio.mjs');
  return Uint8Array.from(atob(galaxyWingOriginalAudioBase64),c=>c.charCodeAt(0)).buffer;
}
export function galaxyAudioSourcePolicy(exactMovie,separateAudio,roomMuted,fallback){
  return {
    useSeparate:!exactMovie&&Boolean(separateAudio),
    videoMuted:Boolean(roomMuted||fallback||(!exactMovie&&separateAudio)),
    useMediaElementBoost:false,
  };
}
async function getClip(context,loadBytes){
  let promise=decodedByContext.get(context);
  if(!promise){
    promise=Promise.resolve(loadBytes()).then(bytes=>context.decodeAudioData(bytes));
    decodedByContext.set(context,promise);
    promise.catch(()=>{if(decodedByContext.get(context)===promise)decodedByContext.delete(context);});
  }
  return promise;
}
// The film and its soundtrack always follow the same *media* playhead.
// Stop immediately on room mute, waiting, seek, or an interrupted iOS
// audio context; start the remaining existing soundtrack only after resume.
export function createGalaxyAudioFallback({video,contextProvider,onAudible=()=>{},loadBytes=originalBytes}){
  let alive=true,generation=0,pending=false,source,gain,context,boundContext;
  function stop(){
    generation++;pending=false;
    const node=source,volume=gain;source=null;gain=null;
    if(node){node.onended=null;try{node.stop();}catch{}try{node.disconnect();}catch{}}
    if(volume)try{volume.disconnect();}catch{}
    onAudible(false);
  }
  function contextState(){
    if(context?.state==='running')void play();
    else stop();
  }
  async function play(){
    if(!alive||pending||source||video.paused||video.seeking||video.readyState<2)return;
    context=contextProvider();
    if(boundContext!==context){
      boundContext?.removeEventListener?.('statechange',contextState);boundContext=context;
      boundContext?.addEventListener?.('statechange',contextState);
    }
    if(!context||context.state!=='running')return;
    pending=true;const token=++generation;
    try{
      const selected=context,clip=await getClip(selected,loadBytes);
      if(!alive||token!==generation||selected.state!=='running'||video.paused||video.seeking||video.readyState<2)return;
      const offset=Math.max(0,video.currentTime||0);
      if(offset>=clip.duration)return;
      const node=selected.createBufferSource(),volume=selected.createGain();
      node.buffer=clip;volume.gain.value=1;
      node.connect(volume);volume.connect(selected.destination);
      source=node;gain=volume;
      node.onended=()=>{if(source===node){source=null;gain=null;node.disconnect();volume.disconnect();onAudible(false);}};
      node.start(0,offset);
      onAudible(true);
    }catch{if(token===generation)stop();}
    finally{if(token===generation)pending=false;}
  }
  function dispose(){
    if(!alive)return;
    alive=false;stop();boundContext?.removeEventListener?.('statechange',contextState);
  }
  return {play,stop,dispose};
}

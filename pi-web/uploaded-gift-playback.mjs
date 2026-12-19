import {boostRoomEffectVideo,connectRoomEffectBuffer,effectNormalization,effectsContext,loadEffectClip,unlockEffectsAudio} from './effect-audio.mjs';

const trackLoadTimeout=1500;

export function playVideoEffectSound(video,onBlocked,{kind="gift",fallbackSource}={}){
  const controller=new AbortController();
  const trackRequest=new AbortController();
  let muted=true,paused=false,fallback=false,loading=false,loadTimer;
  let buffer,start,normalization,playing,disconnect,releaseFallback,observedContext;

  function stop(){
    if(!playing)return;
    playing.onended=null;
    try{playing.stop();}catch{}
    disconnect();
    playing=null;
  }

  function playNative(){
    video.muted=muted;
    if(muted)return;
    const requested=video.play();
    requested?.then(()=>{
      if(!controller.signal.aborted&&!muted)onBlocked(false);
    }).catch(()=>{
      if(controller.signal.aborted)return;
      video.muted=true;
      if(!muted)onBlocked(true);
      void video.play()?.catch(()=>{});
    });
  }

  function sync(){
    if(controller.signal.aborted||muted||paused||video.paused||video.ended)return;
    if(fallback){playNative();return;}
    const audio=effectsContext();
    if(audio&&audio!==observedContext){
      observedContext?.removeEventListener('statechange',contextChanged);
      observedContext=audio;
      audio.addEventListener('statechange',contextChanged);
    }
    if(audio?.state!=='running'){
      if(window.AudioContext||window.webkitAudioContext)onBlocked(true);
      else enableFallback();
      return;
    }
    onBlocked(false);
    if(!buffer){
      if(loading)return;
      loading=true;
      loadTimer=setTimeout(enableFallback,trackLoadTimeout);
      import('./gift-sound-source.mjs').then(async({readGiftSound})=>{
        const track=await readGiftSound(video.currentSrc||video.src,trackRequest.signal);
        if(trackRequest.signal.aborted)return;
        if(!track){
          await useFallback();
          return;
        }
        const decoded=await audio.decodeAudioData(track.bytes);
        if(trackRequest.signal.aborted)return;
        buffer=decoded;
        start=track.start;
        normalization=effectNormalization(buffer);
        sync();
      }).catch(()=>{
        if(!trackRequest.signal.aborted)return useFallback();
      }).finally(()=>clearTimeout(loadTimer));
      return;
    }
    if(playing)return;
    const offset=video.currentTime-start;
    if(offset>=buffer.duration)return;
    try{
      const source=audio.createBufferSource();
      source.buffer=buffer;
      disconnect=connectRoomEffectBuffer(audio,source,normalization,kind);
      playing=source;
      source.onended=()=>{
        disconnect();
        playing=null;
      };
      source.start(audio.currentTime+Math.max(0,-offset),Math.max(0,offset));
    }catch{
      enableFallback();
    }
  }

  function contextChanged(){
    if(observedContext.state!=='running')stop();
    sync();
  }

  async function useFallback(){
    const clip=await loadEffectClip(fallbackSource);
    if(trackRequest.signal.aborted)return;
    if(!clip){enableFallback();return;}
    buffer=clip;start=0;normalization=effectNormalization(buffer);
    sync();
  }

  function enableFallback(){
    if(fallback||controller.signal.aborted)return;
    clearTimeout(loadTimer);
    trackRequest.abort();
    stop();
    fallback=true;
    observedContext?.removeEventListener('statechange',contextChanged);
    observedContext=null;
    releaseFallback=boostRoomEffectVideo(video,kind);
    if(paused)video.muted=muted;
    else playNative();
  }

  function playingVideo(){
    paused=false;
    if(!fallback)sync();
  }
  function suspend(){
    paused=true;
    stop();
  }
  function pauseVideo(){
    suspend();
    if(fallback&&!muted&&!video.ended)onBlocked(true);
  }
  const events={playing:playingVideo,seeked:playingVideo,pause:pauseVideo,waiting:suspend,seeking:suspend,ended:suspend};
  for(const [name,handler] of Object.entries(events))video.addEventListener(name,handler);
  window.addEventListener('clipi-effects-ready',sync);

  return {
    setMuted(value){
      muted=value;
      if(muted){onBlocked(false);video.muted=true;stop();}
      else if(fallback)playNative();
      else sync();
    },
    retry(){
      unlockEffectsAudio();
      if(fallback){playNative();return;}
      if(effectsContext()?.state==='running'){sync();return;}
      enableFallback();
      if(paused)playNative();
    },
    dispose(){
      clearTimeout(loadTimer);
      controller.abort();
      trackRequest.abort();
      stop();
      releaseFallback?.();
      observedContext?.removeEventListener('statechange',contextChanged);
      window.removeEventListener('clipi-effects-ready',sync);
      for(const [name,handler] of Object.entries(events))video.removeEventListener(name,handler);
    },
  };
}

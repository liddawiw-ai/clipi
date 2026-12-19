import React,{useEffect,useState} from 'react';
import {connectRoomEffectBuffer,effectNormalization,effectsContext,loadEffectClip,unlockEffectsAudio} from './effect-audio.mjs';
import {ui} from './interface-language.mjs';

export default function EffectClipSound({source,startedAt,muted,kind='entrance'}){
  const [blocked,setBlocked]=useState(false);
  useEffect(()=>{
    setBlocked(false);
    if(!source||!startedAt||muted)return;
    let stopped=false,loading=false,played=false,finished=false,node,disconnect,clip;
    function stop(){
      if(!node)return;
      node.onended=null;
      try{node.stop();}catch{}
      disconnect();
      node=null;
    }
    async function sync(){
      if(stopped||finished)return;
      const audio=effectsContext();
      if(document.hidden||audio?.state!=='running'){
        stop();
        setBlocked(!document.hidden);
        return;
      }
      setBlocked(false);
      if(loading||node)return;
      if(!clip){
        loading=true;
        clip=await loadEffectClip(source);
        loading=false;
      }
      if(stopped||document.hidden||audio.state!=='running'||!clip||node)return;
      const elapsed=Math.max(0,(performance.now()-startedAt)/1000);
      if(played&&elapsed>=clip.duration-.04)return;
      // A short one-shot can finish loading after its original time window.
      // Give it one audible start while its animation is still mounted.
      const offset=elapsed>=clip.duration-.04?0:elapsed;
      try{
        node=audio.createBufferSource();
        node.buffer=clip;
        disconnect=connectRoomEffectBuffer(audio,node,effectNormalization(clip),kind);
        node.onended=()=>{
          disconnect();
          node=null;
          finished=true;
        };
        node.start(0,offset);
        played=true;
      }catch{
        if(node){node.onended=null;node.disconnect();node=null;}
      }
    }
    const play=()=>{void sync();};
    window.addEventListener('clipi-effects-state',play);
    document.addEventListener('visibilitychange',play);
    play();
    return ()=>{
      stopped=true;
      window.removeEventListener('clipi-effects-state',play);
      document.removeEventListener('visibilitychange',play);
      stop();
    };
  },[source,startedAt,muted,kind]);
  if(muted||!blocked)return null;
  return <button className={kind==='gift'?'gift-audio-enable':'clipi-entry-enable'} type="button" onClick={unlockEffectsAudio}>
    {ui('تشغيل الصوت')}
  </button>;
}

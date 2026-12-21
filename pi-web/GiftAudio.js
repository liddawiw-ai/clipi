import {useEffect} from 'react';
import {effectsContext} from './effect-audio.mjs';

export default function GiftAudio({source,startedAt,volume=.42}){
  useEffect(()=>{
    let active=true,loading=false,node,gain;
    const abort=new AbortController();
    async function play(){
      const context=effectsContext();
      if(loading||node||!context||context.state!=='running')return;
      loading=true;
      try{
        const res=await fetch(source,{signal:abort.signal});
        if(!res.ok)return;
        const clip=await context.decodeAudioData(await res.arrayBuffer());
        const offset=Math.max(0,(performance.now()-startedAt)/1000);
        if(!active||offset>=clip.duration)return;
        node=context.createBufferSource();gain=context.createGain();
        gain.gain.value=volume;node.buffer=clip;node.connect(gain);gain.connect(context.destination);
        node.start(0,offset);
      }finally{
        loading=false;
      }
    }
    const start=()=>{void play().catch(()=>{});};
    window.addEventListener('clipi-effects-ready',start);
    start();
    return ()=>{
      active=false;abort.abort();
      window.removeEventListener('clipi-effects-ready',start);
      if(node){node.stop();node.disconnect();gain.disconnect()}
    };
  },[source,startedAt,volume]);
  return null;
}

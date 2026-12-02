import {useEffect} from 'react';
import {effectsContext} from './effect-audio.mjs';

export default function GiftAudio({source,startedAt}){
  useEffect(()=>{
    let active=true,loading=false,node,gain;
    const abort=new AbortController();
    async function play(){
      const context=effectsContext();
      if(loading||!context||context.state!=='running')return;
      loading=true;
      const res=await fetch(source,{signal:abort.signal});
      if(!res.ok)return;
      const clip=await context.decodeAudioData(await res.arrayBuffer());
      const offset=Math.max(0,(performance.now()-startedAt)/1000);
      if(!active||offset>=clip.duration)return;
      node=context.createBufferSource();gain=context.createGain();
      gain.gain.value=.42;node.buffer=clip;node.connect(gain);gain.connect(context.destination);
      node.start(0,offset);
    }
    const start=()=>{void play().catch(()=>{});};
    window.addEventListener('clipi-effects-ready',start);
    start();
    return ()=>{
      active=false;abort.abort();
      window.removeEventListener('clipi-effects-ready',start);
      if(node){node.stop();node.disconnect();gain.disconnect()}
    };
  },[source,startedAt]);
  return null;
}

import {useEffect} from 'react';
import {effectsContext} from './effect-audio.mjs';

const clips=new Map();
export function loadEntranceSound(url){
  const context=effectsContext();
  if(!context)return null;
  if(!clips.has(url)){
    const task=fetch(url).then(response=>{
      if(!response.ok)throw Error('Entrance audio unavailable');
      return response.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).catch(()=>{clips.delete(url);return null});
    clips.set(url,task);
  }
  return clips.get(url);
}
export default function EntranceSound({source,startedAt,muted}){
  useEffect(()=>{
    if(!startedAt||muted||document.hidden)return;
    let stopped=false,loading=false,node=null,gain=null;
    async function play(){
      const context=effectsContext();
      if(stopped||loading||node||context?.state!=='running'||document.hidden)return;
      loading=true;
      const buffer=await loadEntranceSound(source);
      loading=false;
      const offset=Math.max(0,(performance.now()-startedAt)/1000);
      if(stopped||document.hidden||context.state!=='running'||!buffer||offset>=buffer.duration-.04)return;
      node=context.createBufferSource();node.buffer=buffer;
      gain=context.createGain();gain.gain.value=.64;node.connect(gain);gain.connect(context.destination);
      node.start(0,offset);
    }
    void play();window.addEventListener('clipi-effects-ready',play);
    return ()=>{
      stopped=true;window.removeEventListener('clipi-effects-ready',play);
      if(node){try{node.stop()}catch{}node.disconnect();gain.disconnect()}
    };
  },[source,startedAt,muted]);
  return null;
}

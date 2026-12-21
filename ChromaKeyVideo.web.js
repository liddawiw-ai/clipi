import React,{useEffect,useMemo,useRef} from 'react';
import {StyleSheet} from 'react-native';
import {chromaKeyVideoHtml} from './chroma-key-video.mjs';

export default function ChromaKeyVideo({source,muted,volume=1,durationFallbackMs,style,onStarted,onEnded,onError}){
  const frame=useRef(null),safety=useRef(null),finished=useRef(false);
  const callbacks=useRef({onStarted,onEnded,onError});
  const audio=useRef({}).current;
  audio.muted=muted;audio.volume=volume;
  callbacks.current={onStarted,onEnded,onError};
  const html=useMemo(()=>chromaKeyVideoHtml({...audio,source,durationFallbackMs}),
    [source,durationFallbackMs]);
  function finish(type){
    if(finished.current)return;
    finished.current=true;
    clearTimeout(safety.current);
    if(type==='ended')callbacks.current.onEnded?.();
    else callbacks.current.onError?.();
  }
  useEffect(()=>{
    finished.current=false;
    safety.current=setTimeout(()=>finish('ended'),(durationFallbackMs||25000)+500);
    const handleMessage=event=>{
      if(event.source!==frame.current?.contentWindow)return;
      if(event.data?.type==='started'&&!finished.current){
        clearTimeout(safety.current);
        safety.current=setTimeout(()=>finish('ended'),
          (event.data.durationMs||durationFallbackMs||25000)+500);
        callbacks.current.onStarted?.(event.data.durationMs);
      }else if(event.data?.type==='ended')finish('ended');
      else if(event.data?.type==='error')finish('error');
    };
    window.addEventListener('message',handleMessage);
    return ()=>{
      clearTimeout(safety.current);
      window.removeEventListener('message',handleMessage);
    };
  },[source,durationFallbackMs]);
  useEffect(()=>{
    frame.current?.contentWindow?.postMessage({type:'update-audio',muted,volume},'*');
  },[muted,volume]);
  function syncAudio(){
    frame.current?.contentWindow?.postMessage({type:'update-audio',muted,volume},'*');
  }
  return <iframe ref={frame} title="Entrance effect" srcDoc={html} allow="autoplay"
    onLoad={syncAudio}
    style={{display:'block',border:0,background:'transparent',pointerEvents:'none',...StyleSheet.flatten(style)}}/>;
}

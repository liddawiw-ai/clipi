import React,{useEffect,useRef} from 'react';
import {boostGiftVideo} from './effect-audio.mjs';

export function isUploadedGiftVideo(gift){
  const media=gift?.[7];
  return media?.mime==='video/mp4'&&media.path?.startsWith('/custom-gift-media/');
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const large=isUploadedGiftVideo(gift);
  const videoRef=useRef(null),done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie]);
  useEffect(()=>{
    if(large&&videoRef.current)return boostGiftVideo(videoRef.current);
  },[large]);
  const art={width:'100%',height:'100%',objectFit:'contain'};
  return <div aria-hidden="true" style={{position:'absolute',inset:large?'7% 12.5% 18%':gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'flex'}}>
    {movie?<video ref={videoRef} src={endpoint+path} autoPlay muted={muted} playsInline preload="auto" style={art} onEnded={finish} onError={finish}
      onCanPlay={event=>{const video=event.currentTarget;video.play().catch(()=>{if(!video.muted){video.muted=true;video.play().catch(finish);}else finish();});}}/>:
      <img alt="" src={endpoint+path} style={art} onError={finish}/>}

  </div>;
}

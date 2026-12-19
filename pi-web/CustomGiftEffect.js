import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {playUploadedGiftSound} from './uploaded-gift-playback.mjs';

export function isUploadedGiftVideo(gift){
  const media=gift?.[7];
  return media?.mime==='video/mp4'&&media.path?.startsWith('/custom-gift-media/');
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const large=isUploadedGiftVideo(gift);
  const videoRef=useRef(null),sound=useRef(null),done=useRef(onDone),ended=useRef(false);
  const [blocked,setBlocked]=useState(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie]);
  useEffect(()=>{
    if(!large||!videoRef.current)return;
    const playback=playUploadedGiftSound(videoRef.current,setBlocked);
    sound.current=playback;
    return ()=>{playback.dispose();sound.current=null;};
  },[large,path]);
  useEffect(()=>sound.current?.setMuted(muted),[large,path,muted]);
  const art={width:'100%',height:'100%',objectFit:'contain'};
  return <div style={{position:'absolute',inset:large?'7% 12.5% 18%':gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'flex'}}>
    {movie?<video ref={videoRef} src={endpoint+path} aria-hidden="true" autoPlay muted={large||muted} playsInline preload="auto" style={art} onEnded={finish} onError={finish}
      onCanPlay={event=>{const video=event.currentTarget;video.play().catch(()=>{if(!video.muted){video.muted=true;video.play().catch(finish);}else finish();});}}/>:
      <img aria-hidden="true" alt="" src={endpoint+path} style={art} onError={finish}/>}
    {large&&blocked&&!muted&&<button type="button" onClick={()=>sound.current?.retry()}
      style={{position:"absolute",bottom:8,left:"50%",transform:"translateX(-50%)",pointerEvents:"auto",
        background:"#142d27",color:"white",font:"inherit",border:0,borderRadius:8,padding:"8px 12px",whiteSpace:"nowrap"}}>
      {ui("تشغيل صوت الهدية")}
    </button>}
  </div>;
}

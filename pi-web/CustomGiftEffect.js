import React,{useEffect,useRef,useState} from 'react';
import {createLuminanceKeyRenderer,videoSafetyTimeoutMs} from './chroma-key-video.mjs';
import GiftAudio from './GiftAudio';
import {framedGiftId,wealthGateFrame} from './wealth-gate-presentation.mjs';
import './wealth-gate.css';

export default function CustomGiftEffect({gift,endpoint,muted,onDone,inRoomGift=false}){
  const {path,mime,audio,size,seconds}=gift[7];
  const webm=mime==='video/webm';
  const movie=webm||mime==='video/mp4',framedGift=framedGiftId(gift,inRoomGift);
  const done=useRef(onDone),ended=useRef(false),videoRef=useRef(null),canvasRef=useRef(null),rendererRef=useRef(null);
  const [startedAt,setStartedAt]=useState(()=>movie?null:performance.now());
  const [embeddedFallback,setEmbeddedFallback]=useState(false);
  const [separateFallback,setSeparateFallback]=useState(false);
  const frameRef=useRef(null);
  const [showNativePicture,setShowNativePicture]=useState(false);
  done.current=onDone;
  const source=endpoint+path;
  function finish(){
    if(ended.current)return;
    ended.current=true;
    clearTimeout(safety.current);
    rendererRef.current?.stop();
    videoRef.current?.pause();
    done.current();
  }
  const safety=useRef(null);
  useEffect(()=>{
    if(!movie){
      const timer=setTimeout(finish,seconds?seconds*1000:3500);
      return ()=>clearTimeout(timer);
    }
    const video=videoRef.current,canvas=canvasRef.current;
    // A drawing failure must never stop the media element or its audio.
    const renderer=webm?null:createLuminanceKeyRenderer(canvas,{onError:()=>{if(framedGift)setShowNativePicture(true)}});
    rendererRef.current=renderer;
    const fallbackDuration=seconds?seconds*1000:25000;
    safety.current=setTimeout(finish,videoSafetyTimeoutMs(fallbackDuration));
    const started=()=>{
      setStartedAt(performance.now()-video.currentTime*1000);
      const duration=Number.isFinite(video.duration)&&video.duration>0?video.duration*1000:undefined;
      clearTimeout(safety.current);
      safety.current=setTimeout(finish,videoSafetyTimeoutMs(duration,fallbackDuration));
    };
    const ended=()=>finish();
    video.loop=false;
    video.addEventListener('playing',started);
    video.addEventListener('ended',ended);
    video.addEventListener('error',finish);
    renderer?.animate(video);
    return ()=>{
      clearTimeout(safety.current);
      video.removeEventListener('playing',started);
      video.removeEventListener('ended',ended);
      video.removeEventListener('error',finish);
      renderer?.stop();
      if(rendererRef.current===renderer)rendererRef.current=null;
    };
  },[movie,webm,seconds,source,framedGift]);
  useEffect(()=>{
    const frame=frameRef.current,overlay=frame?.parentElement,room=overlay?.parentElement;
    if(!framedGift||!room||!frame)return;
    const footer=room.querySelector('[data-testid="room-bottom-controls"]'),header=room.querySelector('[data-testid="room-header"]');
    const position=()=>{
      const bounds=room.getBoundingClientRect();
      const size=wealthGateFrame(bounds.height,footer?footer.getBoundingClientRect().top-bounds.top:undefined,header?header.getBoundingClientRect().bottom-bounds.top:0);
      frame.style.top=size.top+'px';frame.style.height=size.height+'px';
    };
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(position):null;
    observer?.observe(room);if(footer)observer?.observe(footer);if(header)observer?.observe(header);position();
    return ()=>observer?.disconnect();
  },[framedGift]);
  async function playVideo(event){
    const video=event.currentTarget;
    if(ended.current||!video.paused)return;
    try{await video.play();}
    catch(error){
      if(ended.current||videoRef.current!==video||error.name==='AbortError')return;
      if(error.name!=='NotAllowedError'||video.muted){finish();return;}
      video.muted=true;
      setEmbeddedFallback(true);
      try{await video.play();}catch{finish();}
    }
  }
  function playSeparateAudio(event){
    const player=event.currentTarget;
    if(!player.paused)return;
    void player.play().catch(error=>{
      if(error.name==='NotAllowedError')setSeparateFallback(true);
    });
  }
  const sound=separateFallback?endpoint+audio:embeddedFallback?source:null;
  const art={width:'100%',height:'100%',objectFit:'contain'};
  const nativePicture=webm||showNativePicture;
  const content=<>{movie?<>{!webm&&<canvas ref={canvasRef} style={{...art,display:nativePicture?'none':'block'}}/>}<video ref={videoRef} crossOrigin="anonymous" src={source} muted={muted||Boolean(audio)||embeddedFallback} playsInline preload="auto" loop={false}
      style={nativePicture?art:{position:'absolute',width:1,height:1,opacity:0,pointerEvents:'none'}}
      onCanPlay={playVideo}/></>:
      <img alt="" src={endpoint+path} style={art} onError={finish}/> }
    {!muted&&startedAt!==null&&(sound?<GiftAudio source={sound} startedAt={startedAt} volume={1}/>:
      audio&&<audio src={endpoint+audio} onCanPlay={playSeparateAudio}/>)}
  </>;
  if(framedGift)return <div aria-hidden="true" className="wealth-gate-effect" data-testid={framedGift+'-effect'}><div ref={frameRef} className="wealth-gate-frame" data-testid={framedGift+'-frame'}>{content}</div></div>;
  return <div aria-hidden="true" style={{position:'absolute',inset:size==='mic'?'28% 38% 50%':size==='medium'?'24% 18%':size==='large'?'10% 8%':size==='full'||gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'grid',placeItems:'center'}}>
    {content}
  </div>;
}

import React,{useEffect,useRef,useState} from 'react';
import {createLuminanceKeyRenderer,videoSafetyTimeoutMs} from './chroma-key-video.mjs';
import GiftAudio from './GiftAudio';
import {framedGiftId,wealthGateFrame} from './wealth-gate-presentation.mjs';
import {createAstronautRoomMatteRenderer} from './astronaut-room-matte.mjs';
import './wealth-gate.css';

export default function CustomGiftEffect({gift,endpoint,muted,onDone,inRoomGift=false}){
  const {path,mime,audio,size,seconds,mattePath}=gift[7];
  const movie=mime==='video/mp4',framedGift=framedGiftId(gift,inRoomGift),astro=framedGift==='astronaut';
  const done=useRef(onDone),ended=useRef(false),videoRef=useRef(null),canvasRef=useRef(null),rendererRef=useRef(null);
  const [startedAt,setStartedAt]=useState(()=>movie?null:performance.now());
  const [embeddedFallback,setEmbeddedFallback]=useState(false);
  const [separateFallback,setSeparateFallback]=useState(false);
  const frameRef=useRef(null),matteReady=useRef(!astro),playPending=useRef(false),progressTimer=useRef(null);
  const [showNativePicture,setShowNativePicture]=useState(false);
  done.current=onDone;
  const source=endpoint+path;
  function finish(){
    if(ended.current)return;
    ended.current=true;
    clearTimeout(safety.current);clearInterval(progressTimer.current);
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
    matteReady.current=!astro;
    const releaseVideo=()=>{matteReady.current=true;if(video.readyState>=2)void playVideoElement(video)};
    const matteError=()=>{setShowNativePicture(true);releaseVideo()};
    // The original astronaut film has a space/Earth background, so a
    // global black-key cannot isolate it. Use exact tracked alpha per frame.
    const renderer=astro?(mattePath?createAstronautRoomMatteRenderer(canvas,endpoint+mattePath,{onReady:releaseVideo,onError:matteError}):(queueMicrotask(matteError),null)):
      createLuminanceKeyRenderer(canvas,{onError:()=>{if(framedGift)setShowNativePicture(true)}});

    rendererRef.current=renderer;
    const fallbackDuration=seconds?seconds*1000:25000;
    safety.current=setTimeout(finish,videoSafetyTimeoutMs(fallbackDuration));
    const started=()=>{
      setStartedAt(performance.now()-video.currentTime*1000);
      const duration=Number.isFinite(video.duration)&&video.duration>0?video.duration*1000:undefined;
      clearTimeout(safety.current);
      if(!astro)safety.current=setTimeout(finish,videoSafetyTimeoutMs(duration,fallbackDuration));
      else {
        // Full existing film follows native ended or actual media progress.
        // A buffering/suspended WebView must not cut off a playing ending.
        clearInterval(progressTimer.current);
        let lastTime=video.currentTime,lastProgress=performance.now();
        progressTimer.current=setInterval(()=>{
          if(document.hidden||video.paused){lastProgress=performance.now();return;}
          if(video.currentTime>lastTime+.02){lastTime=video.currentTime;lastProgress=performance.now();}
          else if(performance.now()-lastProgress>12000)finish();
        },500);
      }
    };
    const ended=()=>finish();
    video.loop=false;
    video.addEventListener('playing',started);
    video.addEventListener('ended',ended);
    video.addEventListener('error',finish);
    renderer?.animate(video);
    const resume=()=>{if(astro&&!document.hidden&&!ended.current&&video.paused)void playVideoElement(video)};
    if(astro){document.addEventListener('visibilitychange',resume);window.addEventListener('pageshow',resume)}
    return ()=>{
      clearTimeout(safety.current);clearInterval(progressTimer.current);
      if(astro){document.removeEventListener('visibilitychange',resume);window.removeEventListener('pageshow',resume)}
      video.removeEventListener('playing',started);
      video.removeEventListener('ended',ended);
      video.removeEventListener('error',finish);
      renderer?.stop();
      if(rendererRef.current===renderer)rendererRef.current=null;
    };
  },[movie,seconds,source,framedGift,mattePath,endpoint]);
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
  function playVideo(event){void playVideoElement(event.currentTarget)}
  async function playVideoElement(video){
    if(ended.current||!video.paused||playPending.current||!matteReady.current)return;
    playPending.current=true;
    try{await video.play();}
    catch(error){
      if(ended.current||videoRef.current!==video||error.name==='AbortError')return;
      if(error.name!=='NotAllowedError'||video.muted){finish();return;}
      video.muted=true;
      setEmbeddedFallback(true);
      try{await video.play();}catch{finish();}
    }finally{playPending.current=false;}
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
  const content=<>{movie?<><canvas ref={canvasRef} style={{...art,display:showNativePicture?'none':'block'}}/><video ref={videoRef} crossOrigin="anonymous" src={source} muted={muted||Boolean(audio)||embeddedFallback} playsInline preload="auto" loop={false}
      style={showNativePicture?art:{position:'absolute',width:1,height:1,opacity:0,pointerEvents:'none'}}
      onCanPlay={playVideo}/></>:
      <img alt="" src={endpoint+path} style={art} onError={finish}/> }
    {!muted&&startedAt!==null&&(sound?<GiftAudio source={sound} startedAt={startedAt} volume={1}/>:
      audio&&<audio src={endpoint+audio} onCanPlay={playSeparateAudio}/>)}
  </>;
  if(framedGift)return <div aria-hidden="true" className="wealth-gate-effect" data-testid={framedGift+'-effect'}><div ref={frameRef} className={'wealth-gate-frame'+(astro?' astronaut-room-frame':'')} data-testid={framedGift+'-frame'}>{content}</div></div>;
  return <div aria-hidden="true" style={{position:'absolute',inset:size==='mic'?'28% 38% 50%':size==='medium'?'24% 18%':size==='large'?'10% 8%':size==='full'||gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'grid',placeItems:'center'}}>
    {content}
  </div>;
}

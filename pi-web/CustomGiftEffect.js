import React,{useEffect,useRef} from 'react';
import {createLuminanceKeyRenderer,videoSafetyTimeoutMs} from './chroma-key-video.mjs';

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime,audio,size,seconds}=gift[7];
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false),videoRef=useRef(null),canvasRef=useRef(null),rendererRef=useRef(null);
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
      const timer=setTimeout(finish,3500);
      return ()=>clearTimeout(timer);
    }
    const video=videoRef.current,canvas=canvasRef.current;
    const renderer=createLuminanceKeyRenderer(canvas,{onError:finish});
    if(!renderer){finish();return;}
    rendererRef.current=renderer;
    const fallbackDuration=seconds?seconds*1000:25000;
    safety.current=setTimeout(finish,videoSafetyTimeoutMs(fallbackDuration));
    const started=()=>{
      const duration=Number.isFinite(video.duration)&&video.duration>0?video.duration*1000:undefined;
      clearTimeout(safety.current);
      safety.current=setTimeout(finish,videoSafetyTimeoutMs(duration,fallbackDuration));
    };
    const ended=()=>finish();
    video.loop=false;
    video.addEventListener('playing',started);
    video.addEventListener('ended',ended);
    video.addEventListener('error',finish);
    renderer.animate(video);
    return ()=>{
      clearTimeout(safety.current);
      video.removeEventListener('playing',started);
      video.removeEventListener('ended',ended);
      video.removeEventListener('error',finish);
      renderer.stop();
      if(rendererRef.current===renderer)rendererRef.current=null;
    };
  },[movie,seconds,source]);
  const art={width:'100%',height:'100%',objectFit:'contain'};
  return <div aria-hidden="true" style={{position:'absolute',inset:size==='mic'?'28% 38% 50%':size==='medium'?'24% 18%':size==='large'?'10% 8%':size==='full'||gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'grid',placeItems:'center'}}>
    {movie?<><canvas ref={canvasRef} style={art}/><video ref={videoRef} crossOrigin="anonymous" src={source} autoPlay muted={muted||Boolean(audio)} playsInline preload="auto" loop={false}
      style={{position:'absolute',width:1,height:1,opacity:0,pointerEvents:'none'}}
      onCanPlay={event=>{const video=event.currentTarget;video.play().catch(()=>{if(!video.muted){video.muted=true;video.play().catch(finish);}else finish();});}}/></>:
      <img alt="" src={endpoint+path} style={art} onError={finish}/>}

    {audio&&!muted&&<audio src={endpoint+audio} autoPlay/>}
  </div>;
}

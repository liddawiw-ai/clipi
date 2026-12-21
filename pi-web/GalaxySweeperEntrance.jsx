import React,{useEffect,useRef} from 'react';
import './galaxy-sweeper-entrance.css';
import {videoSafetyTimeoutMs} from './chroma-key-video.mjs';
import {removeGalaxySweeperMatte} from './galaxy-sweeper-matte.mjs';

export const galaxySweeperId='276d8637-a061-4a16-93cf-7dd037ac6c5d';

const duration=7200;
const playbackRate=1.24;

export default function GalaxySweeperEntrance({media,muted,onDone}){
  const canvasRef=useRef(null),videoRef=useRef(null),soundRef=useRef(null),done=useRef(onDone);
  done.current=onDone;
  useEffect(()=>{
    const canvas=canvasRef.current,video=videoRef.current;
    const output=canvas.getContext('2d',{willReadFrequently:true});
    const sound=soundRef.current;
    let active=true,raf=0,lastTime=-1,started=false,showingImage=false,animationTimer;
    let poster,loadingTimer;
    const finish=()=>{
      if(!active)return;
      active=false;
      cancelAnimationFrame(raf);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      video?.pause();
      sound?.pause();
      done.current();
    };
    if(!output){finish();return;}
    delete canvas.dataset.ready;
    loadingTimer=setTimeout(showPoster,4000);
    const startAnimation=(durationMs=duration)=>{
      if(started)return;
      started=true;
      clearTimeout(loadingTimer);
      canvas.dataset.ready='true';
      canvas.style.animationDuration=durationMs+'ms';
      animationTimer=setTimeout(finish,videoSafetyTimeoutMs(durationMs,duration));
      if(sound&&!sound.muted)void sound.play().catch(()=>{});
    };
    function draw(source,crop){
      const width=source.videoWidth||source.naturalWidth;
      const height=source.videoHeight||source.naturalHeight;
      if(!width||!height)return false;
      const top=Math.round(height*crop);
      const visibleHeight=Math.max(1,height-2*top);
      const scale=Math.min(1,480/Math.max(width,visibleHeight));
      const frameWidth=Math.max(1,Math.round(width*scale));
      const frameHeight=Math.max(1,Math.round(visibleHeight*scale));
      if(canvas.width!==frameWidth||canvas.height!==frameHeight){
        canvas.width=frameWidth;
        canvas.height=frameHeight;
      }
      try{
        output.clearRect(0,0,frameWidth,frameHeight);
        output.drawImage(source,0,top,width,visibleHeight,0,0,frameWidth,frameHeight);
        const frame=output.getImageData(0,0,frameWidth,frameHeight);
        removeGalaxySweeperMatte(frame.data);
        output.putImageData(frame,0,0);
        return true;
      }catch{
        output.clearRect(0,0,frameWidth,frameHeight);
        return false;
      }
    }
    function showPoster(){
      if(!active||showingImage)return;
      showingImage=true;
      video?.pause();
      if(!media.image){finish();return;}
      poster=new Image();
      poster.crossOrigin='anonymous';
      poster.onload=()=>{
        if(!active)return;
        if(draw(poster,0))startAnimation(duration);
        else finish();
      };
      poster.onerror=finish;
      poster.src=media.image;
    }
    function render(){
      if(!active||showingImage)return;
      if(!video.paused&&video.readyState>=2&&video.videoWidth&&video.currentTime-lastTime>=1/30){
        lastTime=video.currentTime;
        if(!draw(video,.10)){showPoster();return;}
        startAnimation(
          Number.isFinite(video.duration)&&video.duration>0?video.duration*1000/playbackRate:duration
        );
      }
      if(active)raf=requestAnimationFrame(render);
    }
    function play(){
      video.playbackRate=playbackRate;
      void video.play().catch(async()=>{
        if(!active)return;
        video.muted=true;
        try{await video.play();}catch{showPoster();}
      });
    }
    if(video){
      video.addEventListener('canplay',play,{once:true});
      video.addEventListener('ended',finish);
      video.addEventListener('error',showPoster);
      if(video.readyState>=2)play();
      raf=requestAnimationFrame(render);
    }else showPoster();
    return()=>{
      active=false;
      cancelAnimationFrame(raf);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      video?.removeEventListener('canplay',play);
      video?.removeEventListener('ended',finish);
      video?.removeEventListener('error',showPoster);
      video?.pause();
      sound?.pause();
      if(poster){poster.onload=null;poster.onerror=null;}
    };
  },[media.video,media.image,media.audio]);
  return <div className="clipi-galaxy-entrance" aria-hidden="true">
    <canvas ref={canvasRef} className="clipi-galaxy-ship" data-testid="galaxy-sweeper-canvas"/>
    {media.video&&<video ref={videoRef} crossOrigin="anonymous" src={media.video} preload="auto" muted={muted||Boolean(media.audio)} playsInline loop={false} className="clipi-galaxy-video" style={{opacity:0}}/>}
    {media.audio&&<audio ref={soundRef} src={media.audio} preload="auto" muted={muted}/>}
  </div>;
}

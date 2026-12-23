import React,{useEffect,useRef,useState} from 'react';
import './galaxy-sweeper-entrance.css';
import GiftAudio from './GiftAudio';
import {boostEntranceVideo} from './effect-audio.mjs';
import {videoSafetyTimeoutMs} from './chroma-key-video.mjs';
import {createGalaxySweeperMatte} from './galaxy-sweeper-matte.mjs';
import {isGalaxyWingFilm,applyGalaxyWingFilmMatte} from './galaxy-wing-film-matte.mjs';

export const galaxySweeperId='276d8637-a061-4a16-93cf-7dd037ac6c5d';

const duration=7200;
const playbackRate=1;

export default function GalaxySweeperEntrance({media,muted,onDone,inRoom=false}){
  const canvasRef=useRef(null),videoRef=useRef(null),soundRef=useRef(null),glowRef=useRef(null),done=useRef(onDone);
  const [fallback,setFallback]=useState(false),[startedAt,setStartedAt]=useState(null);
  done.current=onDone;
  useEffect(()=>{
    const canvas=canvasRef.current,video=videoRef.current;
    const removeMatte=createGalaxySweeperMatte();
    const wingFilm=isGalaxyWingFilm(media.video);
    const overlay=canvas.parentElement;
    const glow=glowRef.current,glowOverlay=glow?.parentElement;
    const useScreen=wingFilm&&glow&&globalThis.CSS?.supports('mix-blend-mode','screen');
    const glowOutput=useScreen?glow.getContext('2d'):null;
    let glowFrame;
    setFallback(false);setStartedAt(null);
    const micStage=inRoom?overlay.parentElement?.querySelector('[data-testid="room-mic-stage"]'):null;
    function position(){
      if(!micStage)return;
      const room=overlay.getBoundingClientRect(),stage=micStage.getBoundingClientRect();
      if(room.height>0&&stage.height>0){
        const center=Math.min(room.height*.55,Math.max(room.height*.25,stage.bottom-room.top))+'px';
        overlay.style.setProperty('--galaxy-center',center);
        glowOverlay?.style.setProperty('--galaxy-center',center);
      }
    }
    const observer=micStage&&typeof ResizeObserver!=='undefined'?new ResizeObserver(position):null;
    observer?.observe(micStage);
    if(observer)observer.observe(overlay);
    position();
    const output=canvas.getContext('2d',{willReadFrequently:true});
    const sound=soundRef.current;
    const audioElement=sound||video;
    // Reuse Clipi's already-unlocked effect audio with safe gain/limiting.
    // Native audio stays at full volume when WebAudio is not available.
    if(audioElement)audioElement.volume=1;
    const releaseBoost=wingFilm&&audioElement?boostEntranceVideo(audioElement):()=>{};
    let active=true,raf=0,frameCallback=0,lastTime=-1,started=false,showingImage=false,animationTimer;
    let poster,loadingTimer;
    const finish=()=>{
      if(!active)return;
      active=false;
      observer?.disconnect();
      cancelAnimationFrame(raf);
      if(frameCallback)video?.cancelVideoFrameCallback?.(frameCallback);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      video?.pause();
      sound?.pause();
      releaseBoost();
      done.current();
    };
    if(!output){observer?.disconnect();finish();return;}
    delete canvas.dataset.ready;
    if(glow)delete glow.dataset.ready;
    loadingTimer=setTimeout(showPoster,wingFilm?10000:4000);
    const startAnimation=(durationMs=duration)=>{
      if(started)return;
      started=true;
      clearTimeout(loadingTimer);
      canvas.dataset.ready='true';
      canvas.dataset.mode=showingImage?'poster':'film';
      position();
      canvas.style.animationDuration=durationMs+'ms';
      animationTimer=setTimeout(finish,videoSafetyTimeoutMs(durationMs,duration));
      if(glowOutput&&!showingImage){glow.dataset.ready='true';glow.dataset.mode='film';}
      setStartedAt(performance.now()-(showingImage?0:(video?.currentTime||0)*1000));
      if(sound&&!sound.muted){
        if(video&&Number.isFinite(sound.duration))sound.currentTime=Math.min(video.currentTime,sound.duration);
        void sound.play().catch(error=>{if(active&&error.name==='NotAllowedError')setFallback(true);});
      }
    };
    function draw(source,mediaTime=video?.currentTime||0){
      const width=source.videoWidth||source.naturalWidth;
      const height=source.videoHeight||source.naturalHeight;
      if(!width||!height)return false;
      const scale=Math.min(1,(wingFilm&&source===video?720:960)/Math.max(width,height));
      const frameWidth=Math.max(1,Math.round(width*scale));
      const frameHeight=Math.max(1,Math.round(height*scale));
      if(canvas.width!==frameWidth||canvas.height!==frameHeight){
        canvas.width=frameWidth;
        canvas.height=frameHeight;
      }
      if(glowOutput&&(glow.width!==frameWidth||glow.height!==frameHeight)){
        glow.width=frameWidth;glow.height=frameHeight;glowFrame=null;
      }
      try{
        output.clearRect(0,0,frameWidth,frameHeight);
        output.drawImage(source,0,0,frameWidth,frameHeight);
        const frame=output.getImageData(0,0,frameWidth,frameHeight);
        if(wingFilm&&source===video){
          if(glowOutput){
            glowFrame??=glowOutput.createImageData(frameWidth,frameHeight);
            applyGalaxyWingFilmMatte(frame.data,frameWidth,frameHeight,mediaTime,glowFrame.data);
            glowOutput.putImageData(glowFrame,0,0);
          }else applyGalaxyWingFilmMatte(frame.data,frameWidth,frameHeight,mediaTime);
        }
        else removeMatte(frame.data,frameWidth,frameHeight);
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
      if(glow)delete glow.dataset.ready;
      video?.pause();
      if(!media.image){finish();return;}
      poster=new Image();
      poster.crossOrigin='anonymous';
      poster.onload=()=>{
        if(!active)return;
        if(draw(poster))startAnimation(duration);
        else finish();
      };
      poster.onerror=finish;
      poster.src=media.image;
    }
    function drawVideoFrame(mediaTime){
      if(!active||showingImage||video.paused||video.readyState<2||!video.videoWidth)return;
      if(!draw(video,mediaTime)){
        if(!wingFilm){showPoster();return;}
        // A transient canvas problem must not interrupt the original soundtrack.
        if(!started)startAnimation(Number.isFinite(video.duration)?video.duration*1000:duration);
        return;
      }
      startAnimation(Number.isFinite(video.duration)&&video.duration>0?video.duration*1000/playbackRate:duration);
    }
    function render(){
      if(!active||showingImage)return;
      if(video.currentTime-lastTime>=1/30){
        lastTime=video.currentTime;drawVideoFrame(video.currentTime);
      }
      if(active)raf=requestAnimationFrame(render);
    }
    function renderDecodedFrame(_now,metadata){
      if(!active||showingImage)return;
      drawVideoFrame(metadata.mediaTime);
      if(active&&!showingImage)frameCallback=video.requestVideoFrameCallback(renderDecodedFrame);
    }
    function play(){
      video.playbackRate=playbackRate;
      void video.play().catch(async()=>{
        if(!active)return;
        if(!video.muted&&!sound)setFallback(true);
        video.muted=true;
        try{await video.play();}catch{showPoster();}
      });
    }
    if(video){
      video.addEventListener('canplay',play,{once:true});
      video.addEventListener('ended',finish);
      video.addEventListener('error',showPoster);
      if(video.readyState>=2)play();
      if(video.requestVideoFrameCallback)frameCallback=video.requestVideoFrameCallback(renderDecodedFrame);
      else raf=requestAnimationFrame(render);
    }else showPoster();
    return()=>{
      active=false;
      observer?.disconnect();
      cancelAnimationFrame(raf);
      if(frameCallback)video?.cancelVideoFrameCallback?.(frameCallback);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      video?.removeEventListener('canplay',play);
      video?.removeEventListener('ended',finish);
      video?.removeEventListener('error',showPoster);
      video?.pause();
      sound?.pause();
      releaseBoost();
      if(poster){poster.onload=null;poster.onerror=null;}
    };
  },[media.video,media.image,media.audio,inRoom]);
  return <>
    {isGalaxyWingFilm(media.video)&&<div className="clipi-galaxy-entrance clipi-galaxy-light" aria-hidden="true"><canvas ref={glowRef} className="clipi-galaxy-ship"/></div>}
    <div className="clipi-galaxy-entrance" data-in-room={inRoom?"true":undefined} aria-hidden="true">
    <canvas ref={canvasRef} className="clipi-galaxy-ship" data-testid="galaxy-sweeper-canvas"/>
    {media.video&&<video ref={videoRef} crossOrigin="anonymous" src={media.video} preload="auto" muted={muted||Boolean(media.audio)||fallback} playsInline loop={false} className="clipi-galaxy-video" style={{opacity:0}}/>}
    {media.audio&&<audio ref={soundRef} crossOrigin="anonymous" src={media.audio} preload="auto" muted={muted||fallback}/>}
    {fallback&&!muted&&startedAt!==null&&<GiftAudio source={media.audio||media.video} startedAt={startedAt} volume={1}/>}
  </div></>;
}

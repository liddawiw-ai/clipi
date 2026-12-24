import React,{useEffect,useRef,useState} from 'react';
import './galaxy-sweeper-entrance.css';
import GiftAudio from './GiftAudio';
import {unlockEffectsAudio} from './effect-audio.mjs';
import {galaxyAudioSourcePolicy} from './galaxy-wing-audio.mjs';
import GalaxyWingAudioFallback from './GalaxyWingAudioFallback';
import {ui} from './interface-language.mjs';
import {videoSafetyTimeoutMs} from './chroma-key-video.mjs';
import {createGalaxySweeperMatte} from './galaxy-sweeper-matte.mjs';
import {isGalaxyWingFilm,applyGalaxyWingFilmMatte} from './galaxy-wing-film-matte.mjs';
import {galaxyWingFilmDurationMs,createGalaxyFilmProgressTracker} from './galaxy-film-playback.mjs';

export const galaxySweeperId='276d8637-a061-4a16-93cf-7dd037ac6c5d';

const duration=7200;
const playbackRate=1;

export default function GalaxySweeperEntrance({media,muted,onDone,inRoom=false}){
  const canvasRef=useRef(null),videoRef=useRef(null),soundRef=useRef(null),glowRef=useRef(null),done=useRef(onDone);
  const [fallback,setFallback]=useState(false),[startedAt,setStartedAt]=useState(null);
  const [fallbackAudible,setFallbackAudible]=useState(false);
  const fallbackController=useRef(null),mutedRef=useRef(muted);
  mutedRef.current=muted;
  const exactWingFilm=isGalaxyWingFilm(media.video);
  const audioPolicy=galaxyAudioSourcePolicy(exactWingFilm,media.audio,muted,fallback);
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
    setFallback(false);setFallbackAudible(false);setStartedAt(null);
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
    // Read from a separate canvas. If an iOS decoder temporarily supplies an
    // empty frame or drawImage throws, never clear the displayed last good frame.
    const sourceCanvas=document.createElement('canvas');
    const sourceContext=sourceCanvas.getContext('2d',{willReadFrequently:true});
    const sound=soundRef.current;
    const audioElement=sound||video;
    // Do not attach the original film to createMediaElementSource: Pi WebView
    // can interrupt the shared effects context while LiveKit uses its mic.
    // Native AAC is already normalized, peaks at -0.1 dB, and must stay on
    // the native media path. A stale separate-media field cannot mute it.
    if(audioElement)audioElement.volume=1;
    let active=true,raf=0,frameCallback=0,lastTime=-1,started=false,showingImage=false,animationTimer;
    let poster,loadingTimer,progressTimer,lastNativeFrame=-Infinity;
    const trackProgress=createGalaxyFilmProgressTracker(performance.now());
    const finish=()=>{
      if(!active)return;
      active=false;
      observer?.disconnect();
      cancelAnimationFrame(raf);
      if(frameCallback)video?.cancelVideoFrameCallback?.(frameCallback);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      clearInterval(progressTimer);
      video?.pause();
      sound?.pause();
      fallbackController.current?.dispose();
      done.current();
    };
    if(!output||!sourceContext){observer?.disconnect();finish();return;}
    delete canvas.dataset.ready;
    delete canvas.dataset.mediaTime;
    if(glow)delete glow.dataset.ready;
    loadingTimer=setTimeout(()=>{
      if(!wingFilm||!video||video.currentTime<.1)showPoster();
    },wingFilm?10000:4000);
    if(wingFilm&&video)progressTimer=setInterval(()=>{
      if(!active||showingImage)return;
      const state=trackProgress(video,performance.now());
      if(state==='ended')finish();
      else if(state==='stalled'){
        if(started)finish();else showPoster();
      }
    },500);
    const startAnimation=(durationMs=duration)=>{
      if(started)return;
      started=true;
      clearTimeout(loadingTimer);
      canvas.dataset.ready='true';
      canvas.dataset.mode=showingImage?'poster':'film';
      position();
      canvas.style.animationDuration=durationMs+'ms';
      // The exact film ends by media progress, not a guessed seven-second
      // timeout or wall time that continues while the video is buffering.
      if(!wingFilm||showingImage)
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
      if(sourceCanvas.width!==frameWidth||sourceCanvas.height!==frameHeight){
        sourceCanvas.width=frameWidth;
        sourceCanvas.height=frameHeight;
      }
      try{
        sourceContext.clearRect(0,0,frameWidth,frameHeight);
        sourceContext.drawImage(source,0,0,frameWidth,frameHeight);
        const frame=sourceContext.getImageData(0,0,frameWidth,frameHeight);
        if(wingFilm&&source===video){
          if(glowOutput&&(!glowFrame||glowFrame.width!==frameWidth||glowFrame.height!==frameHeight))
            glowFrame=glowOutput.createImageData(frameWidth,frameHeight);
          const result=applyGalaxyWingFilmMatte(frame.data,frameWidth,frameHeight,mediaTime,glowOutput?glowFrame.data:undefined);
          if(result&&!result.valid)return false;
        }else removeMatte(frame.data,frameWidth,frameHeight);
        // Only resize or update the public canvas after a frame is validated.
        if(canvas.width!==frameWidth||canvas.height!==frameHeight){
          canvas.width=frameWidth;
          canvas.height=frameHeight;
        }
        output.putImageData(frame,0,0);
        if(glowOutput&&glowFrame&&wingFilm&&source===video){
          if(glow.width!==frameWidth||glow.height!==frameHeight){
            glow.width=frameWidth;
            glow.height=frameHeight;
          }
          glowOutput.putImageData(glowFrame,0,0);
        }
        return true;
      }catch{return false;}
    }
    function showPoster(){
      if(!active||showingImage)return;
      showingImage=true;
      clearInterval(progressTimer);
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
      if(!active||showingImage||video.paused||video.readyState<2||!video.videoWidth)return false;
      if(!draw(video,mediaTime)){
        if(!wingFilm)showPoster();
        // Never replace a valid hull frame with a blank decoder surface or
        // interrupt the original video/audio on a transient canvas failure.
        return false;
      }
      lastTime=mediaTime;
      // Allows a local playback acceptance check to distinguish the audio
      // playhead from the last decoded frame actually painted on screen.
      canvas.dataset.mediaTime=String(mediaTime);
      startAnimation(Number.isFinite(video.duration)&&video.duration>0?video.duration*1000/playbackRate:wingFilm?galaxyWingFilmDurationMs:duration);
      return true;
    }
    function render(now){
      if(!active||showingImage)return;
      // Some WebViews stop delivering video frame callbacks for hidden
      // source elements. Keep a throttled playhead-driven backup in Pi.
      if((!video.requestVideoFrameCallback||now-lastNativeFrame>180)&&
        (lastTime<0||video.currentTime-lastTime>=1/30)){
        drawVideoFrame(wingFilm?Math.floor(video.currentTime*24+0.001)/24:video.currentTime);
      }
      if(active)raf=requestAnimationFrame(render);
    }
    function renderDecodedFrame(now,metadata){
      if(!active||showingImage)return;
      if(drawVideoFrame(metadata.mediaTime))lastNativeFrame=now;
      if(active&&!showingImage)frameCallback=video.requestVideoFrameCallback(renderDecodedFrame);
    }
    function play(){
      video.playbackRate=playbackRate;
      void video.play().catch(async()=>{
        if(!active)return;
        if(wingFilm){
          if(!mutedRef.current)setFallback(true);
        }else if(!video.muted&&!sound)setFallback(true);
        video.muted=true;
        try{await video.play();}catch{showPoster();}
      });
    }
    function onVideoError(){
      // An actual media error is terminal; don't replace a moving film with
      // a seven-second static animation midway through it.
      if(wingFilm&&started)finish();else showPoster();
    }
    if(video){
      video.addEventListener('canplay',play,{once:true});
      video.addEventListener('ended',finish);
      video.addEventListener('error',onVideoError);
      if(video.readyState>=2)play();
      if(video.requestVideoFrameCallback)frameCallback=video.requestVideoFrameCallback(renderDecodedFrame);
      if(wingFilm||!video.requestVideoFrameCallback)raf=requestAnimationFrame(render);
    }else showPoster();
    return()=>{
      active=false;
      observer?.disconnect();
      cancelAnimationFrame(raf);
      if(frameCallback)video?.cancelVideoFrameCallback?.(frameCallback);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      clearInterval(progressTimer);
      video?.removeEventListener('canplay',play);
      video?.removeEventListener('ended',finish);
      video?.removeEventListener('error',onVideoError);
      video?.pause();
      sound?.pause();
      fallbackController.current?.dispose();
      if(poster){poster.onload=null;poster.onerror=null;}
    };
  },[media.video,media.image,media.audio,inRoom]);
  function enableOriginalAudio(){
    if(mutedRef.current||!exactWingFilm)return;
    const video=videoRef.current;
    if(!video)return;
    // Try the native path on this deliberate gesture. Ensure the alternate
    // buffer is stopped first, so the original soundtrack never doubles.
    fallbackController.current?.dispose();
    setFallback(false);setFallbackAudible(false);
    unlockEffectsAudio();
    video.muted=false;
    video.volume=1;
    void video.play().catch(()=>{
      if(videoRef.current!==video||mutedRef.current)return;
      video.muted=true;setFallback(true);
      void video.play().catch(()=>{});
    });
  }
  return <>
    {exactWingFilm&&<div className="clipi-galaxy-entrance clipi-galaxy-light" aria-hidden="true"><canvas ref={glowRef} className="clipi-galaxy-ship"/></div>}
    <div className="clipi-galaxy-entrance" data-in-room={inRoom?"true":undefined} aria-hidden={exactWingFilm&&fallback&&!muted&&!fallbackAudible?undefined:true}>
    <canvas ref={canvasRef} className="clipi-galaxy-ship" data-testid="galaxy-sweeper-canvas" aria-hidden="true"/>
    {media.video&&<video ref={videoRef} crossOrigin="anonymous" src={media.video} preload="auto" muted={audioPolicy.videoMuted} playsInline loop={false} className="clipi-galaxy-video" style={{opacity:0}} aria-hidden="true"/>}
    {audioPolicy.useSeparate&&<audio ref={soundRef} crossOrigin="anonymous" src={media.audio} preload="auto" muted={muted||fallback}/>}
    {exactWingFilm&&fallback&&!muted&&<GalaxyWingAudioFallback videoRef={videoRef} onAudible={setFallbackAudible} controllerRef={fallbackController}/>}
    {exactWingFilm&&fallback&&!muted&&!fallbackAudible&&<button type="button" className="clipi-galaxy-enable-audio" onClick={enableOriginalAudio}>{ui('تشغيل الصوت')}</button>}
    {!exactWingFilm&&fallback&&!muted&&startedAt!==null&&<GiftAudio source={media.audio||media.video} startedAt={startedAt} volume={1}/>}
  </div></>;
}

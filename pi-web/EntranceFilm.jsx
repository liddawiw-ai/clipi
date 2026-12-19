import React,{useEffect,useImperativeHandle,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import EntranceRibbon from './EntranceRibbon';
import {boostEntranceVideo,unlockEffectsAudio} from './effect-audio.mjs';
import {ui} from './interface-language.mjs';
import {paintEntranceMatte} from './entrance-matte.mjs';
import {recordedEntranceMediaPath} from '../worker/android-entrance-catalog.mjs';
import {playVideoEffectSound} from './uploaded-gift-playback.mjs';

export default function EntranceFilm({scene,ride,inRoom=false,muted=false,name,ribbon,avatar,host,gift,onEnd,onFailure,previewPlayer,retry=false}){
 const video=useRef(null),canvas=useRef(null),sound=useRef(null);
 const fullScreenFilm=scene.fullScreen||scene.recording?.fullScreen;
 const fullScreen=inRoom&&Boolean(fullScreenFilm);
 const ambient=inRoom&&scene.recording?.ambient;
 const roomMatte=inRoom&&scene.roomMatte;
 const [usePortrait]=useState(()=>fullScreen&&Boolean(scene.portraitFilm)&&window.matchMedia('(max-aspect-ratio: 4/3)').matches);
 const source=usePortrait?scene.portraitFilm:scene.film;
 const matte=Boolean(scene.recording&&!fullScreenFilm);
 const startupLimit=scene.startupMs??(inRoom?1800:4800);
 const retryStalls=Boolean(scene.backupVideo);
 const [playing,setPlaying]=useState(false),[locked,setLocked]=useState(false);
 const callbacks=useRef({onEnd,onFailure});
 const fallbackSound=scene.fallback?.sound??(scene.recording?.id?recordedEntranceMediaPath(scene.recording.id+'.mp3'):null);
 useEffect(()=>{
  if(!inRoom)return boostEntranceVideo(video.current);
  const playback=playVideoEffectSound(video.current,setLocked,{kind:gift?'gift':'entrance',fallbackSource:fallbackSound});
  sound.current=playback;
  return ()=>{playback.dispose();sound.current=null;};
 },[inRoom,gift,source,fallbackSound]);
 useEffect(()=>sound.current?.setMuted(muted),[inRoom,gift,source,fallbackSound,muted]);
 callbacks.current={onEnd,onFailure};
 const finished=useRef(false);
 const finish=success=>{
  if(finished.current)return;
  finished.current=true;
  (success?callbacks.current.onEnd:callbacks.current.onFailure)();
 };
 useEffect(()=>{
  const element=video.current;
  let deadline,stall;
  const hide=()=>{if(document.hidden)finish(true);};
  const onPlaying=()=>{
   clearTimeout(stall);stall=undefined;
   if(!deadline)deadline=setTimeout(()=>finish(true),scene.duration+5200);
  };
  const onWaiting=()=>{
   if(retryStalls&&deadline&&!stall)stall=setTimeout(()=>finish(false),startupLimit);
  };
  document.addEventListener('visibilitychange',hide);
  element.addEventListener('playing',onPlaying);
  element.addEventListener('waiting',onWaiting);
  if(!element.paused&&element.readyState>=3)onPlaying();
  const startup=setTimeout(()=>{if(element.currentTime<.1)finish(false);},startupLimit);
  return ()=>{
   clearTimeout(startup);clearTimeout(deadline);clearTimeout(stall);
   document.removeEventListener('visibilitychange',hide);
   element.removeEventListener('playing',onPlaying);
   element.removeEventListener('waiting',onWaiting);
   element.pause();
  };
 },[source,scene.duration,retryStalls,startupLimit]);
 useEffect(()=>{
  if(!matte||!canvas.current)return;
  return paintEntranceMatte(video.current,canvas.current,()=>finish(false));
 },[source,matte]);
 async function begin(){
  const element=video.current;
  if(!element||document.hidden){finish(true);return;}
  element.muted=inRoom||muted;
  try{
   // In the store this call runs within the tap that opened the preview.
   await element.play();
   if(!inRoom&&video.current===element)setLocked(false);
  }catch(error){
   if(video.current!==element||error.name==='AbortError')return;
   if(error.name!=='NotAllowedError'){finish(false);return;}
   element.muted=true;if(!inRoom)setLocked(!muted);
   try{await element.play();}catch{if(video.current===element)finish(false);}
  }
 }
 useImperativeHandle(previewPlayer,()=>begin);
 useEffect(()=>{
  if(inRoom||!previewPlayer||retry)void begin();
 },[inRoom,inRoom?false:muted,source,previewPlayer,retry]);
 function enable(){
  if(inRoom){sound.current?.retry();return;}
  unlockEffectsAudio();
  const element=video.current;
  element.muted=false;
  void element.play().then(()=>setLocked(false),()=>{element.muted=true;});
 }
 const entrance=<div className={'clipi-entry-stage'+(roomMatte?' clipi-entry-fullscreen clipi-entry-gift-matte':ambient?' clipi-entry-fullscreen clipi-entry-ambient-room':fullScreen?' clipi-entry-fullscreen':inRoom?' clipi-entry-in-room':previewPlayer?' clipi-entry-preview':'')}
  data-ride={ride} data-playing={playing||undefined} style={{'--entry-duration':scene.duration+'ms'}}>
  {ambient&&playing&&<div className="clipi-entry-ambient-glow" style={{backgroundImage:'url('+ambient+')'}} aria-hidden="true"/>}
  <video ref={video} src={source} className={'clipi-entry-film'+(scene.fitAspect?' clipi-entry-film-fit':'')+(!matte&&playing?' is-playing':'')}
   style={scene.fitAspect?{'--entry-film-aspect':scene.fitAspect}:undefined}
   muted={inRoom||muted} playsInline preload="auto" disablePictureInPicture aria-hidden="true"
   onPlaying={()=>setPlaying(true)} onEnded={()=>finish(true)} onError={()=>finish(false)}/>
  {matte&&<canvas ref={canvas} className="clipi-entry-film clipi-entry-matte is-playing" aria-hidden="true"/>}
  {name&&(!scene.showRibbonOnPlayback||playing)&&<EntranceRibbon gift={gift} name={name} sku={ribbon} avatar={avatar} role={host?'صاحب الغرفة':null}/>}
  {locked&&playing&&!muted&&<button className="clipi-entry-enable" type="button" onClick={enable}>{ui('تشغيل الصوت')}</button>}
 </div>;
 return fullScreen||ambient||roomMatte?createPortal(entrance,document.body):entrance;
}

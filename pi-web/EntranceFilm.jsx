import React,{useEffect,useImperativeHandle,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import EntranceRibbon from './EntranceRibbon';
import {unlockEffectsAudio} from './effect-audio.mjs';
import {ui} from './interface-language.mjs';
import {paintEntranceMatte} from './entrance-matte.mjs';

export default function EntranceFilm({scene,ride,inRoom=false,muted=false,name,ribbon,avatar,host,onEnd,onFailure,previewPlayer}){
 const video=useRef(null),canvas=useRef(null);
 const fullScreenFilm=scene.fullScreen||scene.recording?.fullScreen;
 const fullScreen=inRoom&&Boolean(fullScreenFilm);
 const fitAspect=fullScreen?scene.fitAspect:null;
 const matte=Boolean(scene.recording&&!fullScreenFilm);
 const startupLimit=inRoom?1800:4800;
 const [playing,setPlaying]=useState(false),[locked,setLocked]=useState(false);
 const callbacks=useRef({onEnd,onFailure});
 callbacks.current={onEnd,onFailure};
 const finished=useRef(false);
 const finish=success=>{
  if(finished.current)return;
  finished.current=true;
  (success?callbacks.current.onEnd:callbacks.current.onFailure)();
 };
 useEffect(()=>{
  const element=video.current;
  const hide=()=>{if(document.hidden)finish(true);};
  document.addEventListener('visibilitychange',hide);
  const startup=setTimeout(()=>{if(element.currentTime<.1)finish(false);},startupLimit);
  const deadline=setTimeout(()=>finish(true),scene.duration+5200);
  return ()=>{
   clearTimeout(startup);clearTimeout(deadline);
   document.removeEventListener('visibilitychange',hide);
   element.pause();
  };
 },[scene.film,scene.duration,startupLimit]);
 useEffect(()=>{
  if(!matte||!canvas.current)return;
  return paintEntranceMatte(video.current,canvas.current,()=>finish(false));
 },[scene.film,matte]);
 async function begin(){
  const element=video.current;
  if(!element||document.hidden){finish(true);return;}
  element.muted=muted;
  try{
   // In the store this call runs within the tap that opened the preview.
   await element.play();
   if(video.current===element)setLocked(false);
  }catch(error){
   if(video.current!==element||error.name==='AbortError')return;
   if(error.name!=='NotAllowedError'){finish(false);return;}
   element.muted=true;setLocked(!muted);
   try{await element.play();}catch{if(video.current===element)finish(false);}
  }
 }
 useImperativeHandle(previewPlayer,()=>begin);
 useEffect(()=>{
  if(!previewPlayer)void begin();
 },[muted,scene.film,previewPlayer]);
 function enable(){
  unlockEffectsAudio();
  const element=video.current;
  element.muted=false;
  void element.play().then(()=>setLocked(false),()=>{element.muted=true;});
 }
 const entrance=<div className={'clipi-entry-stage'+(fullScreen?' clipi-entry-fullscreen':inRoom?' clipi-entry-in-room':previewPlayer?' clipi-entry-preview':'')}
  data-ride={ride} data-playing={playing||undefined} style={{'--entry-duration':scene.duration+'ms'}}>
  <video ref={video} src={scene.film} className={'clipi-entry-film'+(fitAspect?' clipi-entry-film-fit':'')+(!matte&&playing?' is-playing':'')}
   style={fitAspect?{'--entry-film-aspect':fitAspect}:undefined}
   playsInline preload="auto" disablePictureInPicture aria-hidden="true"
   onPlaying={()=>setPlaying(true)} onEnded={()=>finish(true)} onError={()=>finish(false)}/>
  {matte&&<canvas ref={canvas} className="clipi-entry-film clipi-entry-matte is-playing" aria-hidden="true"/>}
  {name&&<EntranceRibbon name={name} sku={ribbon} avatar={avatar} role={host?'صاحب الغرفة':null}/>}
  {locked&&playing&&!muted&&<button className="clipi-entry-enable" type="button" onClick={enable}>{ui('تشغيل الصوت')}</button>}
 </div>;
 return fullScreen?createPortal(entrance,document.body):entrance;
}

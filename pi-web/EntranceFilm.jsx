import React,{useEffect,useRef,useState} from 'react';
import EntranceRibbon from './EntranceRibbon';
import {unlockEffectsAudio} from './effect-audio.mjs';
import {ui} from './interface-language.mjs';

export default function EntranceFilm({scene,muted,name,ribbon,avatar,host,onEnd,onFailure}){
 const video=useRef(null);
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
  const startup=setTimeout(()=>{if(element.currentTime<.1)finish(false);},4800);
  const deadline=setTimeout(()=>finish(true),scene.duration+5200);
  return ()=>{
   clearTimeout(startup);clearTimeout(deadline);
   document.removeEventListener('visibilitychange',hide);
   element.pause();
  };
 },[scene.film,scene.duration]);
 useEffect(()=>{
  const element=video.current;
  let active=true;
  async function begin(){
   if(document.hidden){finish(true);return;}
   element.muted=muted;
   try{await element.play();if(active)setLocked(false);}
   catch(error){
    if(!active)return;
    if(error.name!=='NotAllowedError'){finish(false);return;}
    element.muted=true;setLocked(!muted);
    try{await element.play();}catch{if(active)finish(false);}
   }
  }
  void begin();
  return ()=>{active=false;};
 },[muted,scene.film]);
 function enable(){
  unlockEffectsAudio();
  const element=video.current;
  element.muted=false;
  void element.play().then(()=>setLocked(false),()=>{element.muted=true;});
 }
 return <div className="clipi-entry-stage" data-playing={playing||undefined} style={{'--entry-duration':scene.duration+'ms'}}>
  <video ref={video} src={scene.film} className={'clipi-entry-film'+(playing?' is-playing':'')}
   playsInline preload="auto" disablePictureInPicture aria-hidden="true"
   onPlaying={()=>setPlaying(true)} onEnded={()=>finish(true)} onError={()=>finish(false)}/>
  {name&&<EntranceRibbon name={name} sku={ribbon} avatar={avatar} role={host?'صاحب الغرفة':null}/>}
  {locked&&playing&&!muted&&<button className="clipi-entry-enable" type="button" onClick={enable}>{ui('تشغيل الصوت')}</button>}
 </div>;
}

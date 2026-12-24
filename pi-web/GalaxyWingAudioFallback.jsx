import {useEffect} from 'react';
import {effectsContext} from './effect-audio.mjs';
import {createGalaxyAudioFallback} from './galaxy-wing-audio.mjs';

export default function GalaxyWingAudioFallback({videoRef,onAudible,controllerRef}){
  useEffect(()=>{
    const video=videoRef.current;
    if(!video)return;
    const controller=createGalaxyAudioFallback({video,contextProvider:effectsContext,onAudible});
    controllerRef.current=controller;
    const resume=()=>{void controller.play();};
    const pause=()=>controller.stop();
    for(const event of ['playing','seeked','canplay'])video.addEventListener(event,resume);
    for(const event of ['waiting','pause','seeking','ended'])video.addEventListener(event,pause);
    window.addEventListener('clipi-effects-ready',resume);
    resume();
    return ()=>{
      for(const event of ['playing','seeked','canplay'])video.removeEventListener(event,resume);
      for(const event of ['waiting','pause','seeking','ended'])video.removeEventListener(event,pause);
      window.removeEventListener('clipi-effects-ready',resume);
      if(controllerRef.current===controller)controllerRef.current=null;
      controller.dispose();
    };
  },[videoRef,onAudible,controllerRef]);
  return null;
}

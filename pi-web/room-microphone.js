import {useCallback,useEffect,useRef,useState} from 'react';
import {monitorMicrophone} from './microphone-recovery.mjs';

export function useMicrophoneRecovery({participant,source,enabled,shouldPublish=enabled,canRestore=false}){
 const [ready,setReady]=useState(false);
 const control=useRef(null);
 const permitted=useRef(shouldPublish);
 permitted.current=shouldPublish;
 useEffect(()=>{
  setReady(false);
  if(!shouldPublish||!participant)return;
  const monitor=monitorMicrophone({
   participant,source,onReady:setReady,
   foreground:()=>permitted.current&&!document.hidden,
   publish:()=>canRestore&&permitted.current?participant.setMicrophoneEnabled(true):undefined,
  });
  control.current=monitor;
  document.addEventListener('visibilitychange',monitor.refresh);
  window.addEventListener('pageshow',monitor.refresh);
  return ()=>{
   document.removeEventListener('visibilitychange',monitor.refresh);
   window.removeEventListener('pageshow',monitor.refresh);
   monitor.stop();control.current=null;
  };
 },[canRestore,participant,source,shouldPublish]);
 return [enabled&&ready,useCallback(()=>control.current?.retry(),[])];
}

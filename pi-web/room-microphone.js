import {useCallback,useEffect,useRef,useState} from 'react';
import {monitorMicrophone} from './microphone-recovery.mjs';

export function useCaptureRecovery({participant,source,enabled,shouldPublish=enabled,canRestore=false,publish}){
 const [ready,setReady]=useState(false);
 const control=useRef(null);
 const permitted=useRef(shouldPublish);
 const publishCapture=useRef(publish);
 permitted.current=shouldPublish;
 publishCapture.current=publish;
 useEffect(()=>{
  setReady(false);
  if(!shouldPublish||!participant)return;
  const monitor=monitorMicrophone({
   participant,source,onReady:setReady,
   foreground:()=>permitted.current&&!document.hidden,
   publish:()=>{if(canRestore&&permitted.current)return publishCapture.current?.();},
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

import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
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
   foreground:()=>permitted.current&&AppState.currentState!=='background'&&AppState.currentState!=='inactive',
   publish:()=>canRestore&&permitted.current?participant.setMicrophoneEnabled(true):undefined,
  });
  control.current=monitor;
  const subscription=AppState.addEventListener('change',monitor.refresh);
  return ()=>{subscription.remove();monitor.stop();control.current=null;};
 },[canRestore,participant,source,shouldPublish]);
 return [enabled&&ready,useCallback(()=>control.current?.retry(()=>permitted.current?participant.setMicrophoneEnabled(true):undefined),[participant])];
}

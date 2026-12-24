import {useEffect,useRef,useState} from 'react';
import {AppState,NativeModules,PermissionsAndroid,Platform} from 'react-native';

// This module exists only in the separate future Android native binary.
// One visible user-opened room can own the service at a time.
let owner=null,commands=Promise.resolve();
const command=fn=>{commands=commands.then(fn).catch(()=>{});return commands;};
const native=()=>Platform.OS==='android'?NativeModules.ClipiLiveService:null;
export function useAndroidLiveForegroundService({connected,recovering,playback,camera,microphone}){
  const identity=useRef({}),latest=useRef({}),requestedNotifications=useRef(false);
  const lastMask=useRef(null),timer=useRef(null),generation=useRef(0),focusRetries=useRef(0);
  const [unavailable,setUnavailable]=useState(false);
  latest.current={connected,recovering,playback,camera,microphone};
  function cancelRetry(){clearTimeout(timer.current);timer.current=null;}
  function sync(){
    const id=identity.current,n=native(),epoch=++generation.current;
    cancelRetry();
    if(!n||owner!==id)return;
    void command(async()=>{
      if(owner!==id||epoch!==generation.current)return;
      const current=latest.current;
      if(current.recovering&&lastMask.current)return; // Keep native service through LiveKit transient reconnect.
      const mask=current.connected?Number(current.playback)+2*Number(current.camera)+4*Number(current.microphone):0;
      if(!mask){
        lastMask.current=null;await n.stop();return;
      }
      if(AppState.currentState!=='active')return; // never START in background
      if(lastMask.current===mask)return;
      try{
        if(Platform.Version>=33){
          const permission=PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
          if(!await PermissionsAndroid.check(permission)){
            if(!requestedNotifications.current&&AppState.currentState==='active'){
              requestedNotifications.current=true;
              await PermissionsAndroid.request(permission);
            }
            if(!await PermissionsAndroid.check(permission)){
              if(owner===id)setUnavailable(true);return;
            }
          }
        }
        if(owner!==id||epoch!==generation.current||AppState.currentState!=='active')return;
        await n.start(Boolean(mask&1),Boolean(mask&2),Boolean(mask&4));
        if(owner===id&&epoch===generation.current){lastMask.current=mask;focusRetries.current=0;setUnavailable(false);}
      }catch(error){
        if(owner!==id||epoch!==generation.current)return;
        setUnavailable(true);
        // A single bounded retry when a permission dialog dismisses or the
        // native activity does not yet have focus after explicitly opening it.
        if(error?.code==='NOT_VISIBLE'&&focusRetries.current<1&&AppState.currentState==='active'){
          focusRetries.current++;
          timer.current=setTimeout(sync,500);
        }
      }
    });
  }
  useEffect(()=>{
    const n=native();
    if(!n)return;
    const id=identity.current;owner=id;
    const app=AppState.addEventListener('change',state=>{if(state==='active'){focusRetries.current=0;sync();}});
    return ()=>{
      cancelRetry();generation.current++;app.remove();
      if(owner!==id)return;
      owner=null;lastMask.current=null;
      void command(()=>owner===null?n.stop():undefined);
    };
  },[]);
  useEffect(()=>{sync();},[connected,recovering,playback,camera,microphone]);
  return unavailable;
}

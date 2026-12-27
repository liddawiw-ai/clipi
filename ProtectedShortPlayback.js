import {useEffect,useMemo,useState} from 'react';
import {Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {randomUUID} from 'expo-crypto';

const protection=Platform.OS==='android'?requireOptionalNativeModule('ClipiShortProtection'):null;

// No protected decoder or soundtrack may mount before the OS restrictions
// are active. Each selected clip owns its own lease; stale async completions
// cannot unlock a newer selected protected clip.
export function useProtectedShortPlayback(clip,required){
  const [status,setStatus]=useState(null);
  const key=useMemo(()=>({}),[clip,required]);
  useEffect(()=>{
    if(!required)return;
    const lease=randomUUID();
    let cancelled=false;
    setStatus(null);
    if(!protection?.acquire||!protection?.release){
      setStatus({key,failed:true});
      return;
    }
    protection.acquire(lease).then(ok=>{
      if(!cancelled)setStatus({key,failed:ok!==true});
    }).catch(()=>{
      if(!cancelled)setStatus({key,failed:true});
    });
    return ()=>{
      cancelled=true;
      protection.release(lease).catch(()=>{});
    };
  },[key,required]);
  return {ready:!required||(status?.key===key&&!status.failed),failed:required&&status?.key===key&&status.failed===true};
}

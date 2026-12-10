import {shortBufferReady} from './short-playback.mjs';
import {ui as appText} from './interface-language.mjs';
import React, {useEffect, useLayoutEffect, useImperativeHandle, useRef, useState} from 'react';
import {AppState, Clipboard, Platform, Share, StyleSheet} from 'react-native';
import {VideoView, useVideoPlayer} from 'expo-video';
import {launchImageLibraryAsync} from 'expo-image-picker';
import * as FS from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import {Asset} from 'expo-asset';

export const nonce = () => Crypto.randomUUID();
export function Player(props) {
  return <ShortVideoPlayer key={props.source} {...props}/>;
}

function ShortVideoPlayer({source, clipId, playback, active = true, mountedSurface = true, muted = true, playerRef, onPlayingChange, onPlaybackError, fit = 'cover'}) {
  const bufferBeforePlay=Platform.OS==='android'&&!!clipId&&/^https?:/.test(source);
  const [rendered,setRendered]=useState(false),[playing,setPlaying]=useState(false);
  const player = useVideoPlayer(source, p => {
    p.loop = true;
    p.muted = true;
    p.volume = 0;
    p.bufferOptions = bufferBeforePlay
      ? {preferredForwardBufferDuration: 10, maxBufferBytes: 8 * 1024 * 1024, prioritizeTimeOverSizeThreshold: false}
      : {preferredForwardBufferDuration: 6, minBufferForPlayback: 0.5, maxBufferBytes: 6 * 1024 * 1024};
  });
  useImperativeHandle(playerRef, () => player, [player]);
  const audio=useRef(null), latest=useRef(null);
  latest.current={muted,onPlayingChange,onPlaybackError};
  useLayoutEffect(() => {
    let foreground=AppState.currentState!=='background'&&AppState.currentState!=='inactive';
    let refillTimer, waitingSince=null, hasPlayed=false;
    function clearRefill(){
      clearTimeout(refillTimer);
      refillTimer=undefined;
      waitingSince=null;
    }
    function stop(){
      clearRefill();
      player.muted=true;
      player.volume=0;
      player.pause();
    }
    function applyVolume(){
      const silent=!foreground||!playback.owns(control)||latest.current.muted;
      player.muted=silent;
      player.volume=silent?0:1;
    }
    const control={stop,start(){
      if(!foreground||!playback.owns(control)){stop();return;}
      if(!bufferBeforePlay){applyVolume();player.play();return;}
      if(player.status==='error'){clearRefill();return;}
      waitingSince??=Date.now();
      if(player.status!=='readyToPlay'||!shortBufferReady({
        buffered:player.bufferedPosition,position:player.currentTime,duration:player.duration,
        waited:Date.now()-waitingSince,target:hasPlayed?2.5:1.75
      })){
        if(refillTimer==null)refillTimer=setTimeout(()=>{
          refillTimer=undefined;
          control.start();
        },200);
        return;
      }
      clearRefill();
      hasPlayed=true;
      applyVolume();
      player.play();
    }};
    audio.current=applyVolume;
    const changed=player.addListener('playingChange',({isPlaying})=>{
      if(isPlaying&&(!foreground||!playback.owns(control))){stop();return;}
      setPlaying(isPlaying);latest.current.onPlayingChange?.(isPlaying);
    });
    const ready=player.addListener('statusChange',({status})=>{
      if(status==='error'){
        clearRefill();
        latest.current.onPlaybackError?.();
        return;
      }
      if(!playback.owns(control))return;
      if(status==='readyToPlay')control.start();
      else if(bufferBeforePlay&&status==='loading'){
        player.pause();
        control.start();
      }
    });
    const life=AppState.addEventListener('change',state=>{
      foreground=state==='active';
      if(foreground&&playback.owns(control))control.start();
      else stop();
    });
    stop();
    setPlaying(false);latest.current.onPlayingChange?.(false);
    const detach=active?playback.attach(clipId??source,control):null;
    return ()=>{
      clearRefill();
      changed.remove();ready.remove();life.remove();
      audio.current=null;
      detach?.();
    };
  },[active,player,playback,clipId,source,bufferBeforePlay]);
  useLayoutEffect(()=>{audio.current?.();},[muted]);
  if (!mountedSurface) return null;
  return <VideoView accessible={!!clipId} accessibilityLabel={clipId?appText('تشغيل الفيديو'):undefined} testID={clipId&&active&&rendered&&playing?'short-frame-'+clipId:undefined} onFirstFrameRender={()=>setRendered(true)} style={StyleSheet.absoluteFill} player={player} contentFit={fit} surfaceType="textureView" nativeControls={false}/>;
}
// Give the first feed clip a complete local file before creating the player.
export function useLocalFirstShort(source,enabled) {
  const [attempt,retry]=useState(0);
  const [result,setResult]=useState(null);
  useEffect(()=>{
    if(!enabled)return;
    let current=true, finished=false, timedOut=false, idleTimer;
    const path=FS.cacheDirectory+'clipi-first-'+nonce()+'.mp4';
    const erase=()=>FS.deleteAsync(path,{idempotent:true}).catch(()=>{});
    const url=source+'?playback=android';
    const download=FS.createDownloadResumable(url,path,{},({totalBytesWritten,totalBytesExpectedToWrite})=>{
      if(!current||timedOut)return;
      restartIdleTimer();
      if(totalBytesExpectedToWrite>0){
        const percent=Math.min(99,Math.floor(totalBytesWritten/totalBytesExpectedToWrite*100));
        setResult(previous=>previous?.percent===percent?previous:{source,attempt,percent});
      }
    });
    const timeout=()=>{
      if(finished||timedOut)return;
      timedOut=true;
      if(current)setResult({source,attempt,error:true});
      void download.cancelAsync().catch(()=>{}).then(erase);
    };
    function restartIdleTimer(){
      clearTimeout(idleTimer);
      idleTimer=setTimeout(timeout,25000);
    }
    restartIdleTimer();
    const deadline=setTimeout(timeout,150000);
    void (async()=>{
      try{
        const response=await download.downloadAsync();
        finished=true;
        if(!current||timedOut){await erase();return;}
        if(response?.status!==200)throw Error('Video download failed');
        const info=await FS.getInfoAsync(path);
        if(!current||timedOut)return;
        const expected=Number(Object.entries(response.headers??{})
          .find(([key])=>key.toLowerCase()==='content-length')?.[1]);
        if(!info.exists||!info.size||(expected>0&&info.size!==expected))throw Error('Incomplete video');
        setResult({source,attempt,uri:path});
      }catch{
        finished=true;
        await erase();
        if(current&&!timedOut)setResult({source,attempt,error:true});
      }finally{
        clearTimeout(idleTimer);
        clearTimeout(deadline);
      }
    })();
    return ()=>{
      current=false;
      clearTimeout(idleTimer);
      clearTimeout(deadline);
      if(finished)void erase();
      else if(!timedOut)void download.cancelAsync().catch(()=>{}).then(erase);
    };
  },[source,enabled,attempt]);
  const matching=result?.source===source&&result?.attempt===attempt?result:null;
  return {uri:enabled?matching?.uri:source,error:matching?.error,percent:matching?.percent,
    fail:()=>setResult({source,attempt,error:true}),retry:()=>retry(n=>n+1)};
}

export async function pickShort() {
  const result=await launchImageLibraryAsync({mediaTypes:['videos'],allowsEditing:false});
  if(result.canceled)return null;
  const file=result.assets[0];
  const bytes = file.fileSize ?? (await FS.getInfoAsync(file.uri).catch(() => null))?.size;
  if (bytes > 50 * 1024 * 1024) throw Error('اختر فيديو حجمه حتى ٥٠ ميغابايت');
  return {uri:file.uri,duration:file.duration>0?file.duration/1000:undefined,
    quickTime:file.mimeType==='video/quicktime'||/\.mov$/i.test(file.fileName||file.uri)};
}
export async function uploadFile(url,file,token) {
  const res=await FS.uploadAsync(url,file.uri,{httpMethod:'PUT',uploadType:FS.FileSystemUploadType.BINARY_CONTENT,headers:{Authorization:'Bearer '+token,'Content-Type':'video/mp4'}});
  if(res.status<200||res.status>=300){let msg;try{msg=JSON.parse(res.body).error}catch{}throw Error(msg||'تعذّر رفع الفيديو');}
}
export const releaseDraft=()=>{};
export function shortVideoUrl(endpoint,id) {
  return endpoint.replace(/\/+$/,'')+'/shorts/media/'+encodeURIComponent(id);
}
export const copyShortLink=url=>Clipboard.setString(url);
export const shareShort=url=>Share.share({message:url});
export async function saveShort(id,source,photo=false) {
  const ext=photo?'.jpg':'.mp4';
  const access=await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if(!access.granted)return;
  let local,temp;
  try{
    if(typeof source==='number'){
      const asset=await Asset.fromModule(source).downloadAsync();
      local=asset.localUri;
    }else{
      temp=FS.cacheDirectory+'clipi-'+nonce()+ext;
      const res=await FS.downloadAsync(source,temp);
      if(res.status!==200)throw Error('تعذّر تنزيل الفيديو');
      local=res.uri;
    }
    const data=await FS.readAsStringAsync(local,{encoding:FS.EncodingType.Base64});
    const dest=await FS.StorageAccessFramework.createFileAsync(access.directoryUri,'Clipi-'+id+ext,photo?'image/jpeg':'video/mp4');
    await FS.writeAsStringAsync(dest,data,{encoding:FS.EncodingType.Base64});
  }finally{if(temp)await FS.deleteAsync(temp,{idempotent:true});}
}

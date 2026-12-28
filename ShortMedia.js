import {ui as appText} from './interface-language.mjs';
import React, {useLayoutEffect, useImperativeHandle, useRef, useState} from 'react';
import {AppState, Clipboard, Platform, Share, StyleSheet} from 'react-native';
import {VideoView, useVideoPlayer} from 'expo-video';
import {launchImageLibraryAsync} from 'expo-image-picker';
import * as FS from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import {Asset} from 'expo-asset';
import {revisionQuery} from './short-editor-model.mjs';
import {sendVideoUpload} from './short-upload-progress.mjs';

export const nonce = () => Crypto.randomUUID();
export function Player(props) {
  return <ShortVideoPlayer key={typeof props.source==='string'?props.source:props.source?.uri} {...props}/>;
}

function ShortVideoPlayer({source, clipId, playback, active = true, mountedSurface = true, muted = true, playerRef, onPlayingChange, onPlaybackError, onFrame, fit = 'cover'}) {
  const [rendered,setRendered]=useState(false),[playing,setPlaying]=useState(false);
  const player = useVideoPlayer(source, p => {
    p.loop = true;
    p.muted = true;
    p.volume = 0;
    // ExoPlayer controls startup and rebuffering, including for preloaded clips.
    p.bufferOptions = {preferredForwardBufferDuration: 5, minBufferForPlayback: 0.35, maxBufferBytes: 4 * 1024 * 1024};
  });
  useImperativeHandle(playerRef, () => player, [player]);
  const audio=useRef(null), controlRef=useRef(null), latest=useRef(null);
  latest.current={active,muted,onPlayingChange,onPlaybackError};
  useLayoutEffect(() => {
    let foreground=AppState.currentState!=='background'&&AppState.currentState!=='inactive';
    function stop(){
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
      if(!latest.current.active||!foreground||!playback.owns(control)){stop();return;}
      if(player.status==='error'){latest.current.onPlaybackError?.();return;}
      applyVolume();
      player.play();
    }};
    audio.current=applyVolume;controlRef.current=control;
    const changed=player.addListener('playingChange',({isPlaying})=>{
      if(isPlaying&&(!foreground||!playback.owns(control))){stop();return;}
      setPlaying(isPlaying);latest.current.onPlayingChange?.(isPlaying);
    });
    const statusChanged=player.addListener('statusChange',({status})=>{
      if(status==='error')latest.current.onPlaybackError?.();
      // On cold start ExoPlayer can prepare the media after the first play
      // request. Reassert play only for its currently selected owner.
      else if(status==='readyToPlay'&&foreground&&playback.owns(control)&&!player.playing)control.start();
    });
    const life=AppState.addEventListener('change',state=>{
      foreground=state==='active';
      if(foreground&&playback.owns(control))control.start();
      else stop();
    });
    stop();
    setPlaying(false);latest.current.onPlayingChange?.(false);

    return ()=>{
      changed.remove();statusChanged.remove();life.remove();
      audio.current=null;controlRef.current=null;
      stop();
    };
  },[player,playback,clipId]);
  // Toggling visible/paused state transfers the existing decoder without
  // tearing down status listeners or losing buffers. Only active owners attach.
  useLayoutEffect(()=>{
    const control=controlRef.current;
    if(!control||!active)return;
    const detach=playback.attach(clipId??source,control);
    return ()=>{detach();};
  },[active,player,playback,clipId,source]);

  useLayoutEffect(()=>{audio.current?.();},[muted]);
  if (!mountedSurface) return null;
  return <VideoView accessible={!!clipId} accessibilityLabel={clipId?appText('تشغيل الفيديو'):undefined} testID={clipId&&active&&rendered&&playing?'short-frame-'+clipId:undefined} onFirstFrameRender={()=>{setRendered(true);onFrame?.();}} style={StyleSheet.absoluteFill} player={player} contentFit={fit} surfaceType="textureView" nativeControls={false}/>;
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
export async function uploadFile(url,file,token,onProgress) {
  return sendVideoUpload(FS,url,file,token,onProgress);
}
export const releaseDraft=()=>{};
export function shortStreamUrl(endpoint,id,revision) {
  return endpoint.replace(/\/+$/,'')+'/shorts/stream/'+encodeURIComponent(id)+'.m3u8'+revisionQuery(revision);
}
export function shortVideoUrl(endpoint,id,revision) {
  return endpoint.replace(/\/+$/,'')+'/shorts/media/'+encodeURIComponent(id)+revisionQuery(revision);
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
      if(!photo&&res.status===403)throw Error('تنزيل هذا الفيديو غير مسموح');
      if(res.status!==200)throw Error('تعذّر تنزيل الفيديو');
      local=res.uri;
    }
    const data=await FS.readAsStringAsync(local,{encoding:FS.EncodingType.Base64});
    const dest=await FS.StorageAccessFramework.createFileAsync(access.directoryUri,'Clipi-'+id+ext,photo?'image/jpeg':'video/mp4');
    await FS.writeAsStringAsync(dest,data,{encoding:FS.EncodingType.Base64});
  }finally{if(temp)await FS.deleteAsync(temp,{idempotent:true});}
}

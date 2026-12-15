import React,{useLayoutEffect,useImperativeHandle,useRef,useState} from 'react';
import {shortVideoDuration} from './short-upload-limits.mjs';

export const shortsLookahead = () => 2;
export const nonce=()=>crypto.randomUUID();
export function startProfileVideo(source, poster, playable, preparedVideo) {
  const video = preparedVideo || document.createElement('video');
  video.defaultMuted = video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  if (poster) video.poster = poster;
  if (video.getAttribute('src') !== source) video.src = source;
  // Start inside the tile's tap, before the modal has measured its layout.
  if (playable && !document.hidden) video.play().catch(() => {});
  return video;
}

export function Player({source, adaptive=false, initialVideo, active=true, muted=true, preload='auto', playerRef,
  onMuteRequired, onPlayBlocked, onPlaybackError, poster, onTimeUpdate, onPlayingChange, onBufferingChange, fit='cover'}) {
  const container = useRef(null);
  const [video] = useState(() => initialVideo || document.createElement('video'));
  const callbacks = useRef({});
  const useMediaSource = adaptive && !video.canPlayType('application/vnd.apple.mpegurl');
  const loadStream = useMediaSource && (active || preload === 'auto');
  callbacks.current = {onMuteRequired, onPlayBlocked, onPlayingChange, onBufferingChange, onTimeUpdate, onPlaybackError};
  useImperativeHandle(playerRef, () => video, [video]);

  useLayoutEffect(() => {
    const host = container.current;
    video.playsInline = true;
    video.setAttribute('playsinline','');
    video.setAttribute('webkit-playsinline','');
    video.defaultMuted = video.muted = true;
    video.setAttribute('muted','');
    video.loop = true;
    video.preload = 'auto';
    video.autoplay = active;
    if(active)video.setAttribute('autoplay','');
    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    host.appendChild(video);
    const playing = () => {
      callbacks.current.onPlayingChange?.(true);
      callbacks.current.onBufferingChange?.(false);
    };
    const paused = () => {
      callbacks.current.onPlayingChange?.(false);
      callbacks.current.onBufferingChange?.(false);
    };
    const waiting = () => callbacks.current.onBufferingChange?.(true);
    const time = event => callbacks.current.onTimeUpdate?.(event);
    const failed = () => callbacks.current.onPlaybackError?.();
    video.addEventListener('playing', playing);
    video.addEventListener('pause', paused);
    video.addEventListener('waiting', waiting);
    video.addEventListener('timeupdate', time);
    video.addEventListener('error', failed);
    if (!video.paused && video.readyState >= 3) playing();
    return () => {
      video.removeEventListener('playing', playing);
      video.removeEventListener('pause', paused);
      video.removeEventListener('waiting', waiting);
      video.removeEventListener('timeupdate', time);
      video.removeEventListener('error', failed);
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
    };
  }, [video]);

  useLayoutEffect(() => {video.style.objectFit = fit;}, [video, fit]);
  useLayoutEffect(() => {video.defaultMuted = video.muted = muted;}, [video, muted]);
  useLayoutEffect(() => {
    video.preload = preload;
    if (poster) video.poster = poster;
    if (!useMediaSource && video.getAttribute('src') !== source) video.src = source;
  }, [video, preload, poster, source, useMediaSource]);

  useLayoutEffect(() => {
    if (!loadStream) return;
    let disposed = false, stream;
    const failed = () => { if (!disposed) callbacks.current.onPlaybackError?.(); };
    import('hls.js/light').then(({default: Hls}) => {
      if (disposed) return;
      if (!Hls.isSupported()) { failed(); return; }
      stream = new Hls({maxBufferLength: 6, maxMaxBufferLength: 12, backBufferLength: 4, lowLatencyMode: false});
      stream.on(Hls.Events.ERROR, (_event, error) => { if (error.fatal) failed(); });
      stream.loadSource(source);
      stream.attachMedia(video);
    }).catch(failed);
    return () => { disposed = true; stream?.destroy(); };
  }, [video, source, loadStream]);

  useLayoutEffect(() => {
    let current = true, pending = false, attempts = 0, timer;
    video.autoplay = active;
    if(active){video.setAttribute('autoplay','');if(video.muted)video.setAttribute('muted','');}
    else video.removeAttribute('autoplay');
    async function sync() {
      if(!current)return;
      if (!active || document.hidden) {video.pause(); return;}
      if (!video.paused || pending || !video.getAttribute('src')) return;
      pending=true;
      try {
        await video.play();
      } catch (error) {
        if (!current || document.hidden) return;
        if(error.name==='NotAllowedError'&&!video.muted){
          video.defaultMuted=video.muted=true;
          video.setAttribute('muted','');
          callbacks.current.onMuteRequired?.(true);
          try { await video.play(); }
          catch (fallback) {
            if(current&&fallback.name==='NotAllowedError')callbacks.current.onPlayBlocked?.();
          }
        }else if(error.name==='NotAllowedError'){
          callbacks.current.onPlayBlocked?.();
        }
      } finally {
        pending=false;
        if(current&&active&&!document.hidden&&video.paused&&attempts<8){
          clearTimeout(timer);
          timer=setTimeout(()=>{attempts++;sync()},[80,150,300,600,1000,1500,2000,2500][attempts]);
        }
      }
    }
    const ready=()=>sync();

    const visible=()=>{attempts=0;sync()};
    sync();
    for(const event of ['loadedmetadata','loadeddata','canplay','canplaythrough'])video.addEventListener(event,ready);
    document.addEventListener('visibilitychange',visible);
    window.addEventListener('pageshow',visible);
    return () => {
      current=false;clearTimeout(timer);
      video.autoplay=false;
      video.removeAttribute('autoplay');
      for(const event of ['loadedmetadata','loadeddata','canplay','canplaythrough'])video.removeEventListener(event,ready);
      document.removeEventListener('visibilitychange',visible);
      window.removeEventListener('pageshow',visible);
      video.pause();
    };
  }, [video, source, active]);

  return <span ref={container}/>;
}
function selectShortFile(event,onFile){
  const input=event.currentTarget;
  const file=input.files?.[0];
  input.value='';
  if(file)onFile(file);
}

export function ShortFilePicker({label,disabled,onFile,style}){
  return <label className="clipi-short-file-picker" style={{display:'grid',placeItems:'center',position:'relative',minHeight:44,opacity:disabled ? 0.5 : 1,...style}}>
    {label}
    <input type="file" accept="video/*" disabled={disabled}
      style={{position:'absolute',inset:0,width:'100%',height:'100%',margin:0,opacity:0,cursor:disabled?'default':'pointer'}}
      onChange={event=>selectShortFile(event,onFile)}/>
  </label>;
}

export function ShortCaptureInput({facing,inputRef,onFile}){
  return <input hidden ref={inputRef} type="file" accept="video/*" capture={facing}
    onChange={event=>selectShortFile(event,onFile)}/>;
}

export async function prepareShortFile(file){
  const duration=await shortVideoDuration(file,true);
  if(duration===null)throw Error('تعذّرت قراءة الفيديو. اختر ملف MP4 أو MOV صالحًا.');
  return {file,duration,uri:URL.createObjectURL(file)};
}
export const releaseDraft=draft=>URL.revokeObjectURL(draft.uri);
export async function uploadFile(url,draft,token){
  const response=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'video/mp4'},body:draft.file});
  if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'تعذّر رفع الفيديو');
}
export function shortVideoUrl(endpoint,id) {
  return endpoint.replace(/\/+$/,'')+'/shorts/media/'+encodeURIComponent(id);
}
export function shortStreamUrl(endpoint,id) {
  return endpoint.replace(/\/+$/,'')+'/shorts/stream/'+encodeURIComponent(id)+'.m3u8';
}
export async function copyShortLink(url) {
  if(navigator.clipboard?.writeText){
    try {await navigator.clipboard.writeText(url);return;} catch {}
  }
  const field=document.createElement('textarea');
  field.value=url;field.style.cssText='position:fixed;left:-9999px;top:0';
  const focused=document.activeElement;
  document.body.append(field);
  try {
    field.select();
    if(!document.execCommand('copy'))throw Error('تعذّر نسخ الرابط');
  } finally {field.remove();focused?.focus?.();}
}
export async function shareShort(url){
  if(navigator.share)await navigator.share({url});
  else await copyShortLink(url);
}
export function saveShort(id,url,isPhoto=false){const a=document.createElement('a');a.href=url;a.download='Clipi-'+id+(isPhoto?'.jpg':'.mp4');document.body.appendChild(a);a.click();a.remove();}

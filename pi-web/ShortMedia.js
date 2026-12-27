import React,{useLayoutEffect,useImperativeHandle,useRef,useState} from 'react';

// Keep a rolling window of at most four players (previous/current/two
// ahead). Respect browsers that explicitly signal a constrained data plan.
export const shortsLookahead = () => {
  const connection=globalThis.navigator?.connection;
  return connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType)?1:2;
};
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
  onMuteRequired, onPlayBlocked, onPlaybackError, poster, onTimeUpdate, onPlayingChange, onBufferingChange, onFirstFrame, prepare=true, retain=false, fit='cover'}) {
  const container = useRef(null);
  const [video] = useState(() => initialVideo || document.createElement('video'));
  const callbacks = useRef({}), attachedSource=useRef(initialVideo?source:null), streamRef=useRef(null), streamWanted=useRef(null);
  const prepared=prepare||(retain&&attachedSource.current===source&&video.readyState>=2);
  const useMediaSource = adaptive && !video.canPlayType('application/vnd.apple.mpegurl');
  const loadStream = useMediaSource && prepared;
  streamWanted.current=active||preload==='auto';
  callbacks.current = {onMuteRequired, onPlayBlocked, onPlayingChange, onBufferingChange, onTimeUpdate, onPlaybackError,onFirstFrame};
  useImperativeHandle(playerRef, () => video, [video]);

  useLayoutEffect(() => {
    const host = container.current;
    video.playsInline = true;
    video.setAttribute('playsinline','');
    video.setAttribute('webkit-playsinline','');
    video.defaultMuted = video.muted = true;
    video.setAttribute('muted','');
    video.loop = true;
    video.preload = preload;
    video.autoplay = active;
    if(active)video.setAttribute('autoplay','');
    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    host.appendChild(video);
    const playing = () => {
      callbacks.current.onPlayingChange?.(true);
      callbacks.current.onBufferingChange?.(false);
      if(video.readyState>=2)callbacks.current.onFirstFrame?.();
    };
    const decoded=()=>{if(video.readyState>=2)callbacks.current.onFirstFrame?.();};
    const paused = () => {
      callbacks.current.onPlayingChange?.(false);
      callbacks.current.onBufferingChange?.(false);
    };
    const waiting = () => callbacks.current.onBufferingChange?.(true);
    const time = event => callbacks.current.onTimeUpdate?.(event);
    const failed = () => callbacks.current.onPlaybackError?.();
    video.addEventListener('playing', playing);
    video.addEventListener('loadeddata', decoded);
    video.addEventListener('pause', paused);
    video.addEventListener('waiting', waiting);
    video.addEventListener('timeupdate', time);
    video.addEventListener('error', failed);
    if (!video.paused && video.readyState >= 3) playing();
    return () => {
      video.removeEventListener('playing', playing);
      video.removeEventListener('loadeddata', decoded);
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
    if (poster) video.poster = poster;else if(!initialVideo||!prepared)video.removeAttribute('poster');
    if(!prepared){
      // An interrupted swipe must not keep downloading an unseen movie.
      // Removing the source and load() abort native WebKit range requests.
      if(video.getAttribute('src')||video.srcObject){video.pause();video.removeAttribute('src');video.load();}
      attachedSource.current=null;return;
    }
    if (!useMediaSource && video.getAttribute('src') !== source) {
      attachedSource.current=source;video.src=source;
    }else if(!useMediaSource)attachedSource.current=source;
    if(active&&video.readyState>=2)callbacks.current.onFirstFrame?.();
  }, [video, preload, poster, source, useMediaSource,prepared,active]);

  useLayoutEffect(() => {
    if (!loadStream) return;
    let disposed = false, stream;
    const failed = () => { if (!disposed) callbacks.current.onPlaybackError?.(); };
    import('hls.js/light').then(({default: Hls}) => {
      if (disposed) return;
      if (!Hls.isSupported()) { failed(); return; }
      // Neighbor metadata may fetch a manifest, but must not start segment
      // buffering until it becomes the current movie.
      const start=streamWanted.current;
      stream = new Hls({autoStartLoad:start,maxBufferLength:6,maxMaxBufferLength:12,backBufferLength:4,lowLatencyMode:false});
      streamRef.current={stream,loading:start};
      stream.on(Hls.Events.ERROR, (_event, error) => { if (error.fatal) failed(); });
      attachedSource.current=source;
      stream.loadSource(source);
      stream.attachMedia(video);
      if(streamWanted.current&&!start){stream.startLoad(-1);streamRef.current.loading=true;}
    }).catch(failed);
    return () => {
      disposed = true;
      if(streamRef.current?.stream===stream)streamRef.current=null;
      stream?.destroy();
      if(attachedSource.current===source)attachedSource.current=null;
    };
  }, [video, source, loadStream]);

  useLayoutEffect(()=>{
    const current=streamRef.current;if(!current)return;
    const wanted=active||preload==='auto';
    if(wanted===current.loading)return;
    current.loading=wanted;
    if(wanted)current.stream.startLoad(-1);
    else current.stream.stopLoad();
  },[video,active,preload]);


  useLayoutEffect(() => {
    let current=true,pending=false,denied=false,readyWhilePending=false;
    const eligible=()=>current&&active&&prepared&&!document.hidden;
    video.autoplay=active;
    if(active){video.setAttribute('autoplay','');if(video.muted)video.setAttribute('muted','');}
    else video.removeAttribute('autoplay');

    async function sync(){
      if(!current)return;
      if(!eligible()){video.pause();return;}
      if(!video.paused||denied||(!video.getAttribute('src')&&!video.srcObject))return;
      if(pending){readyWhilePending=true;return;}
      pending=true;
      readyWhilePending=false;
      try{
        // Trigger native playback immediately. play() itself waits for data;
        // there's no delay before the first real frame or each snapped page.
        await video.play();
      }catch(error){
        if(!eligible())return;
        if(error.name==='NotAllowedError'&&!video.muted){
          // iOS/WebKit can reject audible autoplay on a new element even
          // when the preceding clip was explicitly unmuted. Keep the feed
          // moving silently, and expose the existing sound control.
          video.defaultMuted=video.muted=true;
          video.setAttribute('muted','');
          callbacks.current.onMuteRequired?.(true);
          try{await video.play();}
          catch(fallback){
            if(eligible()&&fallback.name==='NotAllowedError'){
              denied=true;callbacks.current.onPlayBlocked?.();
            }else if(eligible()&&fallback.name==='NotSupportedError')callbacks.current.onPlaybackError?.();
          }
        }else if(error.name==='NotAllowedError'){
          denied=true;callbacks.current.onPlayBlocked?.();
        }else if(error.name==='NotSupportedError'){
          callbacks.current.onPlaybackError?.();
        }
      }finally{
        pending=false;
        // A readiness event may have occurred while play() was pending
        // (e.g. after native HLS/MSE attachment or an interrupted media load).
        // Retry only in response to that real readiness transition.
        if(eligible()&&!denied&&video.paused&&readyWhilePending){
          readyWhilePending=false;queueMicrotask(sync);
        }
      }
    }
    const ready=()=>sync();
    const visible=()=>{if(!document.hidden)denied=false;sync();};
    // Older Safari does not always send the same sequence of media events,
    // so cover source, decoded data and playback readiness transitions.
    const events=['loadstart','loadedmetadata','loadeddata','canplay','canplaythrough'];
    for(const event of events)video.addEventListener(event,ready);
    document.addEventListener('visibilitychange',visible);
    window.addEventListener('pageshow',visible);
    window.addEventListener('focus',visible);
    sync();
    return()=>{
      current=false;
      video.autoplay=false;
      video.removeAttribute('autoplay');
      for(const event of events)video.removeEventListener(event,ready);
      document.removeEventListener('visibilitychange',visible);
      window.removeEventListener('pageshow',visible);
      window.removeEventListener('focus',visible);
      video.pause();
    };
  },[video,source,active,prepared]);

  return <span ref={container}/>;
}
function selectShortFile(event,onFile){
  const input=event.currentTarget;
  const file=input.files?.[0];
  input.value='';
  if(file)onFile(file);
}

export function ShortFilePicker({label,disabled,onFile,onFiles,style}){
  return <label className="clipi-short-file-picker" style={{display:'grid',placeItems:'center',position:'relative',minHeight:44,opacity:disabled ? 0.5 : 1,...style}}>
    {label}
    <input type="file" accept="video/*" multiple={!!onFiles} disabled={disabled}
      style={{position:'absolute',inset:0,width:'100%',height:'100%',margin:0,opacity:0,cursor:disabled?'default':'pointer'}}
      onChange={event=>{if(!onFiles)return selectShortFile(event,onFile);const input=event.currentTarget;const files=Array.from(input.files||[]);input.value='';if(files.length===1)onFile(files[0]);else if(files.length)onFiles(files);}}/>
  </label>;
}

export function ShortCaptureInput({facing,inputRef,onFile}){
  return <input hidden ref={inputRef} type="file" accept="video/*" capture={facing}
    onChange={event=>selectShortFile(event,onFile)}/>;
}

export const releaseDraft=draft=>URL.revokeObjectURL(draft.uri);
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
export function saveShort(id,url,isPhoto=false){
  const a=document.createElement('a');
  const link=new URL(url,window.location.href);
  if(!isPhoto)link.searchParams.set('download','1');
  a.href=link.href;a.download='Clipi-'+id+(isPhoto?'.jpg':'.mp4');
  document.body.appendChild(a);a.click();a.remove();
}

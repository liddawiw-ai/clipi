import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {maxShortSeconds} from './short-upload-limits.mjs';
import './short-trim.css';

function time(seconds){
  const minutes=Math.floor(seconds/60);
  const rest=(seconds-minutes*60).toFixed(1).padStart(4,'0');
  return minutes+':'+rest;
}

// Use a separate muted decoder so loading thumbnails never moves the visible playhead.
function useTrimFrames(source,duration){
  const [frames,setFrames]=useState([]);
  useEffect(()=>{
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.preload='auto';
    const canvas=document.createElement('canvas');
    canvas.width=96;canvas.height=64;
    const context=canvas.getContext('2d');
    const count=7;
    const images=[];
    let index=0;
    const stop=()=>{
      video.onloadeddata=video.onseeked=video.onerror=null;
      video.removeAttribute('src');video.load();
    };
    const timeout=setTimeout(stop,8000);
    function capture(){
      if(!context||!video.videoWidth||!video.videoHeight)return;
      const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);
      const width=video.videoWidth*scale,height=video.videoHeight*scale;
      try{
        context.drawImage(video,(canvas.width-width)/2,(canvas.height-height)/2,width,height);
        images.push(canvas.toDataURL('image/jpeg',.65));
        setFrames([...images]);
      }catch{stop();return;}
      index++;
      if(index<count){
        const limit=Number.isFinite(video.duration)?Math.min(video.duration,duration):duration;
        video.currentTime=limit*index/count;
      }else stop();
    }
    video.onloadeddata=capture;video.onseeked=capture;video.onerror=stop;video.src=source;
    return()=>{clearTimeout(timeout);stop();};
  },[source,duration]);
  return frames;
}

export default function ShortTrimEditor({source,duration,playerRef,busy,onApply,onClose,onSelectionChange}){
  const initialEnd=Math.min(maxShortSeconds,duration);
  const [start,setStart]=useState(0),[end,setEnd]=useState(initialEnd);
  const previewEnd=useRef(null);
  const [playhead,setPlayhead]=useState(0);
  const frames=useTrimFrames(source,duration);
  const minLength=Math.min(0.5,duration);
  const length=end-start;
  const valid=length>=minLength-0.001&&length<=maxShortSeconds;

  useEffect(()=>{
    const video=playerRef.current;
    if(!video)return;
    const advance=()=>{
      setPlayhead(video.currentTime);
      if(previewEnd.current!==null&&video.currentTime>=previewEnd.current){video.pause();previewEnd.current=null;}
    };
    video.addEventListener('timeupdate',advance);
    return ()=>{video.removeEventListener('timeupdate',advance);video.pause();};
  },[playerRef]);

  function seek(seconds){
    const video=playerRef.current;
    if(!video)return;
    previewEnd.current=null;
    video.pause();
    video.currentTime=seconds;
    setPlayhead(seconds);
  }
  function preview(){
    const video=playerRef.current;
    if(!video)return;
    seek(start);
    previewEnd.current=end;
    void video.play().catch(()=>{previewEnd.current=null;});
  }
  function setBoundary(which,value){
    if(which==='start'){
      const next=Math.max(0,Math.min(value,end-minLength));
      setStart(next);onSelectionChange(next!==0||end!==initialEnd);seek(next);
    }else{
      const next=Math.min(duration,Math.max(value,start+minLength));
      setEnd(next);onSelectionChange(start!==0||next!==initialEnd);seek(next);
    }
  }
  function scrub(event){
    const {left,width}=event.currentTarget.getBoundingClientRect();
    seek(duration*Math.max(0,Math.min(1,(event.clientX-left)/width)));
  }
  const percent=value=>100*value/duration+'%';
  return <section className="clipi-short-trim" aria-label={ui('قص الفيديو')} dir="auto">
    <div className="clipi-trim-time"><strong>{ui('قص الفيديو')}</strong><bdi>{time(start)} – {time(end)}</bdi><output aria-label={ui('مدة الجزء المحدد')}><bdi>{time(length)}</bdi></output></div>
    <div className="clipi-trim-track" dir="ltr" style={{'--trim-start':percent(start),'--trim-end':percent(end),'--playhead':percent(playhead)}}>
      <div className="clipi-trim-frames" aria-hidden="true" onPointerDown={event=>{
        if(busy)return;
        event.currentTarget.setPointerCapture(event.pointerId);
        scrub(event);
      }} onPointerMove={event=>{
        if(!busy&&event.currentTarget.hasPointerCapture(event.pointerId))scrub(event);
      }}>
        {Array.from({length:7},(_,i)=><span key={i}>{frames[i]&&<img src={frames[i]} alt=""/>}</span>)}
      </div>
      <div className="clipi-trim-selection" aria-hidden="true"/><div className="clipi-trim-playhead" aria-hidden="true"/>
      <input className="clipi-trim-handle" type="range" dir="ltr" value={start} min={0} max={duration} step="any" disabled={busy}
        aria-label={ui('بداية الفيديو')} aria-valuetext={time(start)} onChange={event=>setBoundary('start',Number(event.target.value))}/>
      <input className="clipi-trim-handle" type="range" dir="ltr" value={end} min={0} max={duration} step="any" disabled={busy}
        aria-label={ui('نهاية الفيديو')} aria-valuetext={time(end)} onChange={event=>setBoundary('end',Number(event.target.value))}/>
    </div>
    {!valid&&<p role="status">{ui('اختر جزءًا مدته ثلاث دقائق أو أقل.')}</p>}
    <div className="clipi-short-trim-actions">
      <button type="button" disabled={busy||!valid} onClick={preview}>{ui('معاينة القص')}</button>
      <button type="button" disabled={busy||!valid} onClick={()=>{seek(start);onApply(start,end);}}>{ui(busy?'جارٍ قص الفيديو…':'تطبيق القص')}</button>
      <button type="button" disabled={busy} aria-label={ui('إغلاق أدوات القص')} onClick={onClose}>×</button>
    </div>
  </section>;
}

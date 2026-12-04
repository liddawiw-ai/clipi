import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {maxShortSeconds} from './short-upload-limits.mjs';
import './short-trim.css';

function time(seconds){
  const minutes=Math.floor(seconds/60);
  const rest=(seconds-minutes*60).toFixed(1).padStart(4,'0');
  return minutes+':'+rest;
}

export default function ShortTrimEditor({duration,playerRef,busy,onApply,onClose,onSelectionChange}){
  const initialEnd=Math.min(maxShortSeconds,duration);
  const [start,setStart]=useState(0),[end,setEnd]=useState(initialEnd);
  const previewEnd=useRef(null);
  const minLength=Math.min(0.5,duration);
  const length=end-start;
  const valid=length>=minLength-0.001&&length<=maxShortSeconds;

  useEffect(()=>{
    const video=playerRef.current;
    if(!video)return;
    const advance=()=>{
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
  }
  function preview(){
    const video=playerRef.current;
    if(!video)return;
    seek(start);
    previewEnd.current=end;
    void video.play().catch(()=>{previewEnd.current=null;});
  }
  return <section className="clipi-short-trim" aria-label={ui('قص الفيديو')} dir="auto">
    <h3>{ui('قص الفيديو')}</h3>
    <label>{ui('بداية الفيديو')} <output><bdi>{time(start)}</bdi></output>
      <input type="range" dir="ltr" value={start} min={0} max={duration} step="0.01" disabled={busy}
        aria-valuetext={time(start)} onChange={event=>{
          const next=Math.max(0,Math.min(Number(event.target.value),end-minLength));
          setStart(next);onSelectionChange(next!==0||end!==initialEnd);seek(next);
        }}/>
    </label>
    <label>{ui('نهاية الفيديو')} <output><bdi>{time(end)}</bdi></output>
      <input type="range" dir="ltr" value={end} min={0} max={duration} step="0.01" disabled={busy}
        aria-valuetext={time(end)} onChange={event=>{
          const next=Math.min(duration,Math.max(Number(event.target.value),start+minLength));
          setEnd(next);onSelectionChange(start!==0||next!==initialEnd);seek(next);
        }}/>
    </label>
    <p aria-live="polite">{ui('مدة الجزء المحدد')} <bdi>{time(length)}</bdi>{!valid&&' · '+ui('اختر جزءًا مدته ثلاث دقائق أو أقل.')}</p>
    <div className="clipi-short-trim-actions">
      <button type="button" disabled={busy||!valid} onClick={preview}>{ui('معاينة القص')}</button>
      <button type="button" disabled={busy||!valid} onClick={()=>{seek(start);onApply(start,end);}}>{ui(busy?'جارٍ قص الفيديو…':'تطبيق القص')}</button>
      <button type="button" disabled={busy} onClick={onClose}>{ui('إغلاق أدوات القص')}</button>
    </div>
  </section>;
}

import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {makePhotoVideo,maxPhotos,photoSeconds} from './photo-slideshow';
import './photo-slideshow.css';
import {LookPreview,LookStrip} from './CameraLooks';
import {naturalLook,supportedLookCanvas} from './camera-look.mjs';

export function PhotoPicker({onPick,disabled,label='رفع صور',style}){
  const input=useRef(null);
  return <><input hidden ref={input} type="file" accept="image/*" multiple onChange={e=>{
    const files=Array.from(e.target.files||[]);
    e.target.value='';
    if(files.length)onPick(files);
  }}/><button type="button" style={style} disabled={disabled} onClick={()=>input.current.click()}>{ui(label)}</button></>;
}

export default function PhotoSlideshow({files,initialLook=naturalLook,onPick,onBack,onMedia}){
  const [photos,setPhotos]=useState([]),[index,setIndex]=useState(0),[playing,setPlaying]=useState(true);
  const [error,setError]=useState(''),[progress,setProgress]=useState(null);
  const controller=useRef(null),image=useRef(null);
  const [filters]=useState(supportedLookCanvas);
  useEffect(()=>{
    const selected=files.length<=maxPhotos?files.map(file=>({url:URL.createObjectURL(file),name:file.name,look:initialLook})):[];
    setPhotos(selected);setIndex(0);setPlaying(true);
    setError(selected.length?'':'اختر حتى ٦٠ صورة للمقطع');
    return ()=>{controller.current?.abort();for(const p of selected)URL.revokeObjectURL(p.url)};
  },[files,initialLook]);
  useEffect(()=>{
    if(!playing||photos.length<2||progress!==null)return;
    const timer=setTimeout(()=>setIndex((index+1)%photos.length),photoSeconds*1000);
    return ()=>clearTimeout(timer);
  },[index,playing,photos,progress]);
  function move(delta){
    const next=index+delta,list=[...photos];
    [list[index],list[next]]=[list[next],list[index]];
    setPhotos(list);setIndex(next);setPlaying(false);
  }
  async function prepare(){
    if(controller.current||!photos.length)return;
    const job=new AbortController();controller.current=job;
    setError('');setPlaying(false);setProgress(0);
    try{
      const file=await makePhotoVideo(photos,job.signal,setProgress);
      if(!job.signal.aborted)onMedia({file,uri:URL.createObjectURL(file)});
    }catch(e){if(!job.signal.aborted)setError(e.message)}
    finally{if(!job.signal.aborted)setProgress(null);controller.current=null}
  }
  const current=photos[index],busy=progress!==null;
  return <section className="clipi-photo-studio">
    <header><button type="button" onClick={onBack}>{ui('رجوع')}</button><strong>{ui('معاينة الصور')}</strong>
      <PhotoPicker label="اختيار صور أخرى" disabled={busy} onPick={onPick}/></header>
    {current&&<><div className="clipi-photo-frame" style={{position:'relative'}}><img ref={image} src={current.url} alt={current.name}/>
      {filters&&<LookPreview key={current.url} source={image} value={current.look} onHairScaleChange={!busy?hairScale=>{
        setPlaying(false);
        setPhotos(previous=>previous.map((photo,i)=>i===index?{...photo,look:{...photo.look,hairScale}}:photo));
      }:undefined}/>}</div>
      {filters&&<LookStrip value={current.look} disabled={busy} onChange={look=>{
        setPlaying(false);setPhotos(previous=>previous.map((photo,i)=>i===index?{...photo,look}:photo));
      }}/>}
      <div className="clipi-photo-steps">
        <button disabled={busy||index===0} onClick={()=>{setPlaying(false);setIndex(index-1)}}>{ui('السابق')}</button>
        <span dir="ltr">{index+1} / {photos.length}</span>
        <button disabled={busy||index===photos.length-1} onClick={()=>{setPlaying(false);setIndex(index+1)}}>{ui('التالي')}</button>
      </div>
      {photos.length>1&&<div className="clipi-photo-steps">
        <button disabled={busy||index===0} onClick={()=>move(-1)}>{ui('تقديم الصورة')}</button>
        <button disabled={busy} onClick={()=>setPlaying(!playing)}>{ui(playing?'إيقاف المعاينة':'تشغيل المعاينة')}</button>
        <button disabled={busy||index===photos.length-1} onClick={()=>move(1)}>{ui('تأخير الصورة')}</button>
      </div>}</>}
    {error&&<p role="alert">{ui(error)}</p>}
    {busy&&<p role="status">{ui('جارٍ تجهيز الصور')} <bdi>{progress+1} / {photos.length}</bdi></p>}
    {current&&<button className="clipi-photo-continue" disabled={busy} onClick={prepare}>{ui('متابعة للنشر')}</button>}
  </section>;
}

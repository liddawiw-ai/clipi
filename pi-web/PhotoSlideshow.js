import {ui as localizeRaw} from './interface-language.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {exportPhotoAlbum,photoSeconds} from './photo-slideshow';
import './photo-slideshow.css';
import {LookPreview,LookStrip} from './CameraLooks';
import {naturalLook,supportedLookCanvas} from './camera-look.mjs';
import {captionFonts,captionSizes,drawPhotoCaption,initialCaption} from './photo-caption.mjs';

export function PhotoPicker({onPick,disabled,label='رفع صور',style}){
  const input=useRef(null);
  return <><input hidden ref={input} type="file" accept="image/*" multiple onChange={e=>{
    const files=Array.from(e.target.files||[]);
    e.target.value='';
    if(files.length)onPick(files);
  }}/><button type="button" style={style} disabled={disabled} onClick={()=>input.current.click()}>{ui(label)}</button></>;
}

export default function PhotoSlideshow({files,initialLook=naturalLook,onPick,onBack,onPublish}){
  const [photos,setPhotos]=useState([]),[index,setIndex]=useState(0),[playing,setPlaying]=useState(true);
  const [error,setError]=useState(''),[progress,setProgress]=useState(null);
  const [title,setTitle]=useState(''),[accepted,setAccepted]=useState(false);
  const maxPhotos=10;
  const upload=useRef(null);
  const controller=useRef(null),image=useRef(null),frame=useRef(null),captionPreview=useRef(null);
  const [filters]=useState(supportedLookCanvas);
  useEffect(()=>{
    const selected=files.length<=maxPhotos?files.map(file=>({url:URL.createObjectURL(file),name:file.name,look:initialLook})):[];
    upload.current=null;
    setPhotos(selected);setIndex(0);setPlaying(false);
    setError(selected.length?'':'اختر حتى ١٠ صور للمنشور');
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
    if(controller.current||!photos.length||!accepted)return;
    const job=new AbortController();controller.current=job;
    setError('');setPlaying(false);setProgress(0);
    try{
      if(upload.current?.photos!==photos||upload.current?.title!==title){
        const images=await exportPhotoAlbum(photos,job.signal,setProgress);
        upload.current={photos,title,images,id:null};
      }
      setProgress(photos.length);
      await onPublish(upload.current,job.signal);
    }catch(e){if(!job.signal.aborted)setError(e.message);}
    finally{
      if(!job.signal.aborted)setProgress(null);
      if(controller.current===job)controller.current=null;
    }
  }
  const current=photos[index],busy=progress!==null;
  const caption=current?.caption??initialCaption;
  useEffect(()=>{
    const context=captionPreview.current?.getContext('2d');
    if(!context)return;
    context.clearRect(0,0,720,1280);drawPhotoCaption(context,caption,720,1280);
  },[caption,current?.url]);
  function updateCaption(changes){
    setPlaying(false);
    setPhotos(previous=>previous.map((photo,i)=>i===index?{...photo,caption:{...caption,...changes}}:photo));
  }
  function moveCaption(x,y){
    updateCaption({x:Math.max(.2,Math.min(.8,x)),y:Math.max(.15,Math.min(.85,y))});
  }
  return <section className="clipi-photo-studio">
    <header><button type="button" disabled={busy} onClick={onBack}>{ui('رجوع')}</button><strong>{ui('معاينة الصور')}</strong>
      <PhotoPicker label={localizeRaw("اختيار صور أخرى")} disabled={busy} onPick={onPick}/></header>
    {current&&<><div className="clipi-photo-frame" ref={frame}><img ref={image} src={current.url} alt={current.name}/>
      {filters&&<LookPreview key={current.url} source={image} value={current.look} onHairScaleChange={!busy?hairScale=>{
        setPlaying(false);
        setPhotos(previous=>previous.map((photo,i)=>i===index?{...photo,look:{...photo.look,hairScale}}:photo));
      }:undefined}/>}
      <canvas ref={captionPreview} width={720} height={1280} className="clipi-photo-caption-preview" aria-hidden="true"/>
      {caption.text.trim()&&<button type="button" className="clipi-photo-caption-handle" disabled={busy} aria-label={ui('تحريك النص')}
        style={{left:caption.x*100+'%',top:caption.y*100+'%'}} onPointerDown={event=>event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={event=>{
          if(!event.currentTarget.hasPointerCapture(event.pointerId))return;
          const rect=frame.current.getBoundingClientRect();
          moveCaption((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height);
        }} onKeyDown={event=>{
          const direction={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[event.key];
          if(direction){event.preventDefault();moveCaption(caption.x+direction[0],caption.y+direction[1]);}
        }}/>}
      </div>
      <div className="clipi-photo-caption-tools">
        <label>{ui('نص على الصورة')}<textarea maxLength={140} disabled={busy} value={caption.text} onFocus={()=>setPlaying(false)}
          onChange={event=>updateCaption({text:event.target.value})}/></label>
        <label>{ui('حجم النص')}<select disabled={busy} value={caption.size} onChange={event=>updateCaption({size:Number(event.target.value)})}>
          {captionSizes.map((size,i)=><option key={size} value={i}>{size}</option>)}
        </select></label>
        <label>{ui('الخط')}<select disabled={busy} value={caption.font} onChange={event=>updateCaption({font:Number(event.target.value)})}>
          {captionFonts.map((font,i)=><option key={font} value={i} style={{fontFamily:font}}>{ui(['عادي','كلاسيكي','أحادي المسافة','مزخرف'][i])}</option>)}
        </select></label>
        <label><input type="checkbox" disabled={busy} checked={caption.shaded} onChange={event=>updateCaption({shaded:event.target.checked})}/>{ui('تظليل النص')}</label>
      </div>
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
    {busy&&<p role="status">{ui(progress===photos.length?'جارٍ رفع الصور…':'جارٍ تجهيز الصور')}</p>}
    {current&&<div className="clipi-photo-caption-tools">
      <label>{ui('عنوان المنشور')}<input value={title} maxLength={100} disabled={busy} onChange={e=>setTitle(e.target.value)}/></label>
      <label><input type="checkbox" checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)}/>{ui('أؤكد أنني أملك حقوق نشر هذه الصور')}</label>
      <button className="clipi-photo-continue" disabled={busy||!accepted} onClick={prepare}>{ui('نشر الصور')}</button>
    </div>}
  </section>;
}

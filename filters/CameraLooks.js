import React,{useEffect,useRef,useState} from 'react';
import {locale,ui} from './look-language.mjs';
import {parseLookPresets} from './look-presets.mjs';
import {changedLook,createLookRenderer,faceLook,getFaceDetector} from './camera-look.mjs';
import {hairScale,isHairLook} from './camera-hair.mjs';
import './camera-looks.css';

const presets=parseLookPresets(window.ClipiEffectBridge?.filterPresets?.());

function LookIcon({path}){
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={path}/></svg>;
}

export function supportsPortableVideoLook(){
  return typeof Worker==='function'&&typeof WebAssembly==='object';
}

export function useVideoLookSupport(){
  const [supported,setSupported]=useState(false);
  useEffect(()=>{
    if(typeof VideoEncoder!=='function'||typeof VideoDecoder!=='function')return;
    let active=true;
    VideoEncoder.isConfigSupported({codec:'avc1.42001f',width:720,height:1280,bitrate:1800000,framerate:30})
      .then(result=>{if(active)setSupported(result.supported);}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  return supported||supportsPortableVideoLook();
}

export function LookStrip({value,onChange,disabled}){
  return <div className="clipi-look-tools">
    <div className="clipi-look-strip" role="group" aria-label={ui('فلاتر الكاميرا')}>
      {presets.map(({id,ar,en,intensity,path})=><button key={id} type="button" disabled={disabled} aria-label={locale==='ar'?ar:en}
        aria-pressed={id===value.id} onClick={()=>onChange({...value,id,intensity})}><LookIcon path={path}/></button>)}
    </div>
    <div className="clipi-look-adjust">
      <label aria-label={ui('الإضاءة')}><span aria-hidden="true">☀</span><input type="range" disabled={disabled}
        aria-label={ui('الإضاءة')} min={-.35} max={.35} step={.05} value={value.light}
        onChange={event=>onChange({...value,light:Number(event.target.value)})}/></label>
      {value.id!=='none'&&<label aria-label={ui('درجة التأثير')}><span aria-hidden="true">◐</span><input type="range" disabled={disabled}
        aria-label={ui('درجة التأثير')} min={.15} max={1} step={.05} value={value.intensity}
        onChange={event=>onChange({...value,intensity:Number(event.target.value)})}/></label>}
    </div>
    {isHairLook(value.id)&&!disabled&&<p className="clipi-hair-resize-hint">{ui('حرّك إصبعين لتغيير حجم الشعر')}</p>}
  </div>;
}

export function LookPreview({source,value,fit='contain',onHairScaleChange}){
  const canvas=useRef(null);
  const currentLook=useRef(value),pinch=useRef(null);
  currentLook.current=value;
  const activeLook=changedLook(value),id=value.id;
  const [status,setStatus]=useState(''),[visible,setVisible]=useState(false);
  useEffect(()=>{
    setVisible(false);setStatus('');
    pinch.current=null;
    if(!activeLook)return;
    let active=true,frame,delay;
    async function start(){
      try{
        const detector=faceLook(id)?await getFaceDetector(id):null;
        if(!active)return;
        const render=createLookRenderer(canvas.current,detector);
        let lastTick=0,lastMediaTime,previousLook;
        const draw=(now)=>{
          if(!active)return;
          frame=requestAnimationFrame(draw);
          if(now-lastTick<33)return;
          const media=source.current;
          const w=media?.videoWidth||media?.naturalWidth,h=media?.videoHeight||media?.naturalHeight;
          if(!w||!h||media?.readyState<2)return;
          const mediaTime=media.currentTime??media.src;
          const look=currentLook.current;
          if(mediaTime===lastMediaTime&&look===previousLook)return;
          lastTick=now;lastMediaTime=mediaTime;
          previousLook=look;
          const scale=Math.min(1,720/Math.max(w,h));
          const width=Math.max(1,Math.round(scale*w)),height=Math.max(1,Math.round(scale*h));
          const target=canvas.current;
          if(target.width!==width||target.height!==height){target.width=width;target.height=height;}
          try{render(media,look,now);setVisible(true);}
          catch{cancelAnimationFrame(frame);setVisible(false);setStatus('تعذّرت معاينة الفلتر');}
        };
        frame=requestAnimationFrame(draw);
      }catch{if(active)setStatus('تعذّرت معاينة الفلتر');}
      finally{clearTimeout(delay);}
    }
    if(faceLook(id))delay=setTimeout(()=>{if(active)setStatus('جارٍ تجهيز الفلتر…');},350);
    void start().then(()=>{if(active)setStatus(current=>current==='جارٍ تجهيز الفلتر…'?'':current);});
    return ()=>{active=false;clearTimeout(delay);cancelAnimationFrame(frame);};
  },[source,activeLook,id]);
  function resize(event){
    const touches=event.targetTouches;
    if(touches.length!==2){pinch.current=null;return;}
    const [a,b]=Array.from(touches);
    const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    if(distance<1)return;
    if(!pinch.current){
      pinch.current={distance,scale:hairScale(value.hairScale)};
      return;
    }
    const next=hairScale(pinch.current.scale*distance/pinch.current.distance);
    if(next!==hairScale(value.hairScale))onHairScaleChange(next);
  }
  if(!activeLook)return null;
  const canPinch=visible&&isHairLook(id)&&!!onHairScaleChange;
  const touch=canPinch?{onTouchStart:resize,onTouchMove:resize,onTouchEnd:()=>{pinch.current=null;},
    onTouchCancel:()=>{pinch.current=null;}}:{};
  return <><canvas ref={canvas} aria-hidden="true" className={'clipi-look-preview'+(canPinch?' clipi-look-preview--pinch':'')} {...touch}
    style={{objectFit:fit,visibility:visible?'visible':'hidden'}}/>
    {!!status&&<div className="clipi-look-status" role="status">{ui(status)}</div>}</>;
}

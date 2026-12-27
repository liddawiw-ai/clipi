import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {checkShortVideo} from './short-upload-limits.mjs';
import {PhotoPicker} from './PhotoSlideshow';
import {LookPreview,LookStrip,useVideoLookSupport} from './CameraLooks';
import {naturalLook,supportedLookCanvas} from './camera-look.mjs';
import {isFrontCamera,openCaptureCamera} from './camera-facing.mjs';
import {ShortCaptureInput,ShortFilePicker} from './ShortMedia';
export default function CaptureStudio({onMedia,onGallery,onGalleryBatch,onPhotos,onEditor,onClose,reading,notice}){
 const nativeCapture=useRef(null);
 const preview=useRef(null),stream=useRef(null),rec=useRef(null),timer=useRef(null),chunks=useRef([]),alive=useRef(true),discard=useRef(false);
 const [look,setLook]=useState(naturalLook),[mode,setMode]=useState('video');
 const [filters]=useState(supportedLookCanvas),videoFilters=useVideoLookSupport();
 const enabled=filters&&(mode==='photo'||videoFilters);
 const [mirrored,setMirrored]=useState(false);
 const [facing,setFacing]=useState('user'),[recording,setRecording]=useState(false),[seconds,setSeconds]=useState(0),[error,setError]=useState(''),[ready,setReady]=useState(false),[mic,setMic]=useState(true);
 useEffect(()=>{alive.current=true;let cancelled=false;setReady(false);setError('');
 async function open(){try{
 const media=await openCaptureCamera(navigator.mediaDevices,facing);
 if(cancelled){media.getTracks().forEach(t=>t.stop());return}
 setMirrored(isFrontCamera(media.getVideoTracks()[0],facing));
 stream.current=media;media.getAudioTracks().forEach(t=>t.enabled=mic);
 preview.current.srcObject=media;await preview.current.play();if(!cancelled)setReady(true);
 }catch{if(!cancelled)setError(ui('تعذّر فتح الكاميرا'));}}
 void open();return()=>{cancelled=true;alive.current=false;discard.current=true;clearInterval(timer.current);if(rec.current?.state==='recording')rec.current.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;};
 },[facing]);
 async function takePhoto(){
   const video=preview.current;
   if(!video?.videoWidth||!video.videoHeight)return;
   const canvas=document.createElement('canvas');
   const scale=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
   canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
   try {
     canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
     if(!blob)throw Error();
     if(alive.current)onPhotos([new File([blob],'clipi-camera.jpg',{type:'image/jpeg'})],look);
   }catch{if(alive.current)setError(ui('تعذّرت قراءة الصورة'));}
 }
 function stop(){if(rec.current?.state==='recording')rec.current.stop();}
 async function record(){if(recording){stop();return}
 if(!ready||!stream.current)return;
 if(typeof MediaRecorder==='undefined'){nativeCapture.current?.click();return}
 const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
 if(!type){nativeCapture.current?.click();return}
 try{const recorder=new MediaRecorder(stream.current,{mimeType:type,videoBitsPerSecond:1800000,audioBitsPerSecond:96000});rec.current=recorder;chunks.current=[];discard.current=false;let bytes=0;
 recorder.ondataavailable=e=>{if(e.data.size){chunks.current.push(e.data);bytes+=e.data.size;if(bytes>48*1024*1024)stop()}};
 recorder.onerror=()=>{discard.current=true;stop();clearInterval(timer.current);if(alive.current){setRecording(false);setError(ui('تعذّر تسجيل الفيديو'));}};
 recorder.onstop=async()=>{clearInterval(timer.current);if(!alive.current||discard.current)return;setRecording(false);const file=new File(chunks.current,'clipi-camera.mp4',{type:'video/mp4'});let problem;try{problem=await checkShortVideo(file)}catch{problem={error:'تعذّر تسجيل الفيديو'}}if(!alive.current)return;if(problem){setError(ui(problem.error));return}onMedia({file,uri:URL.createObjectURL(file)},enabled?look:naturalLook);};
 recorder.start(500);setRecording(true);setSeconds(0);const start=Date.now();timer.current=setInterval(()=>{const elapsed=Math.floor((Date.now()-start)/1000);setSeconds(elapsed);if(elapsed>=179)stop()},250);
 }catch{setError(ui('تعذّر تسجيل الفيديو'));}}
 const button=(glyph,label,action,disabled=false)=><button type="button" aria-label={ui(label)} title={ui(label)} disabled={disabled} onClick={action} style={{border:0,color:'white',background:'#101827b8',borderRadius:22,minWidth:44,minHeight:44,fontSize:23}}>{glyph}</button>;
 return <div style={{position:'absolute',inset:0,background:'#10141a',color:'white',overflow:'hidden'}}>
 <div className="clipi-camera-preview" style={{position:'absolute',inset:0,transform:mirrored?'scaleX(-1)':undefined}}>
   <video ref={preview} muted playsInline autoPlay style={{width:'100%',height:'100%',objectFit:'cover'}}/>
   {enabled&&<LookPreview key={facing} source={preview} value={look} fit="cover"
      onHairScaleChange={!recording&&ready?hairScale=>setLook(current=>({...current,hairScale})):undefined}/>}
 </div>
 <div className="clipi-camera-header">
   <div className="clipi-camera-back">{button('×','رجوع',onClose,recording)}</div>
   {onEditor&&<button className="clipi-camera-editor-entry" type="button" disabled={recording||reading} onClick={onEditor}>
     <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 8.2 21 21M8.2 15.8 21 3"/></svg>
     <span>{ui('محرر الفيديو المتقدم')}</span>
   </button>}
   <span className="clipi-camera-timer">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} / 3:00</span>
 </div>
 <div style={{position:'absolute',right:12,top:'20%',display:'grid',gap:10}}>{button('↻','تبديل الكاميرا',()=>setFacing(v=>v==='user'?'environment':'user'),recording)}{button(mic?'♫':'×♫',mic?'كتم الميكروفون':'تشغيل الميكروفون',()=>{setMic(v=>!v);stream.current?.getAudioTracks().forEach(t=>t.enabled=!mic)})}</div>
 <div style={{position:'absolute',bottom:'max(20px,env(safe-area-inset-bottom))',left:10,right:10,textAlign:'center'}}>
 {enabled&&<LookStrip value={look} onChange={setLook} disabled={recording}/>}
 <div className="clipi-camera-modes">
   <button type="button" disabled={recording} aria-pressed={mode==='photo'} onClick={()=>setMode('photo')}>{ui('صور')}</button>
   <button type="button" disabled={recording} aria-pressed={mode==='video'} onClick={()=>setMode('video')}>{ui('فيديو')}</button>
 </div>
 {(notice||error)&&<p role="status" style={{background:'#101827cc',padding:8}}>{notice||error}</p>}

 <div style={{display:'flex',direction:'ltr',justifyContent:'space-around',alignItems:'center',gap:8}}>
 <PhotoPicker disabled={recording||reading} onPick={files=>onPhotos(files)} style={{background:'#172437dd',border:0,color:'white',padding:10,borderRadius:12}}/>
 <button type="button" aria-label={ui(mode==='photo'?'التقاط صورة':recording?'إيقاف التسجيل':'بدء التسجيل')} disabled={reading||(!ready&&!recording)} onClick={mode==='photo'?takePhoto:record} style={{width:76,height:76,border:'4px solid white',borderRadius:'50%',background:'transparent',display:'grid',placeItems:'center'}}><span style={{width:recording?30:57,height:recording?30:57,borderRadius:recording?6:'50%',background:mode==='photo'?'#fff':'#ef394e'}}/></button>
 <ShortFilePicker label={ui('رفع وتعديل فيديو')} disabled={recording||reading} onFile={onGallery} onFiles={onGalleryBatch}
   style={{background:'#172437dd',color:'white',padding:'0 10px',borderRadius:12,fontSize:13}}/>
 <ShortCaptureInput facing={facing} inputRef={nativeCapture} onFile={onGallery}/>
 </div></div></div>;
}

import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {checkShortVideo} from './short-upload-limits.mjs';
import {PhotoPicker} from './PhotoSlideshow';
import {LookPreview,LookStrip,useVideoLookSupport} from './CameraLooks';
import {cameraFilterPresets} from './camera-filter-presets.mjs';
import {naturalLook,supportedLookCanvas} from './camera-look.mjs';
import {isFrontCamera,openCaptureCamera} from './camera-facing.mjs';
import {ShortCaptureInput,ShortFilePicker} from './ShortMedia';
import './capture-studio.css';
const smoothing=cameraFilterPresets.find(preset=>preset.id==='soft');

export default function CaptureStudio({onMedia,onGallery,onGalleryBatch,onPhotos,onClose,onLive,onMoment,onMusic,musicSelected,modalOpen,reading,notice,onRestore}){
 const nativeCapture=useRef(null),nativePhoto=useRef(null),countdownTimer=useRef(null),captureLock=useRef(false);
 const preview=useRef(null),stream=useRef(null),rec=useRef(null),timer=useRef(null),chunks=useRef([]),alive=useRef(true),discard=useRef(false);
 const [look,setLook]=useState(naturalLook),[mode,setMode]=useState('short');
 const [filters]=useState(supportedLookCanvas),videoFilters=useVideoLookSupport();
 const [panel,setPanel]=useState(null),[delay,setDelay]=useState(0),[countdown,setCountdown]=useState(0),[finishing,setFinishing]=useState(false);
 const enabled=filters&&(mode==='photo'||videoFilters);
 const [mirrored,setMirrored]=useState(false),[cameraBlocked,setCameraBlocked]=useState(false);
 const [facing,setFacing]=useState('user'),[recording,setRecording]=useState(false),[seconds,setSeconds]=useState(0),[error,setError]=useState(''),[ready,setReady]=useState(false),[mic,setMic]=useState(true);
 useEffect(()=>{alive.current=true;let cancelled=false;setReady(false);setCameraBlocked(false);setError('');
 async function open(){try{
 const media=await openCaptureCamera(navigator.mediaDevices,facing);
 if(cancelled){media.getTracks().forEach(t=>t.stop());return}
 setMirrored(isFrontCamera(media.getVideoTracks()[0],facing));
 stream.current=media;media.getAudioTracks().forEach(t=>t.enabled=mic);
 preview.current.srcObject=media;await preview.current.play();if(!cancelled)setReady(true);
 }catch{if(!cancelled){
   stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;
   setCameraBlocked(true);setError(ui('تعذّر فتح الكاميرا'));
 }}}
 void open();return()=>{cancelled=true;alive.current=false;discard.current=true;clearInterval(timer.current);clearInterval(countdownTimer.current);if(rec.current?.state==='recording')rec.current.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;};
 },[facing]);
 async function takePhoto(){
   const video=preview.current;
   if(!video?.videoWidth||!video.videoHeight)return;
   setFinishing(true);
   const canvas=document.createElement('canvas');
   const scale=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
   canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
   try {
     canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
     if(!blob)throw Error();
     if(alive.current)onPhotos([new File([blob],'clipi-camera.jpg',{type:'image/jpeg'})],look);
   }catch{if(alive.current)setError(ui('تعذّرت قراءة الصورة'));}
   finally{if(alive.current)setFinishing(false);}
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
 recorder.onstop=async()=>{clearInterval(timer.current);if(!alive.current||discard.current)return;setFinishing(true);setRecording(false);const file=new File(chunks.current,'clipi-camera.mp4',{type:'video/mp4'});let problem;try{problem=await checkShortVideo(file)}catch{problem={error:'تعذّر تسجيل الفيديو'}}if(!alive.current)return;setFinishing(false);if(problem){setError(ui(problem.error));return}onMedia({file,uri:URL.createObjectURL(file)},enabled?look:naturalLook);};
 recorder.start(500);setRecording(true);setSeconds(0);const start=Date.now();timer.current=setInterval(()=>{const elapsed=Math.floor((Date.now()-start)/1000);setSeconds(elapsed);if(elapsed>=(mode==='short'?60:179))stop()},250);
 }catch{setError(ui('تعذّر تسجيل الفيديو'));}}
 const locked=recording||reading||finishing||!!countdown||modalOpen;
 function cancelCountdown(){
   clearInterval(countdownTimer.current);countdownTimer.current=null;setCountdown(0);
 }
 function shutter(){
   if(recording){stop();return;}
   if(countdownTimer.current){cancelCountdown();return;}
   if(captureLock.current||reading||finishing||modalOpen)return;
   setError('');setPanel(null);
   if(!ready){
     if(!cameraBlocked)return;
     (mode==='photo'?nativePhoto:nativeCapture).current?.click();
     return;
   }
   if(mode!=='photo'&&!(typeof MediaRecorder!=='undefined'&&
       ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'].some(type=>MediaRecorder.isTypeSupported(type)))){
     nativeCapture.current?.click();return;
   }
   const capture=async()=>{
     captureLock.current=true;
     try{await (mode==='photo'?takePhoto():record());}
     finally{captureLock.current=false;}
   };
   if(!delay){void capture();return;}
   const deadline=Date.now()+delay*1000;
   setCountdown(delay);
   countdownTimer.current=setInterval(()=>{
     const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
     if(remaining)setCountdown(remaining);
     else{cancelCountdown();void capture();}
   },100);
 }
 function tool(glyph,label,action,{caption=false,selected=false,disabled=locked}={}){
   return <button type="button" className="clipi-capture-tool" aria-label={ui(label)} aria-pressed={selected||undefined}
     disabled={disabled} onClick={action}><span aria-hidden="true">{glyph}</span>{caption&&<b>{ui(label)}</b>}</button>;
 }
 function togglePanel(next){setPanel(value=>value===next?null:next);}
 return <div className="clipi-capture">
   <div className="clipi-camera-preview" style={{position:'absolute',inset:0,transform:mirrored?'scaleX(-1)':undefined}}>
     <video ref={preview} muted playsInline autoPlay style={{width:'100%',height:'100%',objectFit:'cover'}}/>
     {enabled&&<LookPreview key={facing} source={preview} value={look} fit="cover"
       onHairScaleChange={!locked&&ready?hairScale=>setLook(current=>({...current,hairScale})):undefined}/>}
   </div>
   <header className="clipi-capture-top">
     {tool('↻','تبديل الكاميرا',()=>setFacing(value=>value==='user'?'environment':'user'))}
     {recording?<output>● {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</output>:mode==='photo'?<span/>:
       <button type="button" className="clipi-capture-pill" onClick={onMusic} disabled={locked} aria-pressed={musicSelected}>
         <span aria-hidden="true">♫</span> {ui(musicSelected?'تعديل الأغنية':'إضافة أغنية')}
       </button>}
     {tool('×','رجوع',onClose,{disabled:recording||reading||finishing||modalOpen})}
   </header>
   <div className="clipi-capture-rail">
     {enabled&&tool('◐','فلاتر الكاميرا',()=>togglePanel('effects'),{caption:true,selected:panel==='effects'})}
     {enabled&&tool('✧','تجميل',()=>setLook(value=>value.id==='soft'?naturalLook:{...value,id:smoothing.id,intensity:smoothing.intensity}),
       {caption:true,selected:look.id==='soft'})}
     {tool(delay||'◷','المؤقت',()=>setDelay(value=>value===0?3:value===3?10:0),{caption:true,selected:!!delay})}
     {onRestore&&tool('↩','متابعة المسودة',onRestore,{caption:true})}
     {mode!=='photo'&&tool(mic?'♩':'×',mic?'كتم الميكروفون':'تشغيل الميكروفون',()=>{
       setMic(!mic);stream.current?.getAudioTracks().forEach(track=>{track.enabled=!mic;});
     },{caption:true,selected:!mic})}
   </div>
   {!!countdown&&<output className="clipi-capture-countdown" aria-live="polite">{countdown}</output>}
   <div className="clipi-capture-dock">
     {(notice||error)&&<p role="status">{notice||error}</p>}
     {reading||finishing?<p role="status">{ui('جارٍ التجهيز…')}</p>:null}
     {panel==='effects'&&enabled&&<LookStrip value={look} onChange={setLook} disabled={locked}/>}
     {panel==='album'&&<div className="clipi-capture-album">
       <PhotoPicker disabled={locked} onPick={onPhotos}/>
       <ShortFilePicker label={ui('رفع وتعديل فيديو')} disabled={locked} onFile={onGallery} onFiles={onGalleryBatch}/>
     </div>}
     <div className="clipi-capture-row">
       {tool('▧','الألبوم',()=>togglePanel('album'),{caption:true,selected:panel==='album'})}
       <button type="button" className="clipi-capture-shutter" data-photo={mode==='photo'} data-recording={recording}
         aria-label={ui(countdown?'إلغاء':mode==='photo'?'التقاط صورة':recording?'إيقاف التسجيل':'بدء التسجيل')}
         disabled={reading||finishing||modalOpen||(!ready&&!cameraBlocked)} onClick={shutter}><span/></button>
       {enabled?tool('✦','تأثير',()=>togglePanel('effects'),{caption:true,selected:panel==='effects'}):<span/>}
     </div>
     <nav className="clipi-capture-modes" aria-label={ui('أدوات الفيديو')}>
       <button type="button" disabled={locked} onClick={onLive}>{ui('البث المباشر')}</button>
       <button type="button" disabled={locked} onClick={onMoment}>{ui('الحالة')}</button>
       {[['video','فيديو'],['short','قصير'],['photo','صور']].map(([value,label])=><button type="button" key={value}
         disabled={locked} aria-pressed={mode===value} onClick={()=>{setMode(value);setPanel(null);}}>{ui(label)}</button>)}
     </nav>
   </div>
   <ShortCaptureInput facing={facing} inputRef={nativeCapture} onFile={onGallery}/>
   <input hidden ref={nativePhoto} type="file" accept="image/*" capture={facing} onChange={event=>{
     const [file]=event.currentTarget.files;event.currentTarget.value='';if(file)onPhotos([file]);
   }}/>
 </div>;
}

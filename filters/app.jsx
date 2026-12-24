import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import SoundtrackStudio from './SoundtrackStudio';
import {LookPreview,LookStrip,useVideoLookSupport} from './CameraLooks';
import {changedLook,faceLook,getFaceDetector,naturalLook,renderLookImage,supportedLookCanvas} from './camera-look.mjs';
import {checkShortVideo,maxShortBytes} from './short-upload-limits.mjs';
import {locale,ui} from './look-language.mjs';
import './filter-studio.css';

// A button's decorative descendants may be text or images. Suppress only the
// browser-native copy/selection/drag menu on those controls; clicks, gestures,
// media previews and editable fields retain their original behavior.
function filterControlEvent(event){
  const target=event.target;
  if(target?.closest?.('button,[role="button"],[role="tab"],a'))event.preventDefault();
}
for(const type of ['contextmenu','selectstart','dragstart'])
  document.addEventListener(type,filterControlEvent,true);

document.documentElement.lang=locale;
document.documentElement.dir=locale==='ar'?'rtl':'ltr';
const params=new URLSearchParams(location.search);
const inputKind=params.get('media');
const camera=inputKind!=='photo'&&inputKind!=='video';
const native=window.ClipiEffectBridge;
const compression=[.89,.76,.58,.42,.28];

function Button({label,glyph,action,disabled,selected,primary}){
  return <button type="button" aria-label={ui(label)} aria-pressed={selected} disabled={disabled}
    onClick={action} className={'filter-button'+(primary?' filter-confirm':'')}>{glyph||ui(label)}</button>;
}
function jpegFrom(canvas,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('تعذّرت قراءة الصورة')),'image/jpeg',quality));
}
async function sendResult(file,kind){
  if(!file.size||!native.begin(kind,file.size))throw Error('تعذّر تعديل الوسائط');
  try{
    for(let start=0;start<file.size;start+=192*1024){
      const bytes=new Uint8Array(await file.slice(start,start+192*1024).arrayBuffer());
      let text='';
      for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
      if(!native.write(btoa(text)))throw Error('تعذّر تعديل الوسائط');
    }
    if(!native.finish())throw Error('تعذّر تعديل الوسائط');
  }catch(error){native.abort();throw error;}
}

function Studio(){
  const [mode,setMode]=useState('photo'),[look,setLook]=useState(naturalLook),[item,setItem]=useState(null);
  const [facing,setFacing]=useState('user'),[mic,setMic]=useState(true),[seconds,setSeconds]=useState(0);
  const [mirrored,setMirrored]=useState(false);
  const [ready,setReady]=useState(false),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const videoFilters=useVideoLookSupport();
  const [canvasFilters]=useState(supportedLookCanvas);
  const preview=useRef(null),image=useRef(null),mediaVideo=useRef(null),stream=useRef(null);
  const recorder=useRef(null),clock=useRef(null),control=useRef(null),permissionDenied=useRef(false);
  const mounted=useRef(true),working=useRef(false),micSetting=useRef(true);
  const cameraActive=camera&&!item;
  const displayedLook=mode==='video'&&!videoFilters&&cameraActive?naturalLook:look;

  useEffect(()=>{
    mounted.current=true;
    const timer=new AbortController();
    if(!camera){
      fetch('/source',{signal:timer.signal}).then(response=>{
        if(!response.ok)throw Error('تعذّر تعديل الوسائط');
        return response.blob();
      }).then(blob=>{
        if(mounted.current)setItem({blob,kind:inputKind,uri:URL.createObjectURL(blob)});
      }).catch(()=>{if(mounted.current)setError('تعذّر تعديل الوسائط');});
    }
    return ()=>{mounted.current=false;timer.abort();control.current?.abort();clearInterval(clock.current);};
  },[]);
  useEffect(()=>()=>{if(item)URL.revokeObjectURL(item.uri);},[item]);
  useEffect(()=>{
    if(!cameraActive)return;
    let current=true;
    setReady(false);
    async function openCamera(){
      async function access(audio){
        const size={width:{ideal:720},height:{ideal:1280}};
        try{return await navigator.mediaDevices.getUserMedia({video:{...size,facingMode:{exact:facing}},audio});}
        catch(error){
          if(error.name!=='OverconstrainedError'&&error.name!=='NotFoundError')throw error;
          if(!current)throw error;
          return navigator.mediaDevices.getUserMedia({video:{...size,facingMode:{ideal:facing}},audio});
        }
      }
      try{
        let handle;
        try{handle=await access(!permissionDenied.current);}
        catch(error){
          if(!current)return;
          if(error.name!=='NotAllowedError'&&error.name!=='NotFoundError')throw error;
          permissionDenied.current=true;
          handle=await access(false);
        }
        if(!current){handle.getTracks().forEach(track=>track.stop());return;}
        stream.current=handle;
        setMirrored((handle.getVideoTracks()[0]?.getSettings().facingMode||facing)==='user');
        for(const track of handle.getAudioTracks())track.enabled=micSetting.current;
        preview.current.srcObject=handle;
        await preview.current.play();
        if(current)setReady(true);
      }catch{if(current)setError('تعذّر فتح الكاميرا');}
    }
    void openCamera();
    return ()=>{
      current=false;
      for(const track of stream.current?.getTracks()||[])track.stop();
      stream.current=null;
    };
  },[cameraActive,facing]);

  async function capturePhoto(){
    if(!ready||working.current)return;
    working.current=true;setError('');
    const video=preview.current, canvas=document.createElement('canvas');
    const scale=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.round(video.videoWidth*scale);
    canvas.height=Math.round(video.videoHeight*scale);
    try{
      canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
      const blob=await jpegFrom(canvas,.93);
      if(mounted.current)setItem({kind:'photo',blob,uri:URL.createObjectURL(blob)});
    }catch{if(mounted.current)setError('تعذّرت قراءة الصورة');}
    finally{working.current=false;}
  }
  function toggleRecording(){
    if(recorder.current?.state==='recording'){recorder.current.stop();return;}
    if(!ready||working.current)return;
    const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm']
      .find(candidate=>globalThis.MediaRecorder?.isTypeSupported(candidate));
    if(!type||(!type.startsWith('video/mp4')&&!videoFilters)){
      setError('هذا الجهاز لا يدعم تسجيل الفيديو بالفلاتر');return;
    }
    const chunks=[];
    let size=0,failed=false;
    setError('');
    try{
      const recording=new MediaRecorder(stream.current,{mimeType:type,videoBitsPerSecond:1800000,audioBitsPerSecond:96000});
      const stop=()=>{if(recording.state==='recording')recording.stop();};
      recording.ondataavailable=event=>{
        size+=event.data.size;
        if(event.data.size)chunks.push(event.data);
        if(size>=maxShortBytes-1024*1024)stop();
      };
      recording.onerror=()=>{failed=true;stop();clearInterval(clock.current);if(mounted.current){setError('تعذّر تسجيل الفيديو');setRecording(false);}};
      recording.onstop=()=>{
        clearInterval(clock.current);
        if(!mounted.current||failed)return;
        setRecording(false);
        if(!size||size>maxShortBytes){setError('تعذّر تسجيل الفيديو');return;}
        const blob=new Blob(chunks,{type:recording.mimeType.split(';')[0]});
        setItem({kind:'video',blob,uri:URL.createObjectURL(blob)});
      };
      recording.start(400);recorder.current=recording;setRecording(true);setSeconds(0);
      const start=Date.now();
      clock.current=setInterval(()=>{
        const elapsed=Math.floor((Date.now()-start)/1000);
        setSeconds(elapsed);
        if(elapsed>=178)stop();
      },250);
    }catch{setError('تعذّر تسجيل الفيديو');}
  }

  async function apply(){
    if(!item||working.current)return;
    working.current=true;setBusy(true);setError('');
    const stop=new AbortController();
    control.current=stop;
    try{
      const detector=faceLook(look.id)?await getFaceDetector(look.id):null;
      stop.signal.throwIfAborted();
      let file;
      if(item.kind==='photo'){
        if(!image.current?.naturalWidth)throw Error('تعذّرت قراءة الصورة');
        const canvas=renderLookImage(image.current,look,detector);
        for(const quality of compression){
          file=await jpegFrom(canvas,quality);
          if(file.size<=640*1024)break;
        }
        if(file.size>640*1024)throw Error('حجم الصور كبير جدًا');
      }else{
        file=new File([item.blob],'clipi-camera.'+(item.blob.type==='video/mp4'?'mp4':'webm'),{type:item.blob.type});
        if(changedLook(look)||item.blob.type!=='video/mp4'){
          const {exportShortLook}=await import('./short-look-export.mjs');
          file=await exportShortLook(file,look,stop.signal,detector);
        }
        const problem=await checkShortVideo(file);if(problem)throw Error(problem.error);
      }
      if(mounted.current)await sendResult(file,item.kind);
    }catch(error){if(mounted.current&&!stop.signal.aborted)setError(/^[\u0600-\u06ff]/.test(error.message)?error.message:'تعذّر تعديل الوسائط');}
    finally{working.current=false;if(mounted.current)setBusy(false);}
  }

  const allowsLook=canvasFilters&&(cameraActive?(mode==='photo'||videoFilters):item?.kind==='photo'||videoFilters);
  const backdrop=item?.kind==='photo'?image:item?mediaVideo:preview;
  return <main className="filter-screen">
    <div className={'filter-preview'+(cameraActive?' capture'+(mirrored?' is-front':''):'')}>
      {cameraActive&&<video ref={preview} muted autoPlay playsInline/>}
      {item?.kind==='photo'&&<img ref={image} src={item.uri} alt=""/>}
      {item?.kind==='video'&&<video ref={mediaVideo} src={item.uri} loop muted autoPlay playsInline/>}
      {allowsLook&&<LookPreview key={cameraActive?facing:item?.uri} source={backdrop} value={displayedLook} fit="contain"
        onHairScaleChange={busy||recording?undefined:hairScale=>setLook(current=>({...current,hairScale}))}/>}
    </div>
    <div className="filter-top">
      <Button label="الرجوع" glyph="×" disabled={busy} action={()=>native.close()}/>
      {recording&&<span className="filter-clock">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} / 3:00</span>}
      {cameraActive&&<><Button label={mic?'كتم الميكروفون':'تشغيل الميكروفون'} glyph={mic?'♫':'×♫'} action={()=>{
        micSetting.current=!mic;setMic(!mic);
        for(const track of stream.current?.getAudioTracks()||[])track.enabled=!mic;
      }}/>
      <Button label="تبديل الكاميرا" glyph="↻" disabled={recording} action={()=>{setError('');setFacing(value=>value==='user'?'environment':'user');}}/></>}
    </div>
    <section className="filter-dock">
      {!!error&&<p className="filter-status" role="alert">{ui(error)}</p>}
      {allowsLook&&<LookStrip value={displayedLook} onChange={setLook} disabled={busy||recording}/>}
      {cameraActive?<><div className="filter-modes">
        <Button label="صور" disabled={recording} selected={mode==='photo'} action={()=>{setError('');setMode('photo');}}/>
        <Button label="فيديو" disabled={recording} selected={mode==='video'} action={()=>{setError('');setMode('video');if(!videoFilters)setLook(naturalLook);}}/>
      </div><button type="button" className={'filter-shutter '+mode+(recording?' recording':'')}
        disabled={!ready} aria-label={ui(mode==='photo'?'التقاط صورة':recording?'إيقاف التسجيل':'بدء التسجيل')}
        onClick={mode==='photo'?capturePhoto:toggleRecording}><span aria-hidden="true"/></button></>:
        item&&<div className="filter-modes">
          {camera&&<Button label="إعادة التصوير" disabled={busy} action={()=>{setItem(null);setError('');}}/>}
          <Button label={busy?'جارٍ تجهيز المقطع…':'تطبيق الفلتر'} disabled={busy} primary action={apply}/>
        </div>}
    </section>
  </main>;
}

createRoot(document.getElementById('root')).render(params.get('soundtrack')==='1'
  ? <SoundtrackStudio onApply={sendResult} onClose={()=>native.close()}/>
  : <Studio/>);

import {ui as localizeRaw} from './interface-language.mjs';
import React,{useEffect} from 'react';
import {createPortal} from 'react-dom';

export const createOwnerId=()=>crypto.randomUUID();
const types={image:'image/jpeg,image/png,image/webp',video:'video/mp4',audio:'audio/mpeg,audio/wav'};
export function pickOwnerFile(kind,allowWebm=false){
  return new Promise(resolve=>{
    const input=document.createElement('input');
    input.type='file';
    input.accept=kind==='video'&&allowWebm?types.video+',video/webm,.webm':types[kind];
    input.hidden=true;
    const finish=()=>{
      const blob=input.files?.[0];
      input.remove();
      if(!blob){resolve(null);return;}
      const uri=URL.createObjectURL(blob);
      resolve({blob,uri,size:blob.size,release:()=>URL.revokeObjectURL(uri)});
    };
    input.addEventListener('change',finish,{once:true});
    input.addEventListener('cancel',finish,{once:true});
    document.body.append(input);
    input.click();
  });
}
export async function uploadOwnerFile(endpoint,credentials,kind,file,allowWebm=false){
  const token=await credentials();
  const response=await fetch(endpoint+'/owner-media?kind='+kind+(kind==='video'&&allowWebm?'&purpose=pi-gift':''),{
    method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},body:file.blob,
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.path)throw Error(result.error||'تعذّر رفع الملف');
  return result.path;
}

export function PreviewClip({video,image,audio,loop,seconds,full,onDone}){
  useEffect(()=>{
    if(loop)return;
    const timer=setTimeout(onDone,seconds*1000);
    return ()=>clearTimeout(timer);
  },[loop,seconds,onDone]);
  const style={width:'100%',height:'100%',objectFit:'contain',position:'absolute',inset:0};
  const content=<>{video?<video src={video} muted={loop||Boolean(audio)} loop={loop} autoPlay playsInline style={style}
    onEnded={loop?undefined:onDone}/>:image&&<img src={image} alt="" style={style}/>}
    {audio&&<audio src={audio} autoPlay/>}</>;
  return full?createPortal(<div role="dialog" aria-modal="true" aria-label={localizeRaw("معاينة الدخولية")} style={{position:'fixed',inset:0,zIndex:10000,background:'#050b17'}}>
    {content}<button type="button" onClick={onDone} style={{position:'absolute',top:16,right:16}}>{localizeRaw("إغلاق")}</button>
  </div>,document.body):content;
}

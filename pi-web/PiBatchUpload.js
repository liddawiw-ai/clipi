import React,{useEffect,useRef,useState} from 'react';
import {ui,uiError} from './interface-language.mjs';
import {queuePiVideo} from './PiShortUpload';
import {shortProfile} from './photo';
import {PolicyModal} from './PolicySheet';
import {runUploadBatch} from './pi-batch-queue.mjs';

export default function PiBatchUpload({files,endpoint,request,getToken,viewer,onCancel,onDone}){
  const [items,setItems]=useState(()=>files.map(file=>({file,title:file.name.replace(/\.[^.]+$/,'').slice(0,100),job:{id:crypto.randomUUID(),parts:[]},state:'queued',progress:0,allowDownload:false,started:false})));
  const [accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[policy,setPolicy]=useState(null);
  const ref=useRef(null),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;ref.current?.abort();};},[]);
  const patch=(id,changes)=>{if(alive.current)setItems(old=>old.map(item=>item.file===id?{...item,...changes}:item));};
  async function publish(){
    if(ref.current||!accepted||!viewer?.uid)return;
    const controller=new AbortController();ref.current=controller;setBusy(true);
    try{
      const profile=await shortProfile(viewer);
      await runUploadBatch(items.filter(item=>item.state!=='submitted'),async item=>{
        patch(item.file,{state:'queued',error:'',started:true});
        try{
          const result=await queuePiVideo({endpoint,request,getToken,file:item.file,job:item.job,title:item.title,cues:[],overlay:'',allowDownload:item.allowDownload,profile,signal:controller.signal,
            onWaiting:()=>patch(item.file,{state:'waiting'}),
            onProgress:(sent,total)=>patch(item.file,{state:'uploading',progress:Math.floor(100*sent/total)})});
          if(!['processing','ready','failed','cleaning'].includes(result.state))throw Error('تعذّر رفع الفيديو');
          patch(item.file,{state:'submitted',progress:100});
        }catch(error){patch(item.file,{state:controller.signal.aborted?'queued':'error',error:controller.signal.aborted?'':uiError(error,'تعذّر رفع الفيديو')});}
      },controller.signal);
    }catch(error){if(!controller.signal.aborted&&alive.current)setItems(old=>old.map(item=>item.state==='submitted'?item:{...item,state:'error',error:uiError(error)}));}
    finally{ref.current=null;if(alive.current)setBusy(false);}
  }
  const done=items.every(item=>item.state==='submitted');
  const labels={queued:'بانتظار الرفع',waiting:'بانتظار توفر مساحة للرفع. سيبدأ الفيديو تلقائيًا.',uploading:'جارٍ رفع الفيديو…',submitted:'تم إرسال الفيديو للمعالجة',error:'تعذّر رفع الفيديو'};
  return <main className="clipi-video-workspace" dir="auto" style={{overflowY:'auto',padding:'12px 16px'}}>
    <header className="clipi-video-header"><button type="button" disabled={busy} onClick={onCancel} aria-label={ui('رجوع')}>×</button><h2>{ui('رفع فيديوهات متعددة')} ({items.length})</h2><span/></header>
    <p>{ui('بعد الرفع، تابع حالة الفيديو من «فيديوهاتي».')}</p>
    <p role="status">{items.filter(item=>item.state==='submitted').length} / {items.length}</p>
    <div style={{display:'grid',gap:12}}>
      {items.map((item,index)=><section key={index} style={{background:'#20272c',padding:12,borderRadius:12}}>
        <bdi style={{display:'block',overflowWrap:'anywhere'}}>{item.file.name}</bdi>
        <label>{ui('عنوان الفيديو')}<input value={item.title} maxLength={100} disabled={busy||item.state==='submitted'||item.job.parts.length>0} onChange={e=>patch(item.file,{title:e.target.value})} style={{width:'100%'}} /></label>
        <label className="clipi-publish-consent"><input type="checkbox" role="switch" checked={item.allowDownload} disabled={busy||item.started}
          onChange={e=>patch(item.file,{allowDownload:e.target.checked})}/>{ui('السماح بتنزيل الفيديو')}</label>
        <p role="status">{ui(labels[item.state])} {item.state==='uploading'?item.progress+'%':''}</p>
        {item.error&&<p>{item.error}</p>}
      </section>)}
    </div>
    <div style={{display:'flex',gap:12,padding:'12px 0'}}><button onClick={()=>setPolicy('terms')}>{ui('شروط الخدمة')}</button><button onClick={()=>setPolicy('privacy')}>{ui('سياسة الخصوصية')}</button></div>
    <label className="clipi-publish-consent"><input type="checkbox" checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)}/>{ui('أوافق على شروط نشر المقطع وإتاحة مشاركته')}</label>
    {done?<button className="clipi-publish-button" onClick={()=>onDone(null)}>{ui('تم')}</button>:busy?<button className="clipi-publish-button" onClick={()=>ref.current?.abort()}>{ui('إيقاف الرفع مؤقتًا')}</button>:<button className="clipi-publish-button" disabled={!accepted} onClick={publish}>{ui('نشر الفيديوهات')}</button>}
    <PolicyModal page={policy} endpoint={endpoint} onClose={()=>setPolicy(null)}/>
  </main>;
}

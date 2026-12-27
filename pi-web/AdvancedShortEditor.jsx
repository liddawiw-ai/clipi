import React,{useState,useEffect,useRef} from 'react';
import {ui} from './interface-language.mjs';
import {shortProfile} from './photo';
import {validateEditProject,editDuration} from '../worker/short-edit-manifest.mjs';
import {loadAdvancedDraft,saveAdvancedDraft,clearAdvancedDraft} from './advanced-editor-draft.mjs';
import {uploadEditor} from './advanced-editor-upload.mjs';
import {PolicyModal} from './PolicySheet';
import './advanced-editor.css';
const empty=()=>({files:[],sources:[],manifest:{version:1,segments:[],overlays:[],audio:[],cover:{time:0,title:'',font:'sans',color:'#FFFFFF',x:.5,y:.8,size:.08}},title:'',allowDownload:false});
const options={filter:['normal','cinematic','warm','cool','mono','vivid'],effect:['none','vignette','fade'],font:['sans','serif','bold'],sticker:['star','heart','sparkle','crown'],sound:['whoosh','chime','impact']};
const labels={normal:'طبيعي',cinematic:'سينمائي',warm:'دافئ',cool:'بارد',mono:'أبيض وأسود',vivid:'ألوان زاهية',none:'بدون',vignette:'تعتيم الأطراف',fade:'ظهور تدريجي',sans:'خط عادي',serif:'خط كلاسيكي',bold:'خط عريض',star:'نجمة',heart:'قلب',sparkle:'لمعة',crown:'تاج',whoosh:'اندفاع',chime:'رنين',impact:'ضربة'};
const seconds=n=>Math.round(n*1000)/1000;
const total=p=>p.files.reduce((n,f)=>n+f.size,0);
const metadata=file=>new Promise(resolve=>{
 const node=document.createElement(file.type.startsWith('audio/')?'audio':'video'),url=URL.createObjectURL(file);
 let finished=false;
 const done=()=>{if(finished)return;finished=true;clearTimeout(timer);const d=node.duration;node.removeAttribute('src');node.load();URL.revokeObjectURL(url);resolve(Number.isFinite(d)&&d>0?seconds(d):null);};
 const timer=setTimeout(done,7000);node.preload='metadata';node.onloadedmetadata=done;node.onerror=done;node.src=url;
});
function Num({label,value,onChange,min=0,max=180,step=.1,disabled=false}){return <label>{ui(label)}<input type="number" aria-label={ui(label)} {...{min,max,step,disabled}} value={value} onChange={e=>{const v=Number(e.target.value);if(Number.isFinite(v))onChange(Math.min(max,Math.max(min,v)));}}/></label>}
function Select({label,value,values,onChange,disabled=false}){return <label>{ui(label)}<select aria-label={ui(label)} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}>{values.map(v=><option value={v} key={v}>{ui(labels[v]||String(v))}</option>)}</select></label>}
function Color({value,onChange,disabled}){return <label>{ui('لون النص')}<input type="color" aria-label={ui('لون النص')} value={value} disabled={disabled} onChange={e=>onChange(e.target.value.toUpperCase())}/></label>}
function Position({item,onChange,sticker=false,disabled}){return <div className="clipi-editor-fields">
 <Num label="الموقع الأفقي" value={item.x} min={0} max={1} step={.05} disabled={disabled} onChange={x=>onChange({x})}/>
 <Num label="الموقع العمودي" value={item.y} min={0} max={1} step={.05} disabled={disabled} onChange={y=>onChange({y})}/>
 <Num label="الحجم" value={item.size} min={sticker?.05:.025} max={sticker?.4:.18} step={.01} disabled={disabled} onChange={size=>onChange({size})}/>
 </div>}
const localFilters={normal:'none',cinematic:'contrast(1.1) saturate(.86)',warm:'sepia(.18)',cool:'hue-rotate(12deg)',mono:'grayscale(1)',vivid:'saturate(1.35)'};
const statusText={uploading:'جارٍ رفع الفيديو…',queued:'بانتظار دور التحويل',preparing:'جارٍ تجهيز الملف على الخادم…',encoding:'جارٍ تحويل الفيديو…',publishing:'جارٍ تجهيز المعاينة النهائية…',preview:'المعاينة النهائية جاهزة',failed:'تعذّر تحويل الفيديو',ready:'الفيديو جاهز للعرض'};
export default function AdvancedShortEditor({endpoint,request,getToken,viewer,onBack,onDone,initialFile=null,replaceClip=null,seriesSlot=null,seriesRevision=null}){
 const uid=viewer?.uid,draftKey=uid&&(seriesSlot?uid+'|viewer-zero|'+seriesSlot:replaceClip?uid+'|replace|'+replaceClip:uid);
 const [project,setProject]=useState(()=>seriesSlot?{...empty(),seriesSlot,seriesRevision,title:'Viewer Zero · '+Math.ceil(seriesSlot/20)+' / '+(((seriesSlot-1)%20)+1),allowDownload:false}:empty()),[job,setJob]=useState(null),[status,setStatus]=useState(null),[busy,setBusy]=useState(false),
 [recovery,setRecovery]=useState([]),[restoring,setRestoring]=useState(true),[notice,setNotice]=useState(''),[accepted,setAccepted]=useState(false),[policy,setPolicy]=useState(null),
 [selected,setSelected]=useState(0),[preview,setPreview]=useState(null),[cover,setCover]=useState(null),[uploadPercent,setUploadPercent]=useState(null);
 const alive=useRef(true),control=useRef(null),player=useRef(null),locked=!!job||busy||restoring,posting=useRef(false);
 const [sourceUrl,setSourceUrl]=useState(null),[legacyTime,setLegacyTime]=useState(0);
 const legacyCaption=(project.legacyCues||[]).filter(c=>legacyTime>=c.at&&legacyTime<c.at+5).at(-1)?.text;
 const duration=editDuration(project.manifest),valid=validateEditProject(project.sources,project.manifest,total(project));
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;control.current?.abort();};},[]);
 const setManifest=fn=>setProject(p=>({...p,manifest:fn(p.manifest)}));
 const patchSegment=(index,patch)=>setManifest(m=>({...m,segments:m.segments.map((s,i)=>i===index?{...s,...patch}:s)}));
 const patchOverlay=(index,patch)=>setManifest(m=>({...m,overlays:m.overlays.map((s,i)=>i===index?{...s,...patch}:s)}));
 const patchAudio=(index,patch)=>setManifest(m=>({...m,audio:m.audio.map((s,i)=>i===index?{...s,...patch}:s)}));
 const patchCover=patch=>setManifest(m=>({...m,cover:{...m.cover,...patch}}));
 async function addFiles(files,kind='video'){
   if(!files.length)return;
   setBusy(true);setNotice('');
   try{
    const added=[];for(const file of files.slice(0,8-project.files.length)){
      if(!file.size)continue;
      const duration=await metadata(file);added.push({file,source:{kind,size:file.size,duration}});
    }
    if(!alive.current)return;
    setProject(p=>{
      let remaining=180-editDuration(p.manifest);const segments=[...p.manifest.segments];let offset=p.files.length;
      for(const item of added){if(kind==='video'&&remaining>=.05){const out=Math.max(.05,Math.min(remaining,item.source.duration??Math.min(remaining,10)));segments.push({source:offset,in:0,out:seconds(out),speed:1,volume:1,filter:'normal',effect:'none'});remaining-=out;}offset++;}
      return {...p,files:[...p.files,...added.map(x=>x.file)],sources:[...p.sources,...added.map(x=>x.source)],manifest:{...p.manifest,segments}};
    });
   }catch(e){if(alive.current)setNotice(ui(e.message||'تعذّر اختيار الملف'));}finally{if(alive.current)setBusy(false);}
 }
 useEffect(()=>{let active=true;
   if(!uid){setRestoring(false);return;}
   loadAdvancedDraft(draftKey).then(value=>{
     if(!active)return;
     if(value?.project){setProject({...value.project,allowDownload:replaceClip?value.project.allowDownload===true:false});setJob(value.job||null);setAccepted(!!value.accepted);setNotice(ui('تم استرجاع مسودتك'));}
     else if(replaceClip){
       return (async()=>{
         const info=await request('/account-number',{op:'shortEditSource',clip:replaceClip});
         if(!/^[a-f0-9]{64}$/.test(info.revision)||info.url!=='/shorts/editor-source/'+replaceClip+'?revision='+info.revision||!Number.isSafeInteger(info.size)||info.size<1||info.size>256*1024*1024)throw Error(ui('ملف الفيديو غير متاح'));
         const token=await getToken(),response=await fetch(endpoint+info.url,{headers:{Authorization:'Bearer '+token}});
         if(!response.ok||Number(response.headers.get('Content-Length'))!==info.size)throw Error(ui('ملف الفيديو غير متاح'));
         const data=await response.blob();
         if(data.size!==info.size)throw Error(ui('ملف الفيديو غير متاح'));
         const file=new File([data],'clipi.mp4',{type:'video/mp4'}),d=await metadata(file);
         if(!active)return;if(!d)throw Error(ui('تعذّر قراءة ملف الفيديو'));
         const project={...empty(),files:[file],sources:[{kind:'video',size:file.size,duration:d}],title:info.title,allowDownload:info.allowDownload,replaceClip,replaceRevision:info.revision,legacyOverlay:info.overlay||'',legacyCues:info.cues||[]};
         project.manifest.segments=[{source:0,in:0,out:Math.min(d,180),speed:1,volume:1,filter:'normal',effect:'none'}];
         setProject(project);
       })();
     }else if(initialFile){void addFiles([initialFile]);}
   }).catch(()=>{if(active)setNotice(ui('تعذّرت قراءة المسودة المحلية'))}).finally(()=>{if(active)setRestoring(false)});
   return()=>{active=false};
 },[draftKey]);
 const segment=project.manifest.segments[Math.min(selected,Math.max(0,project.manifest.segments.length-1))];
 const activeFile=segment&&project.files[segment.source];
 useEffect(()=>{if(!activeFile){setSourceUrl(null);return}const url=URL.createObjectURL(activeFile);setSourceUrl(url);return()=>URL.revokeObjectURL(url);},[activeFile]);
 useEffect(()=>{if(!player.current||!segment)return;const v=player.current;v.playbackRate=segment.speed;v.volume=segment.volume;if(v.readyState)v.currentTime=segment.in;},[segment?.source,segment?.in,segment?.speed,segment?.volume]);
 async function persist(nextJob=job){if(uid)await saveAdvancedDraft(draftKey,{project,job:nextJob,accepted});}
 async function keep(){try{await persist();setNotice(ui('تم حفظ المسودة على هذا الجهاز'));}catch(e){setNotice(ui('تعذّر حفظ المسودة'));}}
 async function refreshRecovery(){if(!uid)return;try{const r=await request('/account-number',{op:'shortEditList'});if(alive.current)setRecovery(Array.isArray(r.items)?r.items.filter(item=>(item.replaceClip??null)===(replaceClip??null)&&(item.seriesSlot??null)===(seriesSlot??null)):[]);}catch{}}
 useEffect(()=>{if(!restoring&&!job)void refreshRecovery();},[uid,job?.id,restoring]);
 async function recoverCancel(item){if(busy||!window.confirm(ui('حذف المعاينة الخاصة من الخادم؟')))return;setBusy(true);try{await request('/account-number',{op:'shortEditCancel',id:item.id});await refreshRecovery();}catch(e){setNotice(ui(e.message||'انتظر اكتمال المعالجة أولاً'));}finally{setBusy(false);}}
 function recover(item){if(project.files.length&&(!replaceClip||!window.confirm(ui('استرجاع مهمة التحرير'))))return;const next={id:item.id,parts:[],recovered:true,replaceClip:item.replaceClip,seriesSlot:item.seriesSlot};setProject(empty());setJob(next);setStatus(item);setAccepted(true);saveAdvancedDraft(draftKey,{project:empty(),job:next,accepted:true}).catch(()=>{});}
 const requestStatus=async(id,signal)=>request('/account-number',{op:'shortEditStatus',id},signal);
 useEffect(()=>{
   if(!job?.id)return;let active=true,timer;const abort=new AbortController();
   const poll=async()=>{try{const next=await requestStatus(job.id,abort.signal);if(active)setStatus(next);}catch(e){if(active&&(e?.status===404||e?.code==='PI_SHORT_UPLOAD_EXPIRED')){setStatus({state:'expired'});setNotice(ui('انتهت جلسة رفع المسودة'));}}finally{if(active)timer=setTimeout(poll,10000);}};
   poll();return()=>{active=false;clearTimeout(timer);abort.abort();};
 },[job?.id,request]);
 useEffect(()=>{
   if(!status?.previewReady||!job?.id)return;const abort=new AbortController();let a,b;
   async function get(path,max){
    const expected='/shorts/editor-preview/'+job.id;
    if(path!==expected&&path!==expected+'?poster=1')throw Error('Unexpected preview address');
    const token=await getToken();const response=await fetch(endpoint+path,{headers:{Authorization:'Bearer '+token},signal:abort.signal});
    if(!response.ok)throw Error(ui('المعاينة غير متاحة'));
    const length=Number(response.headers.get('Content-Length'));
    if(!Number.isFinite(length)||length<1||length>max)throw Error(ui('حجم المعاينة غير صالح'));
    const blob=await response.blob();if(blob.size!==length)throw Error(ui('المعاينة غير مكتملة'));return URL.createObjectURL(blob);
   }
   (async()=>{try{[a,b]=await Promise.all([get(status.previewUrl,64*1024*1024),get(status.posterUrl,1024*1024)]);if(!abort.signal.aborted){setPreview(a);setCover(b);}else{URL.revokeObjectURL(a);URL.revokeObjectURL(b);}
   }catch(e){if(!abort.signal.aborted)setNotice(ui(e.message||'المعاينة غير متاحة'));}})();
   return()=>{abort.abort();if(a)URL.revokeObjectURL(a);if(b)URL.revokeObjectURL(b);setPreview(null);setCover(null);};
 },[job?.id,status?.previewReady,status?.previewUrl,status?.posterUrl,endpoint]);
 function removeUnusedSource(index){
  setProject(p=>{
    if(p.manifest.segments.some(x=>x.source===index)||p.manifest.audio.some(x=>x.kind==='source'&&x.source===index))return p;
    const reindex=x=>({...x,source:x.source>index?x.source-1:x.source});
    return {...p,files:p.files.filter((_,i)=>i!==index),sources:p.sources.filter((_,i)=>i!==index),
      manifest:{...p.manifest,segments:p.manifest.segments.map(reindex),audio:p.manifest.audio.map(x=>x.kind==='source'?reindex(x):x)}};
  });
 }
 function move(i,delta){setManifest(m=>{const arr=[...m.segments],j=i+delta;if(j<0||j>=arr.length)return m;[arr[i],arr[j]]=[arr[j],arr[i]];return {...m,segments:arr};});setSelected(Math.max(0,Math.min(project.manifest.segments.length-1,i+delta)));}
 function split(i){const item=project.manifest.segments[i],mid=seconds(player.current?.currentTime??(item.in+item.out)/2);if(mid<=item.in+.05||mid>=item.out-.05||project.manifest.segments.length>=12){setNotice(ui('اختر نقطة داخل المقطع للتقسيم'));return;}
  setManifest(m=>({...m,segments:[...m.segments.slice(0,i),{...item,out:mid},{...item,in:mid},...m.segments.slice(i+1)]}));}
 function coverAt(){
   if(!segment||!player.current)return;
   const before=project.manifest.segments.slice(0,selected).reduce((n,s)=>n+(s.out-s.in)/s.speed,0);
   patchCover({time:seconds(before+(Math.min(segment.out,Math.max(segment.in,player.current.currentTime))-segment.in)/segment.speed)});
 }
 async function render(){
   if(posting.current||busy||!valid||!accepted||!uid||(seriesSlot&&project.seriesSlot!==seriesSlot)||(replaceClip&&project.replaceClip!==replaceClip))return;
   posting.current=true;setBusy(true);setNotice('');const next=job||{id:crypto.randomUUID(),parts:[],replaceClip:project.replaceClip};
   setJob(next);const abort=new AbortController();control.current=abort;
   try{await persist(next);const result=await uploadEditor({request,getToken,endpoint,project,job:next,
      profile:await shortProfile(viewer),signal:abort.signal,onReceipt:j=>persist(j),
      onWaiting:()=>setNotice(ui('بانتظار توفر مساحة للرفع. سيبدأ الفيديو تلقائيًا.')),
      onProgress:(sent,all)=>setUploadPercent(Math.min(99,Math.floor(100*sent/all)))});
      if(alive.current){setStatus(await requestStatus(next.id,abort.signal));setUploadPercent(null);setNotice('');}
   }catch(e){if(alive.current&&e.name!=='AbortError'){if(e.code==='SHORT_EDIT_STALE'){setNotice(ui('تغير الفيديو. افتح النسخة الحالية.'));}if(e.code==='PI_SHORT_UPLOAD_EXPIRED'){setJob(null);setStatus(null);await persist(null).catch(()=>{});}setNotice(ui(e.message||'تعذّر رفع ملف التحرير'));}}
   finally{posting.current=false;control.current=null;if(alive.current)setBusy(false);}
 }
 async function cancel(){
   if(!job||busy)return;setBusy(true);try{await request('/account-number',{op:'shortEditCancel',id:job.id});setJob(null);setStatus(null);setPreview(null);setCover(null);await persist(null);setNotice(ui('يمكنك تعديل المسودة وإعادة المعاينة'));}
   catch(e){if(replaceClip&&e.status===404){setJob(null);setStatus(null);await persist(null);}else setNotice(ui(e.message||'انتظر اكتمال المعالجة أولاً'));}finally{setBusy(false);}
 }
 async function retry(){if(!job||busy)return;setBusy(true);try{await request('/account-number',{op:'shortEditRetry',id:job.id});setStatus(await requestStatus(job.id));}catch(e){setNotice(ui(e.message));}finally{setBusy(false);}}
 async function publish(){if(!job||!status?.previewReady||!preview||!cover||busy)return;if(seriesSlot&&!window.confirm(ui('انشر هذه الحلقة الخاصة فقط في السلسلة؟ الفيديوهات العامة السابقة لن تتغير.')))return;setBusy(true);try{const result=await request('/account-number',{op:'shortEditPublish',id:job.id,...(!replaceClip&&!seriesSlot?{allowDownload:project.allowDownload===true}:{})});if(result?.id!==job.id||result.state!=='ready')throw Error(ui('تعذّر نشر المعاينة'));
   await clearAdvancedDraft(draftKey).catch(()=>{});if(result.clip?.id!==(replaceClip||job.id))throw Error(ui('تعذّر نشر المعاينة'));if(seriesSlot&&result.seriesSlot!==seriesSlot)throw Error(ui('تعذّر نشر المعاينة'));onDone?.(result.clip.id);
 }catch(e){setNotice(ui(e.message||'تعذّر نشر المعاينة'));}finally{setBusy(false);}}
 async function discard(){if(job||busy)return;await clearAdvancedDraft(draftKey);if(replaceClip||seriesSlot){onBack?.();return;}setProject(empty());setAccepted(false);setNotice('');}
 const timeRange=(item,patch)=> <div className="clipi-editor-fields"><Num label="من ثانية" value={item.start} max={Math.max(0,duration-.01)} disabled={locked} onChange={start=>patch({start})}/>
  <Num label="إلى ثانية" value={item.end} max={Math.max(0,duration)} disabled={locked} onChange={end=>patch({end})}/></div>;
 return <main className="clipi-advanced-editor" dir="auto">
 <header><button type="button" onClick={()=>{control.current?.abort();onBack?.();}} aria-label={ui('رجوع')}>×</button><h2>{ui('محرر الفيديو المتقدم')}</h2><button onClick={keep} disabled={busy||restoring}>{ui('حفظ المسودة')}</button></header>
 {seriesSlot&&<aside><p>Viewer Zero · {ui('الحلقة')} {((seriesSlot-1)%20)+1} · {ui('الجزء')} {Math.ceil(seriesSlot/20)}</p><p>{ui('هذه نسخة خاصة بالسلسلة. أي فيديو سابق منشور للعامة سيبقى متاحًا ولا ينتقل إلى السلسلة تلقائيًا.')}</p></aside>}
 {replaceClip&&<p>{ui('سيبقى الفيديو منشورًا حتى تعتمد المعاينة الجديدة.')}</p>}
 {restoring&&<p>{ui('جارٍ تجهيز المسودة…')}</p>}
 {preview?<section><h3>{ui('المعاينة النهائية قبل النشر')}</h3><div style={{position:'relative'}}><video controls playsInline src={preview} poster={cover||undefined} onTimeUpdate={e=>setLegacyTime(e.currentTarget.currentTime)}/>{replaceClip&&project.legacyOverlay&&<span className="clipi-existing-preview-overlay">{project.legacyOverlay}</span>}{replaceClip&&legacyCaption&&<span className="clipi-existing-preview-caption">{legacyCaption}</span>}</div>{cover&&<><h4>{ui('غلاف الفيديو النهائي')}</h4><img className="clipi-editor-cover" src={cover} alt={ui('غلاف الفيديو النهائي')}/></>}</section>:
 sourceUrl&&<section><h3>{ui('معاينة المقطع الأصلي')}</h3><video ref={player} playsInline controls src={sourceUrl} style={{filter:localFilters[segment?.filter]}} onLoadedMetadata={()=>{if(player.current&&segment){player.current.currentTime=segment.in;player.current.playbackRate=segment.speed;player.current.volume=segment.volume;}}} onTimeUpdate={()=>{if(player.current&&segment&&player.current.currentTime>=segment.out)player.current.pause();}}/><p>{ui('المعاينة المركبة الدقيقة تظهر بعد تجهيزها على الخادم.')}</p></section>}
 {status&&<section role="status"><strong>{ui(statusText[status.phase]||statusText[status.state]||'جارٍ تحويل الفيديو…')}</strong>
   {status.phase==='queued'&&status.queuePosition!=null&&<span> · {ui('الترتيب')} {status.queuePosition}</span>}
   {Number.isInteger(status.percent)&&status.percent>=0&&status.percent<=100&&<><span> · {status.percent}%</span><progress max="100" value={status.percent}/></>}
 </section>}
 {uploadPercent!==null&&<p role="status">{ui('جارٍ رفع الفيديو…')} {uploadPercent}% <progress max="100" value={uploadPercent}/></p>}
 {!!notice&&<p role="status">{notice}</p>}
 {!job&&<>
 {recovery.length>0&&<section><h3>{ui('مسودات التحرير على الخادم')}</h3>{recovery.map(item=><article key={item.id}><bdi>{item.title||ui('فيديو')}</bdi> · {ui(statusText[item.phase]||'جارٍ تحويل الفيديو…')}
  {item.state!=='uploading'&&<button disabled={busy||!!project.files.length&&!replaceClip} onClick={()=>recover(item)}>{ui('استرجاع مهمة التحرير')}</button>}
  {item.canCancel&&<button disabled={busy} onClick={()=>recoverCancel(item)}>{ui('إلغاء المعاينة والعودة للتحرير')}</button>}
 </article>)}</section>}
 <section><h3>{ui('المقاطع والتسلسل')} · {duration.toFixed(1)}s</h3>
   <label className="clipi-editor-file">{ui('إضافة مقاطع فيديو')}<input type="file" accept="video/*" multiple disabled={locked||project.files.length>=8} onChange={e=>{void addFiles([...e.target.files],'video');e.target.value='';}}/></label>
   {project.sources.map((source,index)=><div key={index} className="clipi-editor-assets"><bdi>{project.files[index]?.name}</bdi>
    <button disabled={locked||project.manifest.segments.some(x=>x.source===index)||project.manifest.audio.some(x=>x.kind==='source'&&x.source===index)} onClick={()=>removeUnusedSource(index)}>{ui('إزالة الملف غير المستخدم')}</button></div>)}
   {project.sources.some(x=>x.kind==='video')&&<button disabled={locked||project.manifest.segments.length>=12||duration>=179.95} onClick={()=>{const source=project.sources.findIndex(x=>x.kind==='video'),out=Math.min(project.sources[source].duration??10,180-duration);setManifest(m=>({...m,segments:[...m.segments,{source,in:0,out:seconds(out),speed:1,volume:1,filter:'normal',effect:'none'}]}));}}>{ui('إضافة نسخة من مقطع')}</button>}
   {project.manifest.segments.map((s,i)=><article key={i} className={selected===i?'clipi-editor-selected':''}><button onClick={()=>setSelected(i)}>{i+1} · {project.files[s.source]?.name}</button>
     <div className="clipi-editor-fields"><label>{ui('المقطع')}<select value={s.source} onChange={e=>{const source=Number(e.target.value);patchSegment(i,{source,in:0,out:Math.min(project.sources[source].duration??10,180)});}} disabled={locked}>{project.sources.map((x,j)=>x.kind==='video'?<option key={j} value={j}>{project.files[j]?.name}</option>:null)}</select></label>
     <Num label="بداية القص" value={s.in} max={Math.max(0,s.out-.05)} onChange={v=>patchSegment(i,{in:v})} disabled={locked}/>
     <Num label="نهاية القص" value={s.out} min={s.in+.05} max={project.sources[s.source]?.duration??86400} onChange={v=>patchSegment(i,{out:v})} disabled={locked}/>
     <label>{ui('السرعة')}<select aria-label={ui('السرعة')} value={s.speed} onChange={e=>patchSegment(i,{speed:Number(e.target.value)})} disabled={locked}>{[.5,.75,1,1.25,1.5,2].map(v=><option value={v} key={v}>{v}×</option>)}</select></label>
     <Num label="صوت المقطع" value={s.volume} min={0} max={1} step={.1} onChange={v=>patchSegment(i,{volume:v})} disabled={locked}/>
     <Select label="الفلاتر" value={s.filter} values={options.filter} onChange={filter=>patchSegment(i,{filter})} disabled={locked}/>
     <Select label="التأثير البصري" value={s.effect} values={options.effect} onChange={effect=>patchSegment(i,{effect})} disabled={locked}/></div>
     <div className="clipi-editor-buttons"><button disabled={i===0||locked} onClick={()=>move(i,-1)}>↑</button><button disabled={i===project.manifest.segments.length-1||locked} onClick={()=>move(i,1)}>↓</button>
     <button disabled={locked} onClick={()=>patchSegment(i,{volume:s.volume===0?1:0})}>{ui(s.volume===0?'تشغيل صوت المقطع':'كتم صوت المقطع')}</button>
     <button disabled={locked||selected!==i||project.manifest.segments.length>=12} onClick={()=>split(i)}>{ui('تقسيم عند الموضع الحالي')}</button>
     <button disabled={locked} onClick={()=>{setManifest(m=>({...m,segments:m.segments.filter((_,j)=>j!==i)}));setSelected(0);}}>{ui('حذف المقطع من التسلسل')}</button></div>
   </article>)}
 </section>
 <section><h3>{ui('النصوص والملصقات')}</h3><button disabled={!duration||project.manifest.overlays.length>=20} onClick={()=>setManifest(m=>({...m,overlays:[...m.overlays,{kind:'text',text:'',font:'sans',color:'#FFFFFF',start:0,end:Math.min(3,duration),x:.5,y:.5,size:.07}]}))}>{ui('إضافة نص على الفيديو')}</button>
 <button disabled={!duration||project.manifest.overlays.length>=20} onClick={()=>setManifest(m=>({...m,overlays:[...m.overlays,{kind:'sticker',sticker:'star',start:0,end:Math.min(3,duration),x:.5,y:.5,size:.15}]}))}>{ui('إضافة ملصق')}</button>
 {project.manifest.overlays.map((o,i)=><article key={i}>
   {o.kind==='text'?<><label>{ui('النص على الفيديو')}<textarea aria-label={ui('النص على الفيديو')} maxLength={160} value={o.text} onChange={e=>patchOverlay(i,{text:e.target.value})}/></label><Select label="الخط" value={o.font} values={options.font} onChange={font=>patchOverlay(i,{font})}/><Color value={o.color} onChange={color=>patchOverlay(i,{color})}/></>:
    <Select label="ملصق" value={o.sticker} values={options.sticker} onChange={sticker=>patchOverlay(i,{sticker})}/>}
   {timeRange(o,patch=>patchOverlay(i,patch))}<Position item={o} sticker={o.kind==='sticker'} onChange={patch=>patchOverlay(i,patch)}/>
   <button onClick={()=>setManifest(m=>({...m,overlays:m.overlays.filter((_,j)=>j!==i)}))}>{ui('حذف')}</button>
 </article>)}</section>
 <section><h3>{ui('الصوت والمؤثرات')}</h3>
 <label className="clipi-editor-file">{ui('إضافة صوت من جهازك (تملك حقوقه)')}<input type="file" accept="audio/*" disabled={project.files.length>=8||locked} onChange={e=>{void addFiles([...e.target.files],'audio');e.target.value='';}}/></label>
 <button disabled={!duration||project.manifest.audio.length>=8} onClick={()=>setManifest(m=>({...m,audio:[...m.audio,{kind:'sfx',effect:'whoosh',at:0,volume:.65}]}))}>{ui('إضافة مؤثر صوتي')}</button>
 <button disabled={!duration||project.manifest.audio.length>=8||!project.sources.some(s=>s.kind==='audio')} onClick={()=>{const source=project.sources.findIndex(s=>s.kind==='audio');setManifest(m=>({...m,audio:[...m.audio,{kind:'source',source,at:0,in:0,out:Math.min(project.sources[source].duration??Math.min(10,duration),duration),volume:.65}]}));}}>{ui('إضافة الصوت إلى التسلسل')}</button>
 {project.manifest.audio.map((a,i)=><article key={i}>{a.kind==='sfx'?<Select label="مؤثر صوتي" value={a.effect} values={options.sound} onChange={effect=>patchAudio(i,{effect})}/>:
 <><label>{ui('الصوت')}<select value={a.source} onChange={e=>{const source=Number(e.target.value);patchAudio(i,{source,in:0,out:Math.min(project.sources[source].duration??10,duration)});}}>{project.sources.map((s,j)=>s.kind==='audio'?<option value={j} key={j}>{project.files[j]?.name}</option>:null)}</select></label><Num label="بداية القص" value={a.in} max={a.out-.01} onChange={v=>patchAudio(i,{in:v})}/><Num label="نهاية القص" min={a.in+.01} max={Math.min(a.in+180,project.sources[a.source]?.duration??86400)} value={a.out} onChange={v=>patchAudio(i,{out:v})}/></>}
   <Num label="موضع الصوت" value={a.at} max={duration} onChange={at=>patchAudio(i,{at})}/><Num label="مستوى الصوت" min={0} max={1} step={.1} value={a.volume} onChange={volume=>patchAudio(i,{volume})}/><button onClick={()=>setManifest(m=>({...m,audio:m.audio.filter((_,j)=>j!==i)}))}>{ui('حذف')}</button>
 </article>)}</section>
 <section><h3>{ui('اختيار غلاف الفيديو')}</h3><label>{ui('عنوان الغلاف')}<input aria-label={ui('عنوان الغلاف')} maxLength={100} value={project.manifest.cover.title} onChange={e=>patchCover({title:e.target.value})}/></label>
 <label>{ui('وقت الغلاف')} · {project.manifest.cover.time.toFixed(1)}s<input type="range" value={Math.min(duration,project.manifest.cover.time)} min="0" max={duration} step=".1" onChange={e=>patchCover({time:Number(e.target.value)})}/></label>
 <button disabled={!segment} onClick={coverAt}>{ui('اختيار اللقطة الحالية للغلاف')}</button>
 <Select label="الخط" value={project.manifest.cover.font} values={options.font} onChange={font=>patchCover({font})}/><Color value={project.manifest.cover.color} onChange={color=>patchCover({color})}/><Position item={project.manifest.cover} onChange={patchCover}/></section>
 <section><h3>{ui('تفاصيل النشر')}</h3><label>{ui('عنوان الفيديو')}<input aria-label={ui('عنوان الفيديو')} maxLength={100} disabled={!!replaceClip} value={project.title} onChange={e=>setProject(p=>({...p,title:e.target.value}))}/></label>
 <label><input type="checkbox" role="switch" disabled={!!replaceClip||!!seriesSlot} checked={!seriesSlot&&project.allowDownload===true} onChange={e=>setProject(p=>({...p,allowDownload:e.target.checked}))}/>{ui('السماح بتنزيل الفيديو')}</label>
 <div className="clipi-editor-buttons"><button onClick={()=>setPolicy('terms')}>{ui('شروط الخدمة')}</button><button onClick={()=>setPolicy('privacy')}>{ui('سياسة الخصوصية')}</button></div>
 <label><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{ui('أوافق على الشروط وأملك حقوق جميع الوسائط المرفوعة')}</label>
 {!valid&&project.files.length>0&&<p>{ui('تحقّق من أزمنة المقاطع والنصوص والغلاف. الحد الأقصى ثلاث دقائق.')}</p>}
 <button className="clipi-editor-primary" disabled={!valid||!accepted||busy||restoring} onClick={render}>{ui('إنشاء المعاينة النهائية')}</button>
 <button disabled={busy} onClick={discard}>{ui('حذف المسودة')}</button></section>
 </>}
 {job&&<section>
   {!busy&&!job.recovered&&(!status||status.state==='uploading')&&<button className="clipi-editor-primary" onClick={render}>{ui('متابعة رفع المسودة')}</button>}
   {busy&&control.current&&<button onClick={()=>control.current?.abort()}>{ui('إيقاف الرفع مؤقتًا')}</button>}
   {status?.state==='failed'&&status.canRetry&&<button onClick={retry} disabled={busy}>{ui('إعادة محاولة التحويل')}</button>}
   {status?.previewReady&&!replaceClip&&!seriesSlot&&<label><input type="checkbox" role="switch" disabled={busy} checked={project.allowDownload===true} onChange={e=>setProject(p=>({...p,allowDownload:e.target.checked}))}/>{ui('السماح بتنزيل الفيديو')}</label>}
   {status?.previewReady&&<button className="clipi-editor-primary" disabled={busy||!preview||!cover} onClick={publish}>{ui('انشر الفيديو المعاين')}</button>}
   {status?.state==='ready'&&<button onClick={()=>{clearAdvancedDraft(draftKey).catch(()=>{});onDone?.(job.id);}}>{ui('الفيديو جاهز للعرض')}</button>}
   {status?.state==='expired'&&<button disabled={busy} onClick={()=>{setJob(null);setStatus(null);void persist(null);}}>{ui('ابدأ جلسة رفع جديدة')}</button>}
   {status?.state!=='ready'&&status?.state!=='expired'&&<button disabled={busy} onClick={cancel}>{ui('إلغاء المعاينة والعودة للتحرير')}</button>}
 </section>}
 <PolicyModal page={policy} endpoint={endpoint} onClose={()=>setPolicy(null)}/>
 </main>;
}

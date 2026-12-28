import React,{useEffect,useRef,useState} from 'react';
import AdvancedShortEditor from './AdvancedShortEditor';
import {auth,piSdk} from './services';
import {ui,interfaceLocale} from './interface-language.mjs';
import {recoverPiPayment,premiumRequest} from './premium-payment';
import './viewer-zero.css';

export async function purchaseViewerZero({uid,part,request,notify}){
 const sdk=piSdk(),waiting=[];
 const session=await sdk.authenticate(['username','payments'],p=>waiting.push(p));
 if(auth().currentUser?.uid!==uid||uid!=='pi:'+session.user.uid)throw Error(ui('حساب Pi المفتوح مختلف عن حساب التطبيق.'));
 const accessToken=session.accessToken;
 const send=(op,paymentId,txid,extra={})=>premiumRequest({op,paymentId,txid,accessToken,...extra},uid);
 if(waiting.length){for(const p of waiting){if(p.metadata?.kind==='viewer_zero_part')await send('viewerZeroRestore',p.identifier,undefined,{closeUnpaid:true});else await recoverPiPayment(p,accessToken,uid);}return;}
 const order=await request('/account-number',{op:'viewerZeroQuote',part});
 if(order.completed)return;
 if(order.payment){await send('viewerZeroRestore',order.payment,undefined,{closeUnpaid:true});return;}
 if(order.part!==part||order.price!==5000000)throw Error(ui('تغيّر السعر. حدّث العرض.'));
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>fail(Error(ui('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'))),120000);
  let settled=false;
  function finish(){if(settled)return;settled=true;clearTimeout(timeout);resolve();}
  function fail(error){if(settled)return;settled=true;clearTimeout(timeout);reject(error);}
  const callbacks={
   async onReadyForServerApproval(id){try{const r=await send('viewerZeroApprove',id);if(r.cancelled)finish();else if(!r.approved)throw Error(ui('الدفعة بانتظار التأكيد'));else notify(ui('بانتظار تأكيدك في المحفظة…'));}catch(e){fail(e)}},
   async onReadyForServerCompletion(id,txid){try{const r=await send('viewerZeroComplete',id,txid);if(r.completed||r.cancelled)finish();else throw Error(ui('الدفعة بانتظار التأكيد'));}catch(e){fail(e)}},
   onCancel:id=>{if(id)void send('viewerZeroCancel',id).catch(()=>{});finish();},
   onError:()=>fail(Error(ui('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.')))
  };
  Promise.resolve(sdk.createPayment({amount:5,memo:'Clipi Viewer Zero · Part '+part,metadata:{kind:'viewer_zero_part',order:order.id,part}},callbacks)).catch(fail);
 });
}

export default function ViewerZero({owner,viewer,request,endpoint,getToken,locale=interfaceLocale(),initialSlot=null,fromHome=false}){
 const [catalog,setCatalog]=useState(null),[opened,setOpened]=useState(false),[editing,setEditing]=useState(null),[selectedPart,setSelectedPart]=useState(1),
 [picking,setPicking]=useState(null),[candidates,setCandidates]=useState([]),[play,setPlay]=useState(null),[locked,setLocked]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const active=useRef(true),guard=useRef(false),initialOpened=useRef(false);
 useEffect(()=>()=>{if(play?.url){const grant=play.url.split('/').at(-1);void fetch(endpoint+'/viewer-zero/media/end/'+grant,{method:'POST',keepalive:true}).catch(()=>{});}},[play?.url,endpoint]);
 const ar=locale==='ar';const tr=(a,e)=>ar?a:e;
 async function refresh(){const data=await request('/account-number',{op:'viewerZeroCatalog',owner,...(fromHome?{fromHome:true}:{})});if(active.current)setCatalog(data);}
 useEffect(()=>{active.current=true;setCatalog(null);setOpened(false);setPlay(null);setEditing(null);setPicking(null);initialOpened.current=false;refresh().catch(()=>{});return()=>{active.current=false;}},[owner,viewer?.uid]);
 useEffect(()=>{if(!catalog?.visible||!Number.isInteger(initialSlot)||initialOpened.current)return;const p=catalog.parts.find(x=>x.episodes.some(e=>e.slot===initialSlot));const ep=p?.episodes.find(e=>e.slot===initialSlot);if(!ep?.published)return;initialOpened.current=true;setSelectedPart(p.part);setOpened(true);if(ep.locked&&!ep.redirectUrl)setLocked(p);else openEpisode(ep,p);},[catalog,initialSlot]);
 if(!viewer?.uid?.startsWith('pi:')||!catalog?.visible)return null;
 if(editing)return <AdvancedShortEditor key={'series-'+editing.slot} {...{viewer,request,endpoint,getToken}} seriesSlot={editing.slot} seriesRevision={editing.revision??null}
   onBack={()=>{setEditing(null);refresh().catch(()=>{})}} onDone={()=>{setEditing(null);refresh().catch(()=>{})}}/>;
 const part=catalog.parts[selectedPart-1];
 async function openEpisode(ep,selected=part){
  if(!ep.published||guard.current)return;
  if(ep.locked){if(ep.redirectUrl){window.top.location.href=ep.redirectUrl;return;}setLocked(selected);return;}
  guard.current=true;setBusy(true);setNotice('');setPlay(null);
  try{const r=await request('/account-number',{op:'viewerZeroPlay',slot:ep.slot});if(!/^\/viewer-zero\/media\/[1-9][0-9]?\/[a-f0-9]{64}$/.test(r.url)||r.poster!==r.url+'?poster=1')throw Error(tr('تعذّر فتح الحلقة','Episode unavailable'));
   if(active.current)setPlay({...r,episode:ep.episode,title:ep.title,slot:ep.slot});
  }catch(e){setNotice(e.message)}finally{guard.current=false;setBusy(false);}
 }
 async function unpublish(ep){
  if(!catalog.founder||guard.current||!window.confirm(tr('إخفاء الحلقة عن جميع المشاهدين؟','Unpublish this episode for all viewers?')))return;
  guard.current=true;setBusy(true);try{await request('/account-number',{op:'viewerZeroUnpublish',slot:ep.slot,revision:ep.revision});setPlay(null);await refresh();}catch(e){setNotice(e.message)}finally{guard.current=false;setBusy(false);}
 }
 async function chooseExisting(ep){
  if(!catalog.founder||ep.published||guard.current)return;
  setPicking(ep);setCandidates([]);setNotice('');guard.current=true;setBusy(true);
  try{const r=await request('/account-number',{op:'viewerZeroCandidates',slot:ep.slot});if(active.current){setCandidates(r.items||[]);if(r.blocked)setNotice(tr('بعض الفيديوهات القديمة لا يمكن إغلاق مصادرها بأمان؛ أعد رفعها مباشرة للقسم الخاص.','Some older video sources cannot be revoked safely. Upload those directly to the private series.'));}}catch(e){setNotice(e.message)}finally{guard.current=false;setBusy(false);}
 }
 async function linkExisting(clip){
  if(!catalog.founder||!picking||guard.current||!window.confirm(picking.free?tr('ربط هذا الفيديو بالحلقة المجانية المحددة؟','Link this video to the selected free episode?'):tr('ربط الحلقة المدفوعة وإيقاف تشغيل نسختها العامة في Pi والهاتف؟ سيبقى الفيديو محفوظاً.','Link this paid episode and stop its public playback in Pi and Android? The original will be retained.')))return;
  guard.current=true;setBusy(true);setNotice('');
  try{const r=await request('/account-number',{op:'viewerZeroLink',slot:picking.slot,clip,...(!picking.free?{retireSharedPublic:true}:{})});if(r.linked){setPicking(null);await refresh();}}catch(e){setNotice(e.message)}finally{guard.current=false;setBusy(false);}
 }
 async function unlock(){
  if(!locked||guard.current)return;guard.current=true;setBusy(true);setNotice('');
  try{await purchaseViewerZero({uid:viewer.uid,part:locked.part,request,notify:setNotice});if(active.current){await refresh();setLocked(null);}}
  catch(e){if(active.current)setNotice(e.message)}finally{guard.current=false;setBusy(false);}
 }
 return <section className="clipi-viewer-zero" dir={ar?'rtl':'ltr'}>
  <button className="viewer-zero-banner" type="button" onClick={()=>{setOpened(!opened);setPlay(null);setLocked(null)}} aria-expanded={opened}>
   <span>VIEWER ZERO</span><strong>{tr('المشاهد رقم صفر','Exclusive series')}</strong><small>{tr('3 أجزاء · 60 حلقة مخططة','3 parts · 60 planned episodes')}</small>
  </button>
  {opened&&<>
   <div className="viewer-zero-parts" role="tablist">{catalog.parts.map(p=><button key={p.part} role="tab" aria-selected={selectedPart===p.part} onClick={()=>{setSelectedPart(p.part);setPlay(null);setLocked(null)}}>{tr('الجزء','Part')} {p.part} · {ar?p.titleAr:p.titleEn}</button>)}</div>
   <h3>{tr('الجزء','Part')} {part.part}: {ar?part.titleAr:part.titleEn}</h3>
   <p>{part.episodes.filter(ep=>ep.published).length} / 20 {tr('حلقة منشورة','episodes published')}</p>
   <p>{catalog.founder?tr('5 Pi للمستخدمين • متاح للمؤسس','5 Pi for viewers · Available to founder'):part.unlocked?tr('الجزء مفتوح','Part unlocked'):tr('٥ Pi مرة واحدة لفتح الجزء','5 Pi one-time unlock for this part')}</p>
   {part.pending&&!part.unlocked&&<button disabled={busy} onClick={()=>setLocked(part)}>{tr('استعادة الدفعة','Recover payment')}</button>}
   {play&&<div><button onClick={()=>setPlay(null)}>{tr('إغلاق المشاهدة','Close player')}</button><h4>{tr('الحلقة','Episode')} {play.episode} · {play.title}</h4>
   <video key={play.url} controls autoPlay playsInline controlsList="nodownload noremoteplayback" disablePictureInPicture onContextMenu={e=>e.preventDefault()}
     src={endpoint+play.url} poster={endpoint+play.poster} onError={()=>setNotice(tr('أعد فتح الحلقة لاستكمال المشاهدة','Reopen the episode to resume playback'))}/></div>}
   {locked&&<div className="viewer-zero-lock" role="dialog" aria-label={tr('فتح الجزء','Unlock part')}><h4>{ar?locked.titleAr:locked.titleEn}</h4><p>{tr('ادفع 5 Pi لمشاهدة باقي حلقات الجزء','Pay 5 Pi to watch the remaining episodes of this part')}</p>
    <p>{locked.episodes.filter(ep=>ep.published&&!ep.free).length} {tr('حلقة مدفوعة منشورة حالياً. الحلقات غير المنشورة ستتاح بعد إضافتها.','paid episodes published now. Unpublished episodes become available when added.')}</p><p>{tr('وصول دائم لهذا الحساب، دفعة واحدة فقط.','Permanent access for this account, one payment only.')}</p><button onClick={unlock} disabled={busy}>{locked.pending?tr('استعادة الدفعة','Recover payment'):tr('ادفع 5 Pi','Pay 5 Pi')}</button><button disabled={busy} onClick={()=>setLocked(null)}>{tr('إلغاء','Cancel')}</button></div>}
   {picking&&<div className="viewer-zero-lock"><h4>{tr('اختيار من فيديوهاتي','Choose from My Videos')}</h4>{!busy&&!candidates.length&&<p>{tr('لا توجد فيديوهات جاهزة مؤهلة للربط. يمكنك رفع الحلقة مباشرة هنا.','No eligible ready videos. You can upload the episode here directly.')}</p>}{candidates.map(c=><button key={c.id} disabled={busy} onClick={()=>linkExisting(c.id)}>{c.title||c.id}</button>)}<button disabled={busy} onClick={()=>setPicking(null)}>{tr('إلغاء','Cancel')}</button></div>}
   {!!notice&&<p role="status">{notice}</p>}
   <div className="viewer-zero-grid">{part.episodes.map(ep=><article key={ep.slot}>
     <strong>{tr('الحلقة','Episode')} {ep.episode}</strong>
     <small>{ep.free?tr('مجانية','Free'):catalog.founder?tr('مدفوعة للمستخدمين • متاحة للمؤسس','Paid for viewers · Available to founder'):ep.locked?tr('مقفلة','Locked'):tr('مفتوحة','Unlocked')}</small>
     {!!ep.title&&<span>{ep.title}</span>}
     <button type="button" disabled={!ep.published||busy} onClick={()=>openEpisode(ep)}>{!ep.published?tr('لم تُنشر بعد','Not published yet'):ep.redirectUrl?tr('شاهد على DramaZivo','Watch on DramaZivo'):ep.locked?tr('🔒 فتح الجزء','🔒 Unlock part'):tr('▶ مشاهدة','▶ Watch')}</button>
     {catalog.founder&&ep.published&&<button type="button" disabled={busy} onClick={()=>unpublish(ep)}>{tr('إخفاء الحلقة','Unpublish episode')}</button>}
     {catalog.founder&&!ep.published&&<button type="button" disabled={busy} onClick={()=>chooseExisting(ep)}>{tr('اختيار من فيديوهاتي','Choose from My Videos')}</button>}
     {catalog.founder&&<button type="button" disabled={busy} onClick={()=>{if(ep.published&&!window.confirm(tr('استبدال الحلقة بعد اعتماد المعاينة؟','Replace this episode after approving a preview?')))return;setPlay(null);setEditing(ep);}}>{ep.published?tr('استبدال الحلقة','Replace episode'):tr('إضافة الحلقة','Add episode')}</button>}
   </article>)}</div>
  </>}
 </section>;
}

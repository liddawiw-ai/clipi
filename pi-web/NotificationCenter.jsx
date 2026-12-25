import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ui,interfaceLocale,isRTL} from './interface-language.mjs';
import {FeedIcon} from './FeedControls';
import {mergeNoticeItems,noticeCategories,notificationDestination} from './notification-targets.mjs';
import './notifications.css';

const empty={uid:null,items:[],unread:0,nextCursor:null,ready:false,error:false};
const safeUnread=value=>Math.max(0,Math.floor(Number(value)||0));
const icons={like:'♥',comment:'💬',follow:'👤',video:'▶',audioLive:'🎙',videoLive:'📹',invite:'✉',message:'💬',gift:'🎁',event:'📅'};
const labels={like:'التفاعلات',comment:'التعليقات',follow:'المتابعات',video:'الفيديوهات',audioLive:'غرفة صوتية',videoLive:'البث المباشر',invite:'الدعوات',message:'الرسائل',gift:'الهدايا',event:'المناسبات والإعلانات'};

export function useNotifications(uid,request,centerOpen=false){
 const [state,setState]=useState(empty),[busy,setBusy]=useState(false);
 const session=useRef({uid:null,version:0,reading:false,writing:false}),requestRef=useRef(request);
 requestRef.current=request;
 const centerRef=useRef(centerOpen);centerRef.current=centerOpen;
 const load=useCallback(async(cursor=null,quiet=false)=>{
  const s=session.current;if(!uid||s.uid!==uid||s.reading||s.writing)return;
  s.reading=true;const version=s.version;
  try{
   const out=await requestRef.current('/account-number',{op:'notificationList',...(cursor!=null?{cursor}:{})});
   if(session.current!==s||s.version!==version)return;
   setState(old=>({uid,items:mergeNoticeItems(cursor!==null&&old.uid===uid?old.items:[],out.items||[]),unread:safeUnread(out.unread),nextCursor:out.nextCursor??null,ready:true,error:false}));
  }catch{
   if(session.current===s&&s.version===version&&!quiet)setState(old=>({...(old.uid===uid?old:empty),uid,ready:true,error:true}));
  }finally{s.reading=false;}
 },[uid]);
 useEffect(()=>{
  const s={uid,version:0,reading:false,writing:false};session.current=s;setState({...empty,uid});setBusy(false);
  if(!uid)return;
  const refresh=()=>{if(!document.hidden&&!centerRef.current)void load(null,true)};
  void load();const timer=setInterval(refresh,45000);
  document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);
  return ()=>{if(session.current===s)session.current={uid:null,version:0,reading:false,writing:false};clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh)};
 },[uid,load]);
 const mark=useCallback(async(id=null)=>{
  const s=session.current;if(!uid||s.uid!==uid||s.writing)return false;
  s.writing=true;s.version++;setBusy(true);
  try{
   await requestRef.current('/account-number',id==null?{op:'notificationReadAll'}:{op:'notificationRead',id});
   if(session.current!==s)return false;
   setState(old=>{if(old.uid!==uid)return old;
    const row=old.items.find(item=>item.id===id),items=old.items.map(item=>id==null||item.id===id?{...item,read:true}:item);
    return {...old,items,unread:id==null?0:Math.max(0,old.unread-Number(row&&!row.read)),error:false};
   });
   return true;
  }catch{if(session.current===s)setState(old=>({...old,error:true}));return false;}
  finally{if(session.current===s){s.writing=false;setBusy(false);if(!centerRef.current)void load(null,true)}}
 },[uid,load]);
 return {...(state.uid===uid?state:empty),busy,refresh:()=>load(),more:()=>load(state.uid===uid?state.nextCursor:null),mark};
}

export function NoticeBell({unread=0,onClick,compact=false}){
 return <button type="button" className={'clipi-notice-bell'+(compact?' compact':'')} aria-label={ui('الإشعارات')+(unread?' · '+unread:'')} onClick={onClick}>
  <FeedIcon name="notifications" size={21}/>{unread>0&&<b className="clipi-notice-count" aria-hidden="true">{unread>99?'99+':unread}</b>}
 </button>;
}

function CategorySettings({uid,request,consent}){
 const [settings,setSettings]=useState(null),[error,setError]=useState(false),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const active=useRef(null),writing=useRef(false);
 useEffect(()=>{
  const token={uid};active.current=token;
  setSettings(null);setError(false);
  request('/account-number',{op:'notificationSettings'}).then(out=>{if(active.current===token)setSettings(out.settings||{})}).catch(()=>{if(active.current===token)setError(true)});
  return ()=>{active.current=null};
 },[uid,request,retry]);
 async function update(category,value){
  if(writing.current||!settings)return;writing.current=true;setBusy(true);setError(false);const token=active.current,previous=settings;
  setSettings(old=>({...old,[category]:value}));
  try{const out=await request('/account-number',{op:'notificationSettings',settings:{[category]:value}});
   if(active.current===token)setSettings(old=>({...old,...out.settings}));
  }catch{if(active.current===token){setSettings(previous);setError(true)}}
  finally{writing.current=false;if(active.current===token)setBusy(false)}
 }
 return <div className="clipi-notice-settings">
   {!settings&&!error&&<p role="status">{ui('جارٍ التحقق من الإشعارات…')}</p>}
   {error&&<p role="alert">{ui('تعذّر تحديث الإشعارات. حاول مجددًا.')} <button onClick={()=>setRetry(n=>n+1)}>{ui('إعادة المحاولة')}</button></p>}
   {settings&&noticeCategories.map(([key,label])=><label className="clipi-notice-setting" key={key}>
    <span>{ui(label)}</span><input type="checkbox" role="switch" checked={settings[key]!==false} disabled={busy} onChange={e=>update(key,e.target.checked)}/>
   </label>)}
   {consent}
 </div>;
}
export default function NotificationCenter({uid,request,model,onBack,onOpen,consent,highlight}){
 const [settings,setSettings]=useState(false),[opening,setOpening]=useState(null);
 const mounted=useRef(true),scroll=useRef(null),openLock=useRef(false);
 useEffect(()=>{mounted.current=true;model.refresh();return()=>{mounted.current=false}},[uid]);
 useEffect(()=>{if(highlight&&scroll.current){const target=Array.from(scroll.current.querySelectorAll('[data-notice-id]')).find(node=>node.dataset.noticeId===highlight);target?.scrollIntoView({block:'nearest'});}},[highlight,model.items]);
 async function choose(item){
  if(openLock.current||model.busy)return;openLock.current=true;setOpening(item.id);
  try{
   if(!item.read&&!await model.mark(item.id))return;
   if(mounted.current)onOpen(notificationDestination(item),item);
  }finally{openLock.current=false;if(mounted.current)setOpening(null)}
 }
 return <section className="clipi-notice-center" dir={isRTL()?'rtl':'ltr'} aria-label={ui('الإشعارات')}>
  <header><button type="button" onClick={settings?()=>setSettings(false):onBack} aria-label={ui('رجوع')}>‹</button>
   <h1>{ui(settings?'إعدادات الإشعارات':'الإشعارات')}</h1>
   {!settings&&<button type="button" onClick={()=>setSettings(true)} aria-label={ui('إعدادات الإشعارات')}>⚙</button>}
  </header>
  {settings?<CategorySettings uid={uid} request={request} consent={consent}/>:<>
   <div className="clipi-notice-tools"><span>{model.unread} · {ui('غير مقروءة')}</span>
    <button disabled={!model.unread||model.busy||!!opening} onClick={()=>model.mark()}>{ui('قراءة الكل')}</button>
    <button onClick={model.refresh}>{ui('تحديث')}</button>
   </div>
   <div ref={scroll} className="clipi-notice-list">
    {!model.ready&&<p role="status">{ui('جارٍ التحقق من الإشعارات…')}</p>}
    {model.error&&<button className="clipi-notice-retry" onClick={model.refresh}>{ui('تعذّر تحميل الإشعارات. حاول مجددًا.')}</button>}
    {model.ready&&!model.error&&!model.items.length&&<p>{ui('لا توجد إشعارات بعد')}</p>}
    {model.items.map(item=><button key={item.id} type="button" data-notice-id={item.id} className={'clipi-notice-row'+(!item.read?' unread':'')+(item.id===highlight?' highlighted':'')} disabled={model.busy||!!opening} onClick={()=>choose(item)}>
      <span className="clipi-notice-icon" aria-hidden="true">{icons[item.kind]||'🔔'}</span>
      <span className="clipi-notice-text"><strong>{item.title?ui(item.title):ui(labels[item.kind]||'الإشعارات')}</strong>{!!item.body&&<span>{ui(item.body)}</span>}
       {!!Number(item.created)&&<time>{new Date(Number(item.created)).toLocaleString(interfaceLocale(),{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</time>}</span>
      {!item.read&&<i className="clipi-notice-dot" aria-label={ui('غير مقروءة')}/>}
    </button>)}
    {model.nextCursor!==null&&<button className="clipi-notice-more" onClick={model.more}>{ui('عرض المزيد')}</button>}
   </div>
  </>}
 </section>;
}

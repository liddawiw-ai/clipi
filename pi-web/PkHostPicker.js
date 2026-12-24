import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ui} from './interface-language.mjs';
import './pk-picker.css';

function Person({person,children}){
 const {name,avatar}=person;
 return <div className="pk-person">
  {avatar?.startsWith('data:image/')?<img src={avatar} alt=""/>:<span className="pk-avatar">{avatar||Array.from(name||'•')[0]}</span>}
  <span data-clipi-selectable="true" className="pk-name" dir="auto">{name}</span>{children}
 </div>;
}
export default function PkHostPicker({anchor,close,hosts,incoming,challenge,uid,command,busy,error,ready,serverTime,query,setQuery}){
 const panel=useRef(null),[position,setPosition]=useState(null),[search,setSearch]=useState(false),[friends,setFriends]=useState(false);
 useLayoutEffect(()=>{
  const button=anchor.current;
  function place(){
   const r=button.getBoundingClientRect(),w=Math.min(298,window.innerWidth-16);
   const above=r.top>window.innerHeight-r.bottom;
   setPosition({width:w,left:Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2)),
    ...(above?{bottom:window.innerHeight-r.top+6}:{top:r.bottom+6}),maxHeight:Math.max(60,(above?r.top:window.innerHeight-r.bottom)-16)});
  }
  const key=e=>{if(e.key==='Escape'){e.preventDefault();close();}};
  place();panel.current?.focus();window.addEventListener('resize',place);window.visualViewport?.addEventListener('resize',place);document.addEventListener('keydown',key);
  return()=>{window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);document.removeEventListener('keydown',key);button.querySelector('[role=button]')?.focus()};
 },[]);
 const outgoing=challenge?.state==='pending'&&challenge.fromUid===uid,active=challenge?.state==='active';
 const [remaining,setRemaining]=useState(null);
 useEffect(()=>{
  if(!challenge||!serverTime){setRemaining(null);return}
  const end=Date.now()+Math.max(0,challenge.expires-serverTime)*1000;
  const tick=()=>setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000)));
  tick();const timer=setInterval(tick,500);return()=>clearInterval(timer);
 },[challenge?.id,challenge?.expires,serverTime]);
 const invite=h=>command('pkInvite',{targetRoom:h.room});
 const choosing=!active&&!outgoing&&!incoming.length;
 const matches=hosts.filter(h=>(!friends||h.friend)&&(!query.trim()||h.name?.toLowerCase().includes(query.trim().toLowerCase())||String(h.number)===query.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15))));
 const friendsLabel=ui('الأصدقاء المتاحون');

 return createPortal(<div className="pk-shade" onPointerDown={e=>{if(e.target===e.currentTarget)close()}}>
  <section role="dialog" aria-modal="true" aria-label="PK" tabIndex={-1} ref={panel} className="pk-picker" style={position||{visibility:'hidden'}}>
   <header><strong>PK</strong><div className="pk-tools">
    {choosing&&<>
     <button aria-label={ui('بحث')} aria-expanded={search} onClick={()=>{setSearch(!search);if(search)setQuery('')}}>⌕</button>
     <button aria-label={friendsLabel} title={friendsLabel} aria-pressed={friends} onClick={()=>setFriends(!friends)}>👥</button>
    </>}
    <button type="button" aria-label={ui('إغلاق')} onClick={close}>×</button>
   </div></header>
   {choosing&&search&&<input className="pk-query" type="search" autoFocus maxLength={80} dir="auto"
    aria-label={ui('البحث بالاسم أو المعرف')} placeholder={ui('البحث بالاسم أو المعرف')} value={query} onChange={e=>setQuery(e.target.value)}/>}
   {error&&<p role="alert">{error}</p>}
   {incoming.map(person=><Person key={person.id} person={person}>
    <button disabled={busy} onClick={()=>command('pkAccept',{id:person.id})}>{ui('قبول')}</button>
    <button disabled={busy} onClick={()=>command('pkReject',{id:person.id})}>{ui('رفض')}</button>
   </Person>)}
   {(active||outgoing)&&<div className="pk-person"><span className="pk-name">{ui(active?'تم قبول طلب التحدي':'بانتظار قبول الدعوة')}{remaining!==null&&' · '+remaining+'s'}</span>
    <button disabled={busy} onClick={()=>command('pkEnd',{id:challenge.id,pendingOnly:outgoing})}>{ui('إنهاء')}</button></div>}
   {choosing&&(matches.length?matches.map(person=><Person key={person.uid} person={person}>
     <button aria-label={ui('دعوة')+' '+person.name} disabled={busy} onClick={()=>invite(person)}>{ui('دعوة')}</button>
    </Person>):<p>{ui(ready?(friends?'لا يوجد أصدقاء متاحون الآن':'لا يوجد مضيفون متاحون'):'جارٍ التحميل')}</p>)}
  </section></div>,document.body);
}

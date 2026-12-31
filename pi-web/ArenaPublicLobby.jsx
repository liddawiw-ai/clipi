import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {arenaViewport,canArenaFullscreen,enterArenaFullscreen,exitArenaFullscreen,fullscreenElement} from './arena-fullscreen.mjs';
import ClipiArena from './ClipiArena';
import ArenaArmory from './ArenaArmory';
import ArenaProfile from './ArenaProfile';
import {normalizeArenaSelection} from './arena-catalog.mjs';
import {ui,isRTL,interfaceLocale} from './interface-language.mjs';
import './arena-menu.css';
import './clipi-arena.css';

export default function ArenaPublicLobby({uid,request,onExit}){
 const visit=useRef(crypto.randomUUID()),alive=useRef(true),searching=useRef(false),generation=useRef(0),outstanding=useRef(false),roomRef=useRef(null),searchStarted=useRef(0);
 const [state,setState]=useState('idle'),[room,setRoom]=useState(null),[issue,setIssue]=useState(''),[panel,setPanel]=useState(null),[appearance,setAppearance]=useState(()=>normalizeArenaSelection(null));
 const stage=useRef(null),nativeRequested=useRef(0);
 const [nativeFullscreen,setNativeFullscreen]=useState(false),[fullscreenCapable,setFullscreenCapable]=useState(false);
 const enterFullscreen=useCallback(()=>{
  const el=stage.current;if(!el||fullscreenElement(document))return;
  const request=++nativeRequested.current;
  void enterArenaFullscreen(el,document).then(ok=>{
   // A very fast back navigation must not strand the app in native fullscreen.
   if(ok&&(stage.current!==el||nativeRequested.current!==request))void exitArenaFullscreen(el,document);
  });
 },[]);
 const leaveFullscreen=useCallback(()=>{nativeRequested.current++;const el=stage.current;if(el)void exitArenaFullscreen(el,document);},[]);
 const toggleFullscreen=useCallback(()=>{if(fullscreenElement(document)===stage.current)leaveFullscreen();else enterFullscreen();},[enterFullscreen,leaveFullscreen]);
 useEffect(()=>{
  const el=stage.current;if(!el)return;
  const sync=()=>{
   const v=arenaViewport(window);
   el.style.setProperty('--ca-view-width',v.width+'px');el.style.setProperty('--ca-view-height',v.height+'px');
   el.style.setProperty('--ca-view-left',v.left+'px');el.style.setProperty('--ca-view-top',v.top+'px');
   const on=fullscreenElement(document)===el;setNativeFullscreen(on);
   setFullscreenCapable(canArenaFullscreen(el,document));
  };
  sync();
  window.addEventListener('resize',sync);window.visualViewport?.addEventListener('resize',sync);window.visualViewport?.addEventListener('scroll',sync);
  document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);
  return()=>{
   window.removeEventListener('resize',sync);window.visualViewport?.removeEventListener('resize',sync);window.visualViewport?.removeEventListener('scroll',sync);
   document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync);
   nativeRequested.current++;void exitArenaFullscreen(el,document);
  };
 },[]);
 const ask=useCallback((op,extra={})=>request('/account-number',{op,accountUid:uid,visit:visit.current,...extra}),[uid,request]);
 const openPractice=useCallback(()=>{
  searching.current=false;roomRef.current=null;
  const id='practice-'+crypto.randomUUID();
  setRoom({room:id,id,status:'lobby',events:[],practice:true});setState('practice');setIssue('');
 },[]);
 const tick=useCallback(async(action='poll')=>{
  if(outstanding.current||!searching.current)return;
  outstanding.current=true;const rev=generation.current,token=visit.current;
  try{
   const result=await ask('arenaPublicQueue',{action:action==='poll'&&performance.now()-searchStarted.current>=9000?'practice':action});
   if(!alive.current||rev!==generation.current||!searching.current)return;
   if(result.status==='matched'&&typeof result.room==='string'){
    roomRef.current=result.room;setRoom({room:result.room,id:result.round,status:'lobby',events:[]});setState('matched');setIssue('');
   }else if(result.status==='practice'){openPractice();}
   else if(result.status==='waiting'){setState('waiting');setIssue('');}
   else if(result.status==='idle'){searching.current=false;roomRef.current=null;setRoom(null);setState('idle');}
  }catch(e){if(alive.current&&rev===generation.current){setIssue(ui('تعذر الاتصال بالساحة، نحاول مجددًا'));if(e?.status===403||e?.status===409){searching.current=false;roomRef.current=null;setRoom(null);setState('idle');}}}
  finally{outstanding.current=false;if(rev!==generation.current)void ask('arenaPublicQueue',{action:'cancel',visit:token}).catch(()=>{});}
 },[ask,openPractice]);
 const cancel=useCallback(()=>{
  searching.current=false;generation.current++;roomRef.current=null;setRoom(null);setState('idle');setIssue('');
  void ask('arenaPublicQueue',{action:'cancel'}).catch(()=>{});
 },[ask]);
 useEffect(()=>{
  alive.current=true;const timer=setInterval(()=>{if(searching.current)void tick()},3000);
  const resume=()=>{if(searching.current)void tick()};
  window.addEventListener('online',resume);
  return()=>{alive.current=false;generation.current++;clearInterval(timer);window.removeEventListener('online',resume);if(searching.current){searching.current=false;void ask('arenaPublicQueue',{action:'cancel'}).catch(()=>{});}};
 },[ask,tick]);
 function startSearch(){if(searching.current||outstanding.current)return;enterFullscreen();visit.current=crypto.randomUUID();searching.current=true;generation.current++;searchStarted.current=performance.now();setState('waiting');setIssue('');void tick('join')}
 const act=useCallback((op,extra={})=>{
  if(op==='arenaTicket')return ask('arenaPublicTicket',{...extra,room:roomRef.current});
  if(op==='arenaProfile')return ask('arenaPublicProfile');
  if(op==='arenaEquip')return ask('arenaPublicEquip',extra);
  if(op==='arenaLeaderboard')return ask('arenaPublicLeaderboard');
  return Promise.reject(Error('ARENA_INVALID'));
 },[ask]);
 useEffect(()=>{let active=true;ask('arenaPublicProfile').then(p=>{if(active)setAppearance(normalizeArenaSelection(p.selection))}).catch(()=>{});return()=>{active=false}},[ask])
 const selectGear=async(category,id)=>{try{const p=await ask('arenaPublicEquip',{category,id});setAppearance(normalizeArenaSelection(p.selection));}catch{setIssue(ui('تعذر الاتصال بالساحة، نحاول مجددًا'));}};
 const exit=()=>{leaveFullscreen();if(searching.current||roomRef.current)cancel();onExit()};
 let content;
 if(panel==='armory'&&!room)content=<section className="ca-shell"><ArenaArmory selected={appearance} onSelect={selectGear} onClose={()=>setPanel(null)} lang={interfaceLocale()}/></section>;
 else if(panel==='profile'&&!room)content=<section className="ca-shell"><ArenaProfile act={act} onClose={()=>setPanel(null)} lang={interfaceLocale()} onAppearance={p=>setAppearance(normalizeArenaSelection(p?.selection??p))} onArmory={()=>setPanel('armory')}/></section>;
 else if(room)content=<ClipiArena key={room.room} roomId={room.room} summary={room} act={act} visible standalone isHost={false}
  practice={!!room.practice} practiceAppearance={appearance} onReplay={openPractice}
  onToggleFullscreen={fullscreenCapable?toggleFullscreen:null} nativeFullscreen={nativeFullscreen}
  onClose={room.practice?()=>{leaveFullscreen();setRoom(null);setState('idle')}:exit}/>;
 else content=<section className="arena-entry" dir={isRTL()?'rtl':'ltr'} data-testid="arena-public-lobby">
  <h1>{ui('ساحة كليبي')}</h1><p>{ui('العب عبر الإنترنت دون فتح بث')}</p>
  <div className="arena-entry-facts"><span><b>1–20</b>{ui('لاعبًا')}</span><span><b>8:00</b>{ui('المدة القصوى')}</span></div>
  <p>{ui('نبحث أولًا عن لاعبين حقيقيين، وإذا لم يتوفروا تبدأ مباراة فردية ضد خصوم آليين.')}</p>
  {issue&&<p role="status">{issue}</p>}
  {state==='waiting'?<><p role="status" data-testid="arena-public-waiting">{ui('جارٍ البحث عن لاعبين…')}</p><button type="button" data-testid="arena-public-cancel" className="arena-entry-primary" onClick={()=>{leaveFullscreen();cancel()}}>{ui('إلغاء البحث')}</button></>:<button type="button" data-testid="arena-public-search" className="arena-entry-primary" onClick={startSearch}>{ui('ابحث عن لاعبين')}</button>}
  {state==='idle'&&<button type="button" data-testid="arena-public-practice" className="arena-entry-primary" onClick={()=>{enterFullscreen();openPractice()}}>{ui('العب فرديًا الآن')}</button>}
  {state==='idle'&&<div className="ca-game-tools"><button type="button" onClick={()=>setPanel('armory')}>{ui('مخزن العتاد')}</button><button type="button" onClick={()=>setPanel('profile')}>{ui('ملف الساحة')}</button></div>}
  {fullscreenCapable&&<button type="button" data-testid="arena-native-fullscreen" className="arena-entry-primary" onClick={toggleFullscreen}>{ui(nativeFullscreen?'إنهاء ملء الشاشة':'ملء الشاشة')}</button>}
  <button type="button" className="arena-entry-primary" onClick={exit}>{ui('رجوع')}</button>
  <p className="arena-entry-note">{ui('لن يبدأ الميكروفون أو الكاميرا أو البث.')}</p>
 </section>;
 return createPortal(<div className="ca-public-stage" ref={stage} data-testid="arena-public-stage" data-native-fullscreen={nativeFullscreen?'true':'false'}>{content}</div>,document.body);
}

import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ui,interfaceLocale} from './interface-language.mjs';
import {arenaViewport,enterArenaFullscreen,exitArenaFullscreen,fullscreenElement} from './arena-fullscreen.mjs';
import './arena-fps.css';

export const ARENA_FPS_URL='https://apphub-urban-strike.corkybasket9.chatgpt.site/clipi.html';
const cleanOrigin=(value)=>{try{const u=new URL(value);return u.protocol==='https:'&&u.origin==='https://apphub-urban-strike.corkybasket9.chatgpt.site'&&u.pathname==='/clipi.html'||u.protocol==='http:'&&location.hostname==='127.0.0.1'&&u.hostname==='127.0.0.1'?u:null}catch{return null}};
export default function ArenaFpsLobby({uid,request,onExit,gameUrl=ARENA_FPS_URL}){
 const stage=useRef(null),frame=useRef(null),surface=useRef(null),safe=useRef(null),closeRef=useRef(null),requestRef=useRef(request),session=useRef({room:null,busy:false,frame:null,closed:false}),timer=useRef(null),attempt=useRef(0),lock=useRef(false),requested=useRef(false);
 requestRef.current=request;
 const [playing,setPlaying]=useState(false),[status,setStatus]=useState(ui('جارٍ تحميل اللعبة…')),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[url,setUrl]=useState(null);
 const origin=cleanOrigin(gameUrl)?.origin;
 function call(action,body){return requestRef.current('/account-number',{op:'arenaFpsOnline',accountUid:uid,action,body})}
 function release(){const s=session.current,room=s.room;s.room=null;s.closed=true;s.frame=null;if(room)void call('leave',{room}).catch(()=>{})}
 function launch(){const u=cleanOrigin(gameUrl);if(!u){setFailed(true);setStatus(ui('ساحة كليبي غير متاحة الآن'));return}
  release();session.current={room:null,busy:false,frame:null,closed:false};setReady(false);setFailed(false);setStatus(ui('جارٍ تحميل اللعبة…'));
  u.searchParams.set('embed','hub');u.searchParams.set('hubOrigin',location.origin);u.searchParams.set('lang',interfaceLocale());if(/iPhone|iPad|Android/i.test(navigator.userAgent)||navigator.maxTouchPoints>0||window.matchMedia('(pointer:coarse)').matches)u.searchParams.set('mobileSafe','1');u.searchParams.set('build','clipi-1');u.searchParams.set('retry',String(attempt.current++));
  setUrl(u.href);clearTimeout(timer.current);timer.current=setTimeout(()=>{setFailed(true);setStatus(ui('تعذر الاتصال بالساحة، نحاول مجددًا'));},90000);
 }
 const close=()=>{release();clearTimeout(timer.current);requested.current=false;if(stage.current)void exitArenaFullscreen(stage.current,document);if(lock.current){try{window.screen.orientation.unlock()}catch{}lock.current=false}onExit()};
 closeRef.current=close;
 function sendSafe(){const f=frame.current?.contentWindow;if(!f||!origin||!safe.current)return;const css=getComputedStyle(safe.current);let edges=['Top','Right','Bottom','Left'].map(e=>Math.min(120,Math.max(0,parseFloat(css['padding'+e])||0)));if(stage.current?.dataset.rotated==='1')edges=[edges[1],edges[2],edges[3],edges[0]];const exit=stage.current?.querySelector('.clipi-fps-exit');if(exit){exit.style.top=Math.max(8,edges[0]+6)+'px';exit.style.right=Math.max(8,edges[1]+6)+'px'}f.postMessage({type:'hub-urban-viewport',edges},origin)}
 useEffect(()=>{
  const el=stage.current,orient=window.screen?.orientation,vv=window.visualViewport;
  function resize(){if(!el)return;const v=arenaViewport(window),native=fullscreenElement(document)===el,phone=navigator.maxTouchPoints>0||/iPhone|Android|iPad/i.test(navigator.userAgent);
   el.style.width=(native?innerWidth:v.width)+'px';el.style.height=(native?innerHeight:v.height)+'px';el.style.left=(native?0:v.left)+'px';el.style.top=(native?0:v.top)+'px';
   const w=el.clientWidth,h=el.clientHeight,rotated=phone&&w<h;el.dataset.rotated=rotated?'1':'0';if(surface.current){surface.current.style.width=(rotated?h:w)+'px';surface.current.style.height=(rotated?w:h)+'px';surface.current.style.transform='translate(-50%,-50%)'+(rotated?' rotate(90deg)':'')}
   if(native&&phone&&!lock.current&&orient?.lock&&el.dataset.lockTried!=='1'){el.dataset.lockTried='1';try{Promise.resolve(orient.lock('landscape')).then(()=>{if(!el.isConnected||!requested.current)orient.unlock?.();else lock.current=true}).catch(()=>{})}catch{}}
   sendSafe();
  }
  resize();window.addEventListener('resize',resize);vv?.addEventListener('resize',resize);vv?.addEventListener('scroll',resize);document.addEventListener('fullscreenchange',resize);document.addEventListener('webkitfullscreenchange',resize);orient?.addEventListener?.('change',resize);
  return()=>{requested.current=false;release();clearTimeout(timer.current);window.removeEventListener('resize',resize);vv?.removeEventListener('resize',resize);vv?.removeEventListener('scroll',resize);document.removeEventListener('fullscreenchange',resize);document.removeEventListener('webkitfullscreenchange',resize);orient?.removeEventListener?.('change',resize);void exitArenaFullscreen(el,document);if(lock.current)try{orient.unlock()}catch{}};
 },[]);
 useEffect(()=>{
  const handle=async e=>{
   if(!origin||e.origin!==origin||e.source!==frame.current?.contentWindow||!e.data)return;
   const m=e.data,{type}=m;
   if(type==='hub-urban-progress'&&Number.isFinite(m.progress)&&m.progress>=0&&m.progress<=100){setStatus(ui('جارٍ تحميل اللعبة…')+' '+Math.round(m.progress)+'%');sendSafe();return}
   if(type==='hub-urban-ready'){clearTimeout(timer.current);setReady(true);setFailed(false);sendSafe();return}
   if(type==='hub-urban-error'||type==='hub-urban-context'){clearTimeout(timer.current);setReady(false);setFailed(true);setStatus(ui('تعذر الاتصال بالساحة، نحاول مجددًا'));return}
   if(type==='hub-urban-retry'){if(attempt.current<4)launch();return}
   if(type!=='hub-urban-online-request')return;
   const s=session.current,win=e.source,{requestId,action,body}=m;
   const reply=payload=>{if(frame.current?.contentWindow===win&&session.current===s&&!s.closed)win.postMessage({type:'hub-urban-online-response',requestId,...payload},origin)};
   if(!Number.isSafeInteger(requestId)||requestId<1||!['join','tick','leave'].includes(action)||!body||typeof body!=='object'||Array.isArray(body))return;
   if(action!=='join'&&(!s.room||body.room!==s.room))return reply({error:'room_closed'});if(s.busy)return reply({error:'busy'});if(action==='join'&&s.room)return reply({error:'already_joined'});
   s.busy=true;
   try{
    const clean=action==='join'?{}:action==='leave'?{room:s.room}:{room:s.room,seq:body.seq,play:body.play===true,generation:body.generation,pose:body.pose,hit:body.hit,fired:body.fired===true};
    if(JSON.stringify(clean).length>3000)return reply({error:'invalid_request'});
    const r=await call(action,clean);if(session.current!==s||s.closed){if(action==='join'&&r.room)void call('leave',{room:r.room}).catch(()=>{});return}
    if(action==='join')s.room=r.room;if(action==='leave')s.room=null;reply({result:r});
   }catch(err){if(String(err.message)==='room_closed')s.room=null;reply({error:String(err.message||'unavailable').slice(0,70)})}finally{s.busy=false}
  };
  window.addEventListener('message',handle);return()=>window.removeEventListener('message',handle);
 },[origin,uid]);
 const start=()=>{requested.current=true;const el=stage.current;void enterArenaFullscreen(el,document).then(ok=>{if(ok&&!requested.current)void exitArenaFullscreen(el,document)});setPlaying(true);launch()};
 return createPortal(<section ref={stage} className="clipi-fps-stage" data-testid="clipi-fps-stage" aria-label={ui('ساحة كليبي')}><div ref={safe} className="clipi-fps-safe" aria-hidden="true"/><div ref={surface} className="clipi-fps-surface">
  {playing&&url?<iframe key={url} ref={frame} src={url} title="Clipi Arena" data-testid="clipi-fps-iframe" sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="fullscreen" allowFullScreen referrerPolicy="no-referrer" onLoad={sendSafe}/>:<div className="clipi-fps-welcome"><h1>CLIPI ARENA</h1><p>{ui('ساحة كليبي')}</p><button type="button" data-testid="clipi-fps-start" onClick={start}>{ui('ابدأ الجولة')}</button></div>}
  {playing&&!ready&&<div className="clipi-fps-status" role="status">{status}{failed&&<button type="button" onClick={launch}>{ui('حاول مجددًا')}</button>}</div>}
  <button type="button" className="clipi-fps-exit" data-testid="clipi-fps-exit" onClick={close} aria-label={ui('العودة إلى قسم الألعاب')}>×</button>
 </div></section>,document.body)
}

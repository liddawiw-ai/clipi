import React,{useEffect,useRef,useState} from 'react';
import MyApps from './MyApps';
import {Player} from './ShortMedia';
import {ui} from './interface-language.mjs';

export default function GuestShorts({endpoint,onSignIn,locale}){
  const [clips,setClips]=useState([]),[cursor,setCursor]=useState(null),[active,setActive]=useState(0),[error,setError]=useState(false),[loading,setLoading]=useState(true),[muted,setMuted]=useState(true);
  const scroller=useRef(null),busy=useRef(false),mounted=useRef(false),player=useRef(null),request=useRef(null);
  async function load(before=null){
    if(busy.current)return;
    busy.current=true;setLoading(true);setError(false);
    const controller=new AbortController();request.current=controller;
    try{
      const response=await fetch(endpoint+'/guest/shorts'+(before?'?before='+before:''),{signal:controller.signal,credentials:'omit',cache:'no-store'});
      if(!response.ok)throw Error('feed');
      const data=await response.json();
      if(!mounted.current||controller.signal.aborted)return;
      setClips(old=>before?[...old,...data.clips.filter(c=>!old.some(o=>o.id===c.id))]:data.clips);
      setCursor(data.next);
    }catch(e){if(mounted.current&&!controller.signal.aborted)setError(true)}
    finally{if(request.current===controller){busy.current=false;if(mounted.current)setLoading(false)}}
  }
  useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;request.current?.abort();busy.current=false}},[endpoint]);
  useEffect(()=>{if(cursor&&active>=clips.length-3&&!loading&&!error)void load(cursor)},[active,cursor,loading,error,clips.length]);
  const t=(ar)=>ui(ar);
  function scroll(){const root=scroller.current;if(root?.clientHeight)setActive(Math.max(0,Math.min(clips.length-1,Math.round(root.scrollTop/root.clientHeight))))}
  const actions=[['♡','إعجاب'],['💬','تعليق'],['＋','متابعة'],['↗','مشاركة'],['↓','تنزيل الفيديو'],['👤','الملف الشخصي'],['●','بث مباشر'],['🎮','الألعاب'],['＋','نشر'],['◈','المحفظة']];
  return <section aria-label={t('الفيديوهات')} lang={locale} style={{position:'relative',height:'100%',width:'100%',background:'#000',color:'#fff',overflow:'hidden',fontFamily:'system-ui,sans-serif'}}>
    <style>{`
      .clipi-guest-scroll{height:100%;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}
      .clipi-guest-slide{height:100%;position:relative;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden}
      .clipi-guest-top{position:absolute;top:max(10px,env(safe-area-inset-top));left:0;right:0;display:flex;justify-content:center;z-index:5;pointer-events:none}
      .clipi-guest-top button,.clipi-guest-retry,.clipi-guest-audio{min-height:44px;background:#0006;color:white;border:1px solid #fff8;border-radius:22px;padding:6px 14px;font:700 14px system-ui;pointer-events:auto;cursor:pointer}
      .clipi-guest-menu{position:absolute;bottom:0;left:0;right:0;z-index:5;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:#111b;padding-bottom:env(safe-area-inset-bottom);gap:0}
      .clipi-guest-menu button,.clipi-guest-side button{background:transparent;color:#fff;border:0;cursor:pointer;min-height:44px;text-shadow:0 1px 4px #000;display:grid;place-items:center;font-size:12px;line-height:1}
      .clipi-guest-menu span,.clipi-guest-side span{font-size:23px}
      .clipi-guest-side{position:absolute;right:8px;bottom:110px;z-index:5;display:grid;gap:8px}
      .clipi-guest-title{position:absolute;bottom:116px;left:12px;right:82px;pointer-events:none;font-weight:700;text-shadow:0 2px 8px #000}
    `}</style>
    <div ref={scroller} className="clipi-guest-scroll" onScroll={scroll}>
      {clips.map((clip,index)=><article className="clipi-guest-slide" key={clip.id}>
        {Math.abs(index-active)<=1&&<Player source={endpoint+'/guest/shorts/'+clip.id} active={index===active} muted={muted} playerRef={index===active?player:undefined} onMuteRequired={()=>setMuted(true)} fit="contain"/>}
        <div style={{position:'absolute',inset:0,zIndex:1}} onContextMenu={e=>e.preventDefault()} onClick={()=>{if(index!==active||!player.current)return;const v=player.current;if(v.paused)v.play().catch(()=>{});else v.pause()}}/>
        <p className="clipi-guest-title">{clip.title}</p>
      </article>)}
      {!clips.length&&<div style={{height:'100%',display:'grid',placeContent:'center',textAlign:'center',padding:20}}>{loading?t('جاري التحميل'):error?<button className="clipi-guest-retry" onClick={()=>load()}>{t('إعادة المحاولة')}</button>:t('لا توجد فيديوهات')}</div>}
    </div>
    <div className="clipi-guest-top"><button onClick={onSignIn}>{t('تسجيل الدخول')} · Pi</button></div>
    <MyApps/>
    {!!clips.length&&<button className="clipi-guest-audio" style={{position:'absolute',left:10,top:64,zIndex:5}} aria-label={t(muted?'تشغيل الصوت':'كتم الصوت')} onClick={()=>setMuted(value=>!value)}>{muted?'🔇':'🔊'}</button>}
    <nav className="clipi-guest-side">{actions.slice(0,5).map(([icon,label])=><button key={label} aria-label={t(label)} onClick={onSignIn}><span>{icon}</span>{t(label)}</button>)}</nav>
    <nav className="clipi-guest-menu">{actions.slice(5).map(([icon,label])=><button key={label} aria-label={t(label)} onClick={onSignIn}><span>{icon}</span>{t(label)}</button>)}</nav>
    {error&&!!clips.length&&<button className="clipi-guest-retry" style={{position:'absolute',bottom:70,left:10,zIndex:6}} onClick={()=>load(cursor)}>{t('إعادة المحاولة')}</button>}
  </section>;
}

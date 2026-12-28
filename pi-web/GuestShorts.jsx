import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useShortView,guestViewSession} from './useShortView';
import {FeedAction,FeedIcon,ShortViewCount} from './FeedControls';
import {Player} from './ShortMedia';
import {ShortAvatar} from './ShortCommentsSheet';
import VideoTapSurface from './VideoTapSurface';
import ShortSeekBar from './ShortSeekBar';
import {ClipiDock} from './ClipiHub';
import {MarketShortcut} from './Marketplace';
import {LanguageDropdown} from './LanguagePicker';
import MyApps from './MyApps';
import ViewerZeroHome,{mergeSeriesFeed,isSeriesClip,SeriesClipCard} from './ViewerZeroHome';
import {ui,interfaceLocale} from './interface-language.mjs';
import {guestText} from './guest-copy.mjs';
import {languages} from './languages.mjs';
import {preferPlayableLead,needsPlayableLead} from './series-promotion.mjs';
import {shortFeedMediaMode,shortFeedMediaOptions,canWarmShortNeighbor,nextPlayableNeighbor} from './short-playback-policy.mjs';
import {shortsLookahead} from './ShortMedia';

const t=key=>guestText(interfaceLocale(),key)||ui(key);
const route=endpoint=>endpoint+'/guest/shorts';
function GuestClip({clip,endpoint,current,muted,setMuted,onSignIn,preload,prepare,retain,onFirstFrame}){
 const player=useRef(null),[paused,setPaused]=useState(false),[playing,setPlaying]=useState(false),[buffering,setBuffering]=useState(false),[hidden,setHidden]=useState(()=>document.hidden);
 useEffect(()=>{const fn=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',fn);return()=>document.removeEventListener('visibilitychange',fn)},[]);
 useEffect(()=>{if(!current)setPaused(false)},[current]);
 function toggle(){const v=player.current;if(!v)return;if(v.paused||paused){setPaused(false);v.play().catch(()=>setPaused(true))}else{v.pause();setPaused(true)}}
 function sound(){const next=!muted;setMuted(next);if(player.current)player.current.muted=next}
 const author=t('صاحب المقطع');
 const views=useShortView({clip:clip.id,viewer:'guest',player,active:current&&!paused&&!hidden,views:clip.views,
   record:()=>fetch(route(endpoint)+'/'+clip.id+'/watch',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
     body:JSON.stringify({session:guestViewSession()})}).then(r=>{if(!r.ok)throw Error('view');return r.json()})});

 return <>
  <Player source={route(endpoint)+'/'+clip.id} active={current&&!paused&&!hidden} muted={muted} playerRef={player} fit="cover"
    preload={preload} prepare={prepare} retain={retain} onFirstFrame={()=>{if(current)onFirstFrame()}} onPlayingChange={setPlaying} onBufferingChange={setBuffering} onMuteRequired={setMuted} onPlaybackError={()=>setPaused(true)}/>
  {current&&<>
   <VideoTapSurface clipId={clip.id} resumeOnTouch={!paused&&!playing} paused={paused||!playing} playing={playing} onPlaybackPress={toggle}
      playbackLabel={t(paused||!playing?'استئناف الفيديو':'إيقاف الفيديو مؤقتًا')} onDoubleTap={()=>onSignIn()}/>
   {buffering&&!paused&&<span className="clipi-short-loading" role="status">{t('جارٍ تحميل الفيديو…')}</span>}
   <div aria-hidden="true" className="clipi-clip-shade"/>
   <div className="clipi-action-stack">
    <div className="clipi-author-badge"><button type="button" aria-label={t('عرض الملف الشخصي')} style={{border:0,padding:0,background:'transparent',borderRadius:'50%',color:'inherit',display:'inline-flex'}} onClick={onSignIn}><ShortAvatar name={author} size={40}/></button>
     <button type="button" className="clipi-follow" onClick={onSignIn}>{t('متابعة')}</button></div>
    <FeedAction icon="like" label={t('إعجاب')} onClick={onSignIn}/>
    <FeedAction icon="comment" label={t('التعليقات')} onClick={onSignIn}/>
    <FeedAction icon="share" label={t('مشاركة الفيديو')} caption={t('مشاركة')} onClick={onSignIn}/>
    <FeedAction icon="download" label={t('تنزيل الفيديو')} onClick={onSignIn}/>
    <FeedAction icon="more" label={t('المزيد')} onClick={onSignIn}/>
   </div>
   <div className="clipi-caption">{!!clip.title&&<p data-clipi-selectable="true" dir="auto">{clip.title}</p>}
    <div className="clipi-caption-meta"><ShortViewCount count={views} label={t('المشاهدات')}/><button type="button" className="clipi-audio" aria-label={t(muted?'تشغيل الصوت':'كتم الصوت')} onClick={sound}><FeedIcon name={muted?'muted':'sound'} size={18}/>{t(muted?'تشغيل الصوت':'كتم الصوت')}</button></div></div>
   <ShortSeekBar playerRef={player} label={t('التنقل داخل الفيديو')}/>
  </>}
 </>;
}

export default function GuestShorts({endpoint,onSignIn,locale,onLocale,busy,authError,showPiLogin,onAcceptSignIn,words,policyLinks}){
 const [clips,setClips]=useState([]),[cursor,setCursor]=useState(null),[active,setActive]=useState(0),[error,setError]=useState(false),[loading,setLoading]=useState(true),[muted,setMuted]=useState(true);
 const seriesCards=useRef([]);
 const [decodedId,setDecodedId]=useState(null),[warmFor,setWarmFor]=useState(null),[pageVisible,setPageVisible]=useState(()=>!document.hidden);
 const activeClip=clips[active],activeId=activeClip?.id,ahead=shortsLookahead();
 const decoded=decodedId===activeId||activeClip?.kind==='viewer-zero-redirect'||(activeClip?.kind==='viewer-zero'&&!activeClip.sourceClip);
 const warmIndex=nextPlayableNeighbor(clips,active,ahead,true);
 const [confirm,setConfirm]=useState(false),[height,setHeight]=useState(0),scroller=useRef(null),stage=useRef(null),request=useRef(null),mounted=useRef(false),loadingRef=useRef(false);
 const ask=()=>{if(!busy){setConfirm(true);onSignIn?.()}};
 async function load(before=null){
  if(loadingRef.current)return;loadingRef.current=true;setLoading(true);setError(false);
  const controller=new AbortController();request.current=controller;
  try{const options={signal:controller.signal,credentials:'omit',cache:'no-store'};
   // Catalogs are independent: start both reads together, instead of making
   // startup wait two successive network trips. Both are still live reads.
   const [response,series]=await Promise.all([fetch(route(endpoint)+(before?'?before='+before:''),options),!before?fetch(endpoint+'/guest/viewer-zero',options).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null)]);
   if(!response.ok)throw Error('feed');let data=await response.json();
   if(!before)seriesCards.current=Array.isArray(series?.cards)?series.cards:[];
   if(!mounted.current||controller.signal.aborted)return;
   const sourceIds=new Set(seriesCards.current.map(c=>c.sourceClip).filter(Boolean));
   if(before){setClips(old=>[...old,...data.clips.filter(c=>!sourceIds.has(c.id)&&!old.some(o=>o.id===c.id))]);setCursor(data.next)}
   else{
    // Rare case: the newest whole page is promotional only. Look ahead
    // using original server cursors, without dropping any cards.
    const combined=[...data.clips],seen=new Set(combined.map(c=>c.id));
    let lead=mergeSeriesFeed(combined,seriesCards.current);
    while(data.next&&needsPlayableLead(lead)){
      const cursor=data.next;
      try{const r=await fetch(route(endpoint)+'?before='+cursor,{signal:controller.signal,credentials:'omit',cache:'no-store'});if(!r.ok)break;
       const next=await r.json();if(!mounted.current||controller.signal.aborted)return;
       combined.push(...next.clips.filter(c=>!seen.has(c.id)&&seen.add(c.id)));
       data={...next,next:next.next<cursor?next.next:null};lead=mergeSeriesFeed(combined,seriesCards.current);
      }catch{break}
    }
    if(!mounted.current||controller.signal.aborted)return;
    setClips(preferPlayableLead(lead));setCursor(data.next)
   }
  }catch(e){if(mounted.current&&!controller.signal.aborted)setError(true)}
  finally{if(request.current===controller){loadingRef.current=false;if(mounted.current)setLoading(false)}}
 }
 useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;request.current?.abort();loadingRef.current=false}},[endpoint]);
 useEffect(()=>{if(cursor&&active>=clips.length-3&&!loading&&!error)void load(cursor)},[active,cursor,loading,error,clips.length]);
 useEffect(()=>{const show=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',show);return()=>document.removeEventListener('visibilitychange',show)},[]);
 useEffect(()=>{if(!activeId||!decoded||!pageVisible||confirm||warmIndex<0||!canWarmShortNeighbor()){setWarmFor(null);return}
  // A single next real video gets metadata after the visible one has a frame.
  // No speculative requests while the first video is buffering or data saver is on.
  const timer=setTimeout(()=>setWarmFor(activeId),120);return()=>clearTimeout(timer);
 },[activeId,decoded,pageVisible,confirm,warmIndex]);
 useLayoutEffect(()=>{const element=stage.current;if(!element)return;const refresh=()=>setHeight(Math.round(element.clientHeight));refresh();const observer=new ResizeObserver(refresh);observer.observe(element);return()=>observer.disconnect()},[]);
 useLayoutEffect(()=>{if(scroller.current&&height)scroller.current.scrollTop=active*height},[height]);
 function scroll(){const root=scroller.current;if(root?.clientHeight)setActive(Math.max(0,Math.min(clips.length-1,Math.round(root.scrollTop/root.clientHeight))))}
 const dockItems=[{id:'home',label:t('الرئيسية')},{id:'rooms',label:t('الغرف')},{id:'create',label:t('رفع فيديو')},{id:'myVideos',label:t('فيديوهاتي')},{id:'profile',label:t('حسابي')}];
 const continuePi=(window.top!==window.self?'pi://':'https://')+'clipi5129.pinet.com/';
 return <div className="clipi-feed-shell clipi-guest-shell" lang={locale} dir={languages[locale].direction}>
  <style>{`
  .clipi-guest-stage-body{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
  .clipi-guest-auth-bar{position:absolute;z-index:7;top:calc(max(8px,env(safe-area-inset-top)) + 101px);left:0;right:0;display:flex;align-items:center;justify-content:center;gap:5px;pointer-events:none}
  .clipi-guest-auth-bar>button,.clipi-guest-auth-bar .clipi-language-trigger{max-width:142px;min-width:0;min-height:38px;padding:2px 9px;border-radius:999px;background:#1117;border:1px solid #fff8;color:white;font:700 12px system-ui;cursor:pointer;text-shadow:0 1px 5px black;pointer-events:auto;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .clipi-guest-auth-bar>div{margin:0!important;min-width:0;max-width:135px;pointer-events:auto}
  .clipi-guest-auth-bar .clipi-language-trigger span:first-child{overflow:hidden;text-overflow:ellipsis}
  .clipi-guest-shell .clipi-my-apps-control.on-feed{position:relative;top:auto;left:auto;right:auto;width:auto}
  .clipi-guest-shell .clipi-my-apps-control button{min-height:38px;font-size:12px;background:transparent;padding:2px 8px}
  .clipi-guest-auth-card{width:min(330px,calc(100% - 26px));padding:18px;border-radius:18px;background:#152124;color:#fff;box-sizing:border-box;box-shadow:0 15px 65px #0008;text-align:start}
  .clipi-guest-auth-card button,.clipi-guest-auth-card a{display:block;box-sizing:border-box;width:100%;min-height:44px;margin:5px 0;border:1px solid #fff6;border-radius:15px;background:#1a5b4a;color:#fff;font:700 14px system-ui;text-align:center;text-decoration:none;padding:12px;cursor:pointer}
  .clipi-guest-auth-card button:last-child{background:transparent}
  .clipi-guest-auth-card h2{font-size:17px;margin:0 0 10px}
  .clipi-guest-auth-card p{font-size:13px;line-height:1.5}
  .clipi-guest-shell .clipi-feed-header{z-index:6;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:5px;box-sizing:border-box;padding:0 10px;direction:ltr}
  .clipi-guest-shell .clipi-feed-header .clipi-games-shortcut{position:static;justify-self:start;max-width:100%;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .clipi-guest-shell .clipi-feed-header .clipi-market-shortcut{margin:0;justify-self:center;max-width:100%;overflow:hidden}
  .clipi-guest-shell .clipi-feed-header .clipi-feed-live{justify-self:end;min-width:0;max-width:100%;padding:0 9px;font-size:clamp(12px,3.9vw,19px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

  `}</style>
  <div className="clipi-ambient" aria-hidden="true"/>
  <div className="clipi-feed-stage"><div ref={stage} className="clipi-guest-stage-body">
   <div ref={scroller} className="clipi-feed-scroll" onScroll={scroll} data-feed-locked={confirm?'true':undefined}>
    {height>0&&clips.map((clip,index)=><div key={clip.id} className="clipi-feed-page" data-active={active===index?'true':undefined} style={{height}}>
      {index>=active-1&&index<=active+ahead&&(isSeriesClip(clip)?<SeriesClipCard item={clip} endpoint={endpoint} active={index===active} muted={muted}/>:clip.kind==='viewer-zero'&&!clip.sourceClip?<ViewerZeroHome item={clip} guest onOpen={ask}/>:<GuestClip clip={clip.sourceClip?{id:clip.sourceClip,title:(locale==='ar'?'المشاهد رقم صفر':'Viewer Zero')+' · '+clip.episode+' · '+clip.title}:clip} endpoint={endpoint} current={index===active&&!confirm} muted={muted} setMuted={setMuted} onSignIn={ask} onFirstFrame={()=>setDecodedId(clip.id)} {...shortFeedMediaOptions(shortFeedMediaMode({index,active,playable:!confirm,visible:pageVisible,locked:confirm,warm:warmFor===activeId,warmIndex}))}/>)}</div>)}
   </div>
   {!clips.length&&<div className="clipi-discovery-empty" role="status">{loading?t('جارٍ تحميل الفيديوهات...'):error?<button onClick={()=>load()}>{t('إعادة المحاولة')}</button>:t('لا توجد فيديوهات بعد')}</div>}
   {!!error&&!!clips.length&&<div className="clipi-discovery-empty"><button onClick={()=>load(cursor)}>{t('إعادة المحاولة')}</button></div>}
   <div className="clipi-feed-header">
    <button type="button" className="clipi-games-shortcut" onClick={ask}>{'🎮 '+t('العب')}</button>
    <MarketShortcut overMedia label={t('تسوّق')} onClick={ask}/>
    <button type="button" onClick={ask} className="clipi-feed-live"><FeedIcon name="live" size={21}/>{t('ابدأ البث')}</button>
   </div>
   <div className="clipi-discovery"><div className="clipi-discovery-tabs" role="tablist" aria-label={t('اكتشاف الفيديوهات')}>
    <button type="button" role="tab" aria-selected="true">{t('لك')}</button>
    <button type="button" role="tab" aria-selected="false" onClick={ask}>{t('أتابعهم')}</button>
   </div><button type="button" className="clipi-discovery-settings" aria-label={t('تفضيلات الفيديوهات')} onClick={ask}>☰</button></div>
   <div className="clipi-guest-auth-bar">
    <button type="button" disabled={busy} onClick={ask}>{busy?words.wait:words.pi}</button>
    <MyApps/>
    <LanguageDropdown selected={locale} label="🌐" onPick={onLocale}/>
   </div>
  </div>
  <ClipiDock items={dockItems} page="home" onNavigate={dest=>{if(dest==='home'){if(scroller.current)scroller.current.scrollTop=0}else ask()}}/>
  </div>
  {confirm&&<div className="clipi-sheet-overlay" style={{alignItems:'center',zIndex:30}} onClick={e=>{if(e.target===e.currentTarget&&!busy)setConfirm(false)}}>
   <section className="clipi-guest-auth-card" role="dialog" aria-modal="true" aria-label={words.pi}>
    <h2>{words.pi}</h2>
    {showPiLogin?<><p>{t('أوافق على شروط الخدمة وقواعد المجتمع')}</p>{policyLinks}
      <button disabled={busy} onClick={async()=>{await onAcceptSignIn();}}>{busy?words.wait:words.pi}</button></>:<>
      <p>{t('افتح الرابط داخل PI Browser وسجّل دخولك إلى PI.')}</p>
      <a target="_top" href={continuePi}>{t('المتابعة عبر Pi Browser')}</a></>}
    {!!authError&&<><p role="alert">{authError}</p>{showPiLogin&&<a target="_top" href={continuePi}>{t('المتابعة عبر Pi Browser')}</a>}</>}
    <button disabled={busy} onClick={()=>setConfirm(false)}>{t('إغلاق')}</button>
   </section>
  </div>}
 </div>;
}

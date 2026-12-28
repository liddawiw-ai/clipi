import React,{useEffect,useState,useRef} from 'react';
import {ShortViewCount} from './FeedControls';
import {useShortView} from './useShortView';
import {interfaceLocale,ui} from './interface-language.mjs';
import './viewer-zero.css';
import promotionCover from './assets/viewer-zero-promotion.jpg';
import {promotionCTA} from './series-promotion.mjs';
import {validateSeriesGrant,ownerSeriesBlob} from './protected-series-playback.mjs';
import {auth} from './services';
const title=()=>interfaceLocale()==='ar'?'المشاهد رقم صفر':'VIEWER ZERO';
const tr=(ar,en)=>interfaceLocale()==='ar'?ar:en;
export function mergeSeriesFeed(clips,cards=[]){
 const sources=new Set(cards.map(x=>x.sourceClip).filter(Boolean));
 const slots=new Set(clips.map(c=>c.seriesSlot).filter(Boolean));
 return [...cards.filter(c=>!slots.has(c.slot)),...clips.filter(c=>!sources.has(c.id))];
}
export const isSeriesClip=item=>item?.kind==='viewer-zero-redirect'||item?.kind==='viewer-zero-founder';
export function SeriesClipCard({item,endpoint,request,viewer,active,muted}){
 const [source,setSource]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),player=useRef(null),session=useRef(null);
 const owner=item.kind==='viewer-zero-founder'&&item.ownerPlayback===true;
 const viewCount=useShortView({clip:item.id,viewer:viewer?.uid,player,active:active&&!!source,views:item.views,record:visit=>request('/account-number',{op:'shortWatch',clip:item.id,visit,finished:false})});
 useEffect(()=>{
  const s={controller:new AbortController(),blob:null,path:null,fetching:false};session.current=s;
  setSource(null);setError(false);setBusy(false);
  return ()=>{s.controller.abort();if(s.blob)URL.revokeObjectURL(s.blob);if(session.current===s)session.current=null}
 },[item.id,viewer?.uid,active,owner]);
 const alive=s=>session.current===s&&!s.controller.signal.aborted&&auth().currentUser?.uid===viewer?.uid;
 async function authorizedFallback(s){
  if(!owner||!s||!alive(s)||s.fetching||!s.path)return;
  s.fetching=true;setSource(null);setBusy(true);setError(false);
  try{
    const blob=await ownerSeriesBlob({endpoint,clip:item.id,path:s.path,signal:s.controller.signal,getToken:async()=>{
     const current=auth().currentUser;if(!current||current.uid!==viewer?.uid)throw Error('Owner session inactive');return current.getIdToken();
    }});
    if(!alive(s))return;
    s.blob=URL.createObjectURL(blob);setSource(s.blob);
  }catch{if(alive(s))setError(true)}finally{if(alive(s))setBusy(false)}
 }
 async function open(){
  const s=session.current;if(!owner||busy||!active||!s||!alive(s))return;
  setBusy(true);setError(false);if(s.blob){URL.revokeObjectURL(s.blob);s.blob=null}
  try{const r=await request('/account-number',{op:'shortSeriesOpen',clip:item.id,seriesSlot:item.seriesSlot},s.controller.signal);
   if(!validateSeriesGrant(item.id,r.playbackUrl))throw Error('Invalid playback');
   if(!alive(s))return;s.path=r.playbackUrl;s.fetching=false;
   // Cookie-based streaming first on a normal top-level browser; inside PiNet
   // go directly through the already-authorized bearer path.
   if(window.top!==window.self){await authorizedFallback(s);return}
   setSource(endpoint+r.playbackUrl);
  }catch{if(alive(s))setError(true)}finally{if(alive(s))setBusy(false)}
 }
 function mediaFailed(){
  const s=session.current;if(!s||!alive(s))return;
  if(!s.fetching&&s.path){void authorizedFallback(s);return}
  if(s.blob){URL.revokeObjectURL(s.blob);s.blob=null}setSource(null);setError(true)
 }
 if(owner&&active&&source)return <div className="viewer-zero-feed-cover"><video ref={player} className="clipi-protected-series-player" src={source} autoPlay controls playsInline muted={muted} preload="auto" onError={mediaFailed}/><div className="clipi-protected-series-counter"><ShortViewCount count={viewCount} label={tr('المشاهدات','Views')}/></div></div>;
 return <ViewerZeroHome item={{...item,part:item.seriesPart,episode:item.seriesEpisode,slot:item.seriesSlot,free:false,locked:!owner,redirectUrl:owner?null:item.redirectUrl,ownerPlayback:owner}} onOpen={open} busy={busy} playbackError={error}/>;
}
export default function ViewerZeroHome({item,guest=false,onOpen,busy=false,playbackError=false}){
 const paid=item.free!==true,locked=item.locked===true;
 const redirect=locked&&item.redirectUrl;
 // The art is the existing public promotional cover from DramaZivo's free
 // episode. Never ask the protected clip for poster, stream or video bytes.
 if(redirect)return <div className="viewer-zero-feed-cover clipi-series-promotion" data-testid="viewer-zero-home-card">
   <img className="clipi-series-promotion-art" src={promotionCover} alt="" draggable="false"/>
   <div className="clipi-series-promotion-shade" aria-hidden="true"/>
   <div className="clipi-series-promotion-copy">
    <span className="clipi-series-promotion-brand">DramaZivo · ORIGINAL</span>
    <strong>{title()}</strong>
    <p>{tr('الجزء','Part')} {item.part} · {tr('الحلقة','Episode')} {item.episode}</p>
    <ShortViewCount count={item.views} label={ui('المشاهدات')}/>
    <a className="clipi-drama-redirect" href={redirect} target="_top" rel="noreferrer">{promotionCTA(interfaceLocale())}<span aria-hidden="true"> ↗</span></a>
   </div>
 </div>;
 return <div className="viewer-zero-feed-cover" data-testid="viewer-zero-home-card">
   <div className="viewer-zero-feed-art" aria-hidden="true"><span>0</span><div/></div>
   <div className="viewer-zero-feed-copy">
    <small>{tr('مسلسل حصري • دراما قصيرة','Exclusive short drama')}</small>
    <strong>{title()}</strong>
    <p>{tr('الجزء','Part')} {item.part} · {tr('الحلقة','Episode')} {item.episode}</p>
    {!!item.title&&<h2 dir="auto">{item.title}</h2>}
    <small>{paid?(locked?tr('🔒 حلقة مدفوعة','🔒 Paid episode'):tr('مفتوحة لهذا الحساب','Unlocked for this account')):tr('مجانية','Free')}</small>
    {locked&&<p>{redirect?tr('شاهد الحلقة على DramaZivo','Watch this episode on DramaZivo'):tr('ادفع 5 Pi لمشاهدة بقية حلقات هذا الجزء','Pay 5 Pi to watch the remaining episodes of this part')}</p>}
    <ShortViewCount count={item.views} label={tr('المشاهدات','Views')}/>
    {playbackError&&<p role="alert">{tr('تعذّر فتح الحلقة. حاول مجدداً.','Episode unavailable. Try again.')}</p>}
    {redirect?<a className="clipi-drama-redirect" href={redirect} target="_top" rel="noreferrer">{tr('شاهد على DramaZivo','Watch on DramaZivo')}</a>:<button type="button" disabled={busy} onClick={()=>onOpen(item.slot)}>{guest?tr('سجّل الدخول بحساب Pi','Sign in with Pi'):locked?tr('🔒 فتح الجزء · 5 Pi','🔒 Unlock part · 5 Pi'):tr('▶ مشاهدة الحلقة','▶ Watch episode')}</button>}
   </div>
 </div>;
}

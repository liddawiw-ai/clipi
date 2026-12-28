import React,{useEffect,useState,useRef} from 'react';
import {ShortViewCount} from './FeedControls';
import {useShortView} from './useShortView';
import {interfaceLocale,ui} from './interface-language.mjs';
import './viewer-zero.css';
const title=()=>interfaceLocale()==='ar'?'المشاهد رقم صفر':'VIEWER ZERO';
const tr=(ar,en)=>interfaceLocale()==='ar'?ar:en;
export function mergeSeriesFeed(clips,cards=[]){
 const sources=new Set(cards.map(x=>x.sourceClip).filter(Boolean));
 const slots=new Set(clips.map(c=>c.seriesSlot).filter(Boolean));
 return [...cards.filter(c=>!slots.has(c.slot)),...clips.filter(c=>!sources.has(c.id))];
}
export const isSeriesClip=item=>item?.kind==='viewer-zero-redirect'||item?.kind==='viewer-zero-founder';
export function SeriesClipCard({item,endpoint,request,viewer,active,muted}){
 const [source,setSource]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),player=useRef(null);
 const owner=item.kind==='viewer-zero-founder'&&item.ownerPlayback===true;
 const viewCount=useShortView({clip:item.id,viewer:viewer?.uid,player,active:active&&!!source,views:item.views,record:visit=>request('/account-number',{op:'shortWatch',clip:item.id,visit,finished:false})});
 useEffect(()=>{setSource(null);setError(false)},[item.id,viewer?.uid,active]);
 async function open(){
  if(!owner||busy||!active)return;
  setBusy(true);setError(false);
  try{const r=await request('/account-number',{op:'shortSeriesOpen',clip:item.id,seriesSlot:item.seriesSlot});
   if(!new RegExp('^/shorts/series-private/'+item.id+'/[a-f0-9]{64}$').test(r.playbackUrl))throw Error('Invalid playback');
   setSource(endpoint+r.playbackUrl);
  }catch{setError(true)}finally{setBusy(false)}
 }
 if(owner&&active&&source)return <div className="viewer-zero-feed-cover"><video ref={player} className="clipi-protected-series-player" src={source} autoPlay controls playsInline muted={muted} preload="auto" onError={()=>{setSource(null);setError(true)}}/><div className="clipi-protected-series-counter"><ShortViewCount count={viewCount} label={tr('المشاهدات','Views')}/></div></div>;
 return <ViewerZeroHome item={{...item,part:item.seriesPart,episode:item.seriesEpisode,slot:item.seriesSlot,free:false,locked:!owner,redirectUrl:owner?null:item.redirectUrl,ownerPlayback:owner}} onOpen={open} busy={busy} playbackError={error}/>;
}
export default function ViewerZeroHome({item,guest=false,onOpen,busy=false,playbackError=false}){
 const paid=item.free!==true,locked=item.locked===true;
 const redirect=locked&&item.redirectUrl;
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

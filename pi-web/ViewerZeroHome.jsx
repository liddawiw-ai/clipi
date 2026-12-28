import React from 'react';
import {interfaceLocale,ui} from './interface-language.mjs';
import './viewer-zero.css';
const title=()=>interfaceLocale()==='ar'?'المشاهد رقم صفر':'VIEWER ZERO';
const tr=(ar,en)=>interfaceLocale()==='ar'?ar:en;
export function mergeSeriesFeed(clips,cards=[]){
 const sources=new Set(cards.map(x=>x.sourceClip).filter(Boolean));
 return [...cards,...clips.filter(c=>!sources.has(c.id))];
}
export default function ViewerZeroHome({item,guest=false,onOpen}){
 const paid=item.free!==true,locked=item.locked===true;
 return <div className="viewer-zero-feed-cover" data-testid="viewer-zero-home-card">
   <div className="viewer-zero-feed-art" aria-hidden="true"><span>0</span><div/></div>
   <div className="viewer-zero-feed-copy">
    <small>{tr('مسلسل حصري • دراما قصيرة','Exclusive short drama')}</small>
    <strong>{title()}</strong>
    <p>{tr('الجزء','Part')} {item.part} · {tr('الحلقة','Episode')} {item.episode}</p>
    {!!item.title&&<h2 dir="auto">{item.title}</h2>}
    <small>{paid?(locked?tr('🔒 حلقة مدفوعة','🔒 Paid episode'):tr('مفتوحة لهذا الحساب','Unlocked for this account')):tr('مجانية','Free')}</small>
    {locked&&<p>{tr('ادفع 5 Pi لمشاهدة بقية حلقات هذا الجزء','Pay 5 Pi to watch the remaining episodes of this part')}</p>}
    <button type="button" onClick={()=>onOpen(item.slot)}>{guest?tr('سجّل الدخول بحساب Pi','Sign in with Pi'):locked?tr('🔒 فتح الجزء · 5 Pi','🔒 Unlock part · 5 Pi'):tr('▶ مشاهدة الحلقة','▶ Watch episode')}</button>
   </div>
 </div>;
}

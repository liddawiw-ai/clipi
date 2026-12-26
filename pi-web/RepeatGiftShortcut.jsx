import React,{useEffect,useState} from 'react';
import {repeatSeconds,repeatNeedsConfirmation} from './repeat-gift.mjs';
import './repeat-gift.css';

// One press schedules validation only. No timer ever calls onRepeat.
export default function RepeatGiftShortcut({offer,busy,hidden,issue,bottom,translate:t,onRepeat,onDismiss,onExpire}){
  const [seconds,setSeconds]=useState(()=>repeatSeconds(offer));
  const [confirm,setConfirm]=useState(null);
  useEffect(()=>{
    setConfirm(null);
    if(!offer||offer.expiresAt==null){setSeconds(0);return;}
    const update=()=>{const left=repeatSeconds(offer);setSeconds(left);if(!left)onExpire(offer);};
    update();
    const id=setInterval(update,150);
    return()=>clearInterval(id);
  },[offer,onExpire]);
  useEffect(()=>{if(hidden)setConfirm(null)},[hidden]);
  const active=confirm===offer;
  if(hidden||!offer||seconds<=0)return null;
  const total=offer.total.toLocaleString();
  const label=t('إعادة إرسال الهدية')+' · ×'+offer.quantity+' · '+total+' 💎 · '+offer.recipientName;
  const preventHeld=event=>{if(event.repeat)event.preventDefault()};
  function tap(){
    if(busy||repeatSeconds(offer)<=0)return;
    if(repeatNeedsConfirmation(offer)){setConfirm(offer);return;}
    onRepeat(offer,false);
  }
  return <aside className="clipi-repeat-gift" style={Number.isFinite(bottom)?{bottom}:undefined} aria-label={label} data-clipi-control="true">
    {active?<div role="group" className="clipi-repeat-confirm">
      <strong>{t('تأكيد إرسال الهدايا')}</strong>
      <span>{offer.recipientName} · ×{offer.quantity} · {total} 💎</span>
      <div><button type="button" onClick={()=>setConfirm(null)}>{t('إلغاء')}</button><button type="button" disabled={busy} onKeyDown={preventHeld} onClick={()=>{setConfirm(null);if(repeatSeconds(offer)>0)onRepeat(offer,true)}}>{t('تأكيد الإرسال')}</button></div>
    </div>:null}
    {issue&&<small role="status">{issue}</small>}
    <button type="button" className="clipi-repeat-dismiss" aria-label={t('إغلاق')} onClick={onDismiss}>×</button>
    <button type="button" className="clipi-repeat-circle" onKeyDown={preventHeld} aria-label={label} disabled={busy||active} onClick={tap}>
      <span className="clipi-repeat-seconds">{busy?'…':seconds}</span>
      <span>{t('إعادة الإرسال')}</span>
      <span className="clipi-repeat-quantity">×{offer.quantity}</span>
    </button>
    <strong className="clipi-repeat-price">{total} 💎</strong>
  </aside>;
}

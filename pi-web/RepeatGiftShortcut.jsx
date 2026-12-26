import React,{useEffect,useState} from 'react';
import {repeatSeconds,repeatFraction} from './repeat-gift.mjs';
import './repeat-gift.css';

// One press schedules validation only. No timer ever calls onRepeat.
export default function RepeatGiftShortcut({offer,busy,hidden,issue,bottom,translate:t,onRepeat,onDismiss,onExpire}){
  const [seconds,setSeconds]=useState(()=>repeatSeconds(offer)),[fraction,setFraction]=useState(()=>repeatFraction(offer));
  useEffect(()=>{
    if(!offer||offer.expiresAt==null){setSeconds(0);setFraction(0);return;}
    const update=()=>{const left=repeatSeconds(offer);setSeconds(left);setFraction(repeatFraction(offer));if(!left)onExpire(offer);};
    update();
    const id=setInterval(update,50);
    return()=>clearInterval(id);
  },[offer,onExpire]);
  if(hidden||!offer||seconds<=0)return null;
  const total=offer.total.toLocaleString();
  const label=t('إعادة إرسال الهدية')+' · ×'+offer.quantity+' · '+total+' 💎 · '+offer.recipientName;
  const preventHeld=event=>{if(event.repeat)event.preventDefault()};
  function tap(){
    if(busy||repeatSeconds(offer)<=0)return;
    onRepeat(offer);
  }
  return <aside className="clipi-repeat-gift" style={Number.isFinite(bottom)?{bottom}:undefined} aria-label={label} data-clipi-control="true">
    {issue&&<small role="status">{issue}</small>}
    <button type="button" className="clipi-repeat-dismiss" aria-label={t('إغلاق')} onClick={onDismiss}>×</button>
    <button type="button" className="clipi-repeat-circle" style={{'--remaining':fraction}} onKeyDown={preventHeld} aria-label={label} disabled={busy} onClick={tap}>
      <span className="clipi-repeat-seconds">{busy?'…':seconds}</span>
      <span>{t('إعادة الإرسال')}</span>
      <span className="clipi-repeat-quantity">×{offer.quantity}</span>
    </button>
    <strong className="clipi-repeat-price">{total} 💎</strong><small className="clipi-repeat-price">{offer.recipientName}</small>
  </aside>;
}

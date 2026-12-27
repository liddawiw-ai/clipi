import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {repeatSeconds,repeatNeedsConfirmation,repeatRing} from './repeat-gift.mjs';
import './repeat-gift.css';

// Explicit tap only. The timer only redraws the progress ring and expires
// the offer; an admitted request stays visible and locked until its receipt.
export default function RepeatGiftShortcut({offer,busy,hidden,issue,bottom,anchor,translate:t,onRepeat,onExpire}){
  const [tick,setTick]=useState(Date.now);
  const [confirm,setConfirm]=useState(null);
  const [position,setPosition]=useState(null);
  useEffect(()=>{
    setConfirm(null);
    if(!offer)return;
    let timer;const update=()=>{const now=Date.now();setTick(now);if(repeatSeconds(offer,now)<=0){onExpire(offer);return;}timer=setTimeout(update,40)};
    update();return()=>clearTimeout(timer);
  },[offer,onExpire,busy]);
  useEffect(()=>{if(hidden)setConfirm(null)},[hidden]);
  useEffect(()=>{
    if(!offer||hidden)return;
    const align=()=>{const rect=anchor?.current?.getBoundingClientRect?.();setPosition(rect?{bottom:Math.max(0,window.innerHeight-rect.bottom)+(bottom??112),right:Math.max(0,window.innerWidth-rect.right)+9,maxWidth:Math.max(78,rect.width-18)}:null)};
    align();window.addEventListener('resize',align);window.visualViewport?.addEventListener('resize',align);
    const observer=typeof ResizeObserver==='function'&&anchor?.current instanceof Element?new ResizeObserver(align):null;observer?.observe(anchor.current);
    return()=>{window.removeEventListener('resize',align);window.visualViewport?.removeEventListener('resize',align);observer?.disconnect()};
  },[offer,hidden,bottom,anchor]);
  const seconds=repeatSeconds(offer,Math.max(tick,Date.now())),fraction=repeatRing(offer,Math.max(tick,Date.now()));
  const active=confirm===offer;
  if(hidden||!offer||(!busy&&seconds<=0))return null;
  const total=offer.total.toLocaleString();
  const label=t('إعادة إرسال الهدية')+' · ×'+offer.quantity+' · '+total+' 💎 · '+offer.recipientName;
  const preventHeld=event=>{if(event.repeat)event.preventDefault()};
  function tap(){
    if(busy||repeatSeconds(offer)<=0)return;
    if(repeatNeedsConfirmation(offer)){setConfirm(offer);return;}
    onRepeat(offer,false);
  }
  // Full-screen cinematic entrances can themselves portal to document.body.
  // Use a room-bounded fixed portal above those visuals, not above modal UI:
  // the parent hides this control whenever a modal, mic menu or keyboard opens.
  return createPortal(<aside className="clipi-repeat-gift" style={position??(Number.isFinite(bottom)?{bottom}:undefined)} aria-label={label} data-clipi-control="true">
    {active?<div role="group" className="clipi-repeat-confirm">
      <strong>{t('تأكيد إرسال الهدايا')}</strong>
      <span>{offer.recipientName} · ×{offer.quantity} · {total} 💎</span>
      <div><button type="button" onClick={()=>setConfirm(null)}>{t('إلغاء')}</button><button type="button" disabled={busy} onKeyDown={preventHeld} onClick={()=>{setConfirm(null);if(repeatSeconds(offer)>0)onRepeat(offer,true)}}>{t('تأكيد الإرسال')}</button></div>
    </div>:null}
    {issue&&<small role="status">{issue}</small>}
    <button type="button" className="clipi-repeat-circle" onKeyDown={preventHeld} aria-label={label} aria-busy={busy} disabled={busy||active} onClick={tap}>
      <svg aria-hidden="true" className="clipi-repeat-ring" viewBox="0 0 80 80"><circle className="clipi-repeat-track" cx="40" cy="40" r="36" fill="none" strokeWidth="3.5"/><circle className="clipi-repeat-progress" cx="40" cy="40" r="36" pathLength="100" fill="none" strokeWidth="3.5" strokeDasharray={`${fraction*100} 100`} transform="rotate(-90 40 40)"/></svg>
      <span className="clipi-repeat-seconds">{busy?'…':seconds}</span>
      <span>{t('إعادة الإرسال')}</span>
      <span className="clipi-repeat-quantity">×{offer.quantity}</span>
    </button>
    <strong className="clipi-repeat-price">{total} 💎</strong>
  </aside>,document.body);
}

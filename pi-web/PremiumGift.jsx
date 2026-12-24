import React,{useRef,useState} from 'react';
import {ui,uiError} from './interface-language.mjs';
import {normalizeRoomNumber} from './ClipiHub';
import {giftablePremium,limitedOffer,premiumItemDays,premiumItems} from './premium-catalog.mjs';
import {premiumRequest} from './premium-payment';
import './premium.css';

export default function PremiumGift({uid}){
  const [number,setNumber]=useState(''),[sku,setSku]=useState(''),[recipient,setRecipient]=useState(null);
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
  const lock=useRef(false);
  const label=id=>ui(id==='vip'?'العضوية الملكية':id===limitedOffer.id?limitedOffer.label:premiumItems[id].label);
  async function act(event){
    event.preventDefault();
    if(lock.current)return;
    lock.current=true;setBusy(true);setStatus('');
    try{
      if(recipient){
        await premiumRequest({op:'premiumGift',number,sku,recipient:recipient.recipient,requestId:recipient.requestId},uid);
        setStatus(ui('تم إهداء الامتياز'));
        setRecipient(null);setNumber('');setSku('');
      }else{
        const account=await premiumRequest({op:'premiumGiftPreview',number},uid);
        setRecipient({...account,requestId:crypto.randomUUID()});
      }
    }catch(e){setStatus(uiError(e))}
    finally{lock.current=false;setBusy(false)}
  }
  return <section className="premium-panel">
    <form className="premium-gift-form" onSubmit={act}>
      <label>{ui('اختر الامتياز')}
        <select value={sku} disabled={busy} onChange={event=>{setSku(event.target.value);setRecipient(null);setStatus('')}}>
          <option value="">{ui('اختر الامتياز')}</option>
          {giftablePremium.map(id=><option key={id} value={id}>{label(id)}</option>)}
        </select>
      </label>
      <label>{ui('معرّف حساب المستلم')}
        <input type="text" inputMode="numeric" dir="ltr" autoComplete="off" value={number} disabled={busy}
          onChange={event=>{setNumber(normalizeRoomNumber(event.target.value).replace(/\D/g,'').slice(0,15));setRecipient(null);setStatus('')}}/>
      </label>
      {recipient&&<div className="premium-gift-recipient">
        {recipient.avatar?.startsWith('data:image/')&&<img src={recipient.avatar} alt=""/>}
        <strong data-clipi-selectable={recipient.name?'true':undefined} dir="auto">{recipient.name||ui('المستخدم')}</strong>
        <bdi data-clipi-selectable="true">{recipient.number}</bdi>
        {premiumItemDays(sku)&&<small>{ui('أسبوع واحد')}</small>}
      </div>}
      <button type="submit" className="premium-primary" disabled={busy||!sku||!number}>
        {ui(recipient?'تأكيد الإهداء':'تحقق من المستلم')}
      </button>
    </form>
    {status&&<p role="status">{status}</p>}
  </section>;
}

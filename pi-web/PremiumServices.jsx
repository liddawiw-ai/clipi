import EntranceStage from './EntranceStage';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';
import {unlockEffectsAudio} from './effect-audio.mjs';
import React,{useEffect,useRef,useState} from 'react';
import RoyalFrame from './RoyalFrame';
import {serviceCatalog,premiumItems,royalFrames} from './premium-catalog.mjs';
import {interfaceLocale,ui,uiError} from './interface-language.mjs';
import {premiumRequest,purchasePremium} from './premium-payment';
import './premium.css';
const paths={crown:'M3 7l5 5 4-8 4 8 5-5-2 12H5L3 7z',room:'M3 21V9l9-6 9 6v12H3zm6 0v-7h6v7',gem:'M3 9l4-5h10l4 5-9 12L3 9zm0 0h18M7 4l5 17 5-17',game:'M6 7h12c3 0 4 4 4 8s-2 5-4 2l-3-3H9l-3 3c-2 3-4 2-4-2s1-8 4-8zm2 2v5m-2-2h4m6-1h.1m2 2h.1',boost:'M3 20l7-7 4 4 7-12m-6 0h6v6',ticket:'M3 6h18v4a2 2 0 000 4v4H3v-4a2 2 0 000-4V6zm12 2v2m0 2v2m0 2v1',heart:'M12 21C7 17 2 13 2 8a5 5 0 0110-1 5 5 0 0110 1c0 5-5 9-10 13z',talent:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6z'};

const amounts=(micro)=>new Intl.NumberFormat(interfaceLocale(),{maximumFractionDigits:6}).format(micro/1000000)+' Pi';
const periods={1:'يوم واحد',7:'أسبوع واحد',30:'٣٠ يومًا'};
const pricing={collection:'حسب التصميم',equipment:'حسب القطعة',tickets:'يحدده المضيف',talents:'يحدده مقدّم الخدمة'};

function EntrancePlayer({asset,label}){
  const [playing,setPlaying]=useState(false),[muted,setMuted]=useState(false),[failed,setFailed]=useState(false);
  const ride=premiumItems[asset].ride;
  function play(){
    unlockEffectsAudio();setFailed(false);setPlaying(true);
  }
  return <div className="premium-film" role="group" aria-label={ui(label)}>
    {playing?<EntranceStage ride={ride} muted={muted} onDone={ok=>{setFailed(!ok);setPlaying(false)}}/>:
      <img className="entry-preview-still" alt="" src={entranceAsset(entranceScenes[ride].image)}/>}
    {playing?<button type="button" onClick={()=>setMuted(v=>!v)}>{ui(muted?'تشغيل الصوت':'كتم الصوت')}</button>:
      <button type="button" onClick={play}>{ui(failed?'تعذّر تشغيل المؤثر. أعد المحاولة.':'تشغيل المؤثر')} ▸</button>}
  </div>;
}

function ProductShelf({service,uid,name,avatar}){
  const vip=service==='vip', frames=service==='royalFrames';
  const options=frames?royalFrames:Object.keys(premiumItems).filter(id=>!royalFrames.includes(id));
  const [item,setItem]=useState(frames?options[0]:vip?'crown':'ember-dragon'),[data,setData]=useState(null);
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[draft,setDraft]=useState('');
  const mounted=useRef(false),lock=useRef(false);
  const sku=vip?'vip':item;
  async function refresh(){
    const next=await premiumRequest({op:'premiumState'},uid);
    if(!mounted.current)return;
    if(!Array.isArray(next?.owned)||!Array.isArray(next?.pending)||!next.prices||!next.appearance){
      setData(null);
      throw new Error('تعذّر تحديث المشتريات');
    }
    setData(next);
  }
  useEffect(()=>{
    mounted.current=true;
    refresh().catch(e=>{if(mounted.current)setStatus(uiError(e))});
    return ()=>{mounted.current=false};
  },[uid]);
  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setStatus('');
    try{
      const message=action?await action():'';
      if(mounted.current)setStatus(message||'');
    }catch(e){if(mounted.current)setStatus(uiError(e))}
    finally{
      try{if(mounted.current)await refresh()}catch{if(mounted.current)setStatus(old=>old||'تعذّر تحديث المشتريات')}
      lock.current=false;if(mounted.current)setBusy(false);
    }
  }
  const meta=premiumItems[item], member=data?.owned.find(p=>p.sku==='vip');
  const purchase=data?.owned.find(p=>p.sku===sku);
  const price=data?.prices[sku],permanent=data?.owned.some(p=>p.sku===item);
  const pendingId=data?.pending.find(p=>p.sku===sku)?.payment;
  const equipped=data?.appearance[meta.slot]===item;
  const photo=avatar?.startsWith('data:image/')?<img src={avatar} alt=""/>:<span>{avatar&&avatar!=='👤'?avatar:(Array.from(name||'C')[0])}</span>;
  function buy(){
    return run(()=>purchasePremium({uid,sku,price,memo:'Clipi · '+ui(vip?'العضوية الملكية':meta.label),pendingId,
      notify:message=>{if(mounted.current)setStatus(message)}}));
  }
  async function setPrice(){
    const normalized=draft.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/[٫,]/,'.');
    if(!/^\d{1,7}(?:\.\d{1,6})?$/.test(normalized))throw Error(ui('سعر غير صالح'));
    const [whole,fraction='']=normalized.split('.');
    await premiumRequest({op:'premiumPrice',sku:item,price:Number(whole)*1000000+Number(fraction.padEnd(6,'0'))},uid);
    return 'تم حفظ السعر';
  }
  return <>
    {meta.slot==='entrance'?<EntrancePlayer key={item} asset={item} label={meta.label}/>:
      <div className={'premium-portrait frame-'+item}>
        {frames?<RoyalFrame id={item} className="royal-frame-preview">{photo}</RoyalFrame>:<div className="premium-medallion">{photo}</div>}
        <strong dir="auto">{name}</strong>{vip&&<span className="clipi-vip-badge">♛ VIP</span>}
      </div>}
    <div className="premium-options" role="group" aria-label={ui('خيارات المعاينة')}>
      {options.map(id=><button type="button" key={id} disabled={busy} aria-pressed={item===id} onClick={()=>{setItem(id);setStatus('');setDraft('')}}>{ui(premiumItems[id].label)}</button>)}
    </div>
    {data&&<div className="premium-sale">
      <span>{ui(vip?'العضوية الملكية':meta.label)}</span>
      {price!=null&&<strong><bdi>{amounts(price)}</bdi> · {ui(vip?'أسبوع واحد':'ملكية دائمة')}</strong>}
      {vip&&member?<small>{ui('العضوية سارية حتى')} {new Intl.DateTimeFormat(interfaceLocale(),{dateStyle:'medium',timeStyle:'short'}).format(member.expires*1000)}</small>:
        !vip&&permanent?<small>{ui('مملوكة')}</small>:
        <>{price==null&&!pendingId?<small>{ui('يحدد المالك سعر هذا المقتنى')}</small>:<>
          <small>{ui(data.network==='Pi Testnet'?'الدفع على شبكة Pi التجريبية':'الدفع إلى محفظة كليبي على شبكة Pi الرئيسية')}</small>
          <button className="premium-primary" disabled={busy||!data.enabled} onClick={buy}>
            {ui(pendingId?'التحقق من الدفعة السابقة':'الدفع بمحفظة Pi')}{!pendingId&&price!=null?' · '+amounts(price):''}
          </button>{!data.enabled&&<small>{ui('الدفع غير متاح حالياً.')}</small>}</>}</>}
      {purchase?.receipt&&<small>{ui('معرّف دفعة Pi')} · <bdi>{purchase.receipt}</bdi></small>}
      {(permanent||(!frames&&member))&&<button disabled={busy} onClick={()=>run(async()=>{
        await premiumRequest({op:'premiumEquip',sku:item,remove:equipped},uid);return 'تم تحديث المظهر';
      })}>{ui(equipped?'إزالة من مظهري':'استخدم في حسابي')}</button>}
    </div>}
    {data?.owner&&!vip&&<form className="premium-price-edit" onSubmit={e=>{e.preventDefault();void run(setPrice)}}>
      <label>{ui('سعر البيع بالباي')}<input inputMode="decimal" value={draft} onChange={e=>setDraft(e.target.value)} placeholder={price==null?'Pi':String(price/1e6)}/></label>
      <button disabled={busy||!draft.trim()}>{ui('حفظ السعر')}</button>
    </form>}
    {status&&<p role="status">{ui(status)}</p>}
    {!data&&<button disabled={busy} onClick={()=>run()}>{ui('تحديث المشتريات')}</button>}
  </>;
}

export default function PremiumServices({service,onSelect,onExisting,uid,name,avatar}){
  const product=serviceCatalog.find(p=>p.id===service);
  if(product){
    const offer=product.id==='vip'||product.id==='collection';
    return <section className="premium-panel">
      <h2>{ui(product.ar)}</h2><p>{ui(product.arDetail)}</p>
      {offer?<><ProductShelf key={uid+service} {...{service,uid,name,avatar}}/>
        {service==='vip'&&<section className="royal-frame-shelf"><h3>{ui('الإطارات الملكية المتحركة')}</h3>
          <ProductShelf key={uid+'royalFrames'} service="royalFrames" {...{uid,name,avatar}}/>
        </section>}</>:<>
        <p>{ui('معاينة فقط · الشراء غير متاح بعد')}</p>
        {product.id==='equipment'&&<button onClick={()=>onExisting(product.id)}>{ui('فتح قسم الألعاب')}</button>}
        {product.id==='tickets'&&<button onClick={()=>onExisting(product.id)}>{ui('فتح مركز المضيف')}</button>}
      </>}
    </section>;
  }
  return <div className="premium-catalog">{serviceCatalog.map(p=>
    <button type="button" key={p.id} onClick={()=>onSelect(p.id)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[p.icon]}/></svg>
      <strong>{ui(p.ar)}</strong><small>{p.price===null?ui(pricing[p.id]):amounts(p.price)+(p.days?' · '+ui(periods[p.days]):'')}</small>
    </button>)}</div>;
}

import EntranceStage from './EntranceStage';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';
import {unlockEffectsAudio} from './effect-audio.mjs';
import React,{useEffect,useRef,useState} from 'react';
import RoyalFrame from './RoyalFrame';
import {serviceCatalog,premiumItems,royalFrames,royalCars} from './premium-catalog.mjs';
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

const groups=[
  ['الإطارات',['crown','jade',...royalFrames]],
  ['السيارات والجيبات',royalCars],
  ['مؤثرات الدخول',['ember-dragon','royal-ocean-liner']]
];

function ProductShelf({uid,name,avatar}){
  const [item,setItem]=useState(''),[data,setData]=useState(null);
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[draft,setDraft]=useState('');
  const mounted=useRef(false),lock=useRef(false),details=useRef(null);
  const vip=serviceCatalog.find(product=>product.id==='vip');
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
  useEffect(()=>{
    const dialog=details.current;
    if(!dialog)return;
    if(typeof dialog.showModal==='function')dialog.showModal();
    else dialog.setAttribute('open','');
    return ()=>{if(dialog.open&&typeof dialog.close==='function')dialog.close()};
  },[item]);
  const member=data?.owned.find(p=>p.sku==='vip');
  const photo=avatar?.startsWith('data:image/')?<img src={avatar} alt=""/>:<span>{avatar&&avatar!=='👤'?avatar:(Array.from(name||'C')[0])}</span>;
  function pendingFor(sku){return data?.pending.find(p=>p.sku===sku)?.payment}
  function priceFor(sku){return data?.prices[sku]??(sku==='vip'?vip.price:premiumItems[sku].price)}
  function buy(sku){
    const label=sku==='vip'?vip.ar:premiumItems[sku].label;
    return run(()=>purchasePremium({uid,sku,price:priceFor(sku),memo:'Clipi · '+ui(label),pendingId:pendingFor(sku),
      notify:message=>{if(mounted.current)setStatus(message)}}));
  }
  function buyButton(sku){
    return <button type="button" className="premium-primary" disabled={busy||!data?.enabled} onClick={()=>buy(sku)}>
      {ui(pendingFor(sku)?'التحقق من الدفعة السابقة':'الدفع بمحفظة Pi')}
    </button>;
  }
  async function setPrice(){
    const normalized=draft.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/[٫,]/,'.');
    if(!/^\d{1,7}(?:\.\d{1,6})?$/.test(normalized))throw Error(ui('سعر غير صالح'));
    const [whole,fraction='']=normalized.split('.');
    await premiumRequest({op:'premiumPrice',sku:item,price:Number(whole)*1000000+Number(fraction.padEnd(6,'0'))},uid);
    setDraft('');
    return 'تم حفظ السعر';
  }
  function itemDetails(sku,meta){
    const purchase=data?.owned.find(p=>p.sku===sku);
    const equipped=data?.appearance[meta.slot]===sku;
    const eligible=purchase||data?.ownerAccess||(member&&meta.includedInVip);
    return <div id={'premium-details-'+sku} className="premium-item-details">
      {meta.slot==='entrance'?<EntrancePlayer key={sku} asset={sku} label={meta.label}/>:
        <div className={'premium-portrait frame-'+sku}>
          {royalFrames.includes(sku)?<RoyalFrame id={sku} className="royal-frame-preview">{photo}</RoyalFrame>:<div className="premium-medallion">{photo}</div>}
          <strong dir="auto">{name}</strong>
        </div>}
      {data&&<div className="premium-item-actions">
        {purchase?<small>{ui('مملوكة')}{purchase.receipt&&<> · <bdi>{purchase.receipt}</bdi></>}</small>:
          priceFor(sku)!=null||pendingFor(sku)?buyButton(sku):<small>{ui('يحدد المالك سعر هذا المقتنى')}</small>}
        {eligible&&<button type="button" disabled={busy} onClick={()=>run(async()=>{
          await premiumRequest({op:'premiumEquip',sku,remove:equipped},uid);return 'تم تحديث المظهر';
        })}>{ui(equipped?'إزالة من مظهري':'استخدم في حسابي')}</button>}
      </div>}
      {status&&<p role="status">{ui(status)}</p>}
      {data?.owner&&<form className="premium-price-edit" onSubmit={e=>{e.preventDefault();void run(setPrice)}}>
        <label>{ui('سعر البيع بالباي')}<input inputMode="decimal" value={draft} onChange={e=>setDraft(e.target.value)} placeholder={priceFor(sku)==null?'Pi':String(priceFor(sku)/1e6)}/></label>
        <button disabled={busy||!draft.trim()}>{ui('حفظ السعر')}</button>
      </form>}
    </div>;
  }
  return <>
    <div className="premium-member-actions">
      <strong><bdi>{amounts(priceFor('vip'))}</bdi> · {ui('أسبوع واحد')}</strong>
      {member?<small>{ui('العضوية سارية حتى')} {new Intl.DateTimeFormat(interfaceLocale(),{dateStyle:'medium',timeStyle:'short'}).format(member.expires*1000)}</small>:data&&buyButton('vip')}
      {data?.owner&&(data.ownerAccess?<small>{ui('امتيازات المالك مفعّلة')}</small>:
        <button type="button" disabled={busy} onClick={()=>run(async()=>{
          await premiumRequest({op:'premiumEnableOwnerAccess'},uid);return 'امتيازات المالك مفعّلة';
        })}>{ui('تفعيل امتيازات المالك مجانًا')}</button>)}
      {data&&!data.enabled&&<small>{ui('الدفع غير متاح حالياً.')}</small>}
      {!item&&status&&<p role="status">{ui(status)}</p>}
      {!data&&<button type="button" disabled={busy} onClick={()=>run()}>{ui('تحديث المشتريات')}</button>}
    </div>
    <div className="premium-item-grid">
      {groups.map(([heading,items])=><section className="premium-item-group" key={heading}>
        <h3>{ui(heading)}</h3>
        <ul>{items.map(sku=>{
          const meta=premiumItems[sku],price=priceFor(sku);
          return <li key={sku}>
            <button type="button" className="premium-item-card" disabled={busy} aria-haspopup="dialog"
              onClick={()=>{setItem(sku);setDraft('');setStatus('')}}>
              <span className={'premium-card-art frame-'+sku}>
                {meta.ride?<img src={entranceAsset(entranceScenes[meta.ride].image)} alt="" loading="lazy"/>:
                  royalFrames.includes(sku)?<img src={'/royal-frames/'+sku+'-still.webp'} alt="" loading="lazy"/>:
                  <span className="premium-medallion" aria-hidden="true">{sku==='crown'?'♛':'✦'}</span>}
              </span>
              <strong>{ui(meta.label)}</strong>
              {price!=null?<bdi>{amounts(price)}</bdi>:<small>{ui(meta.includedInVip?'ضمن العضوية':'السعر عند التوفر')}</small>}
            </button>
          </li>;
        })}</ul>
      </section>)}
    </div>
    {item&&<dialog className="premium-item-dialog" ref={details} aria-labelledby="premium-item-title"
      onCancel={event=>{event.preventDefault();if(!busy)setItem('')}}>
      <div className="premium-dialog-heading">
        <h3 id="premium-item-title">{ui(premiumItems[item].label)}</h3>
        <button type="button" disabled={busy} onClick={()=>setItem('')}>{ui('إغلاق')}</button>
      </div>
      {priceFor(item)!=null&&<p><bdi>{amounts(priceFor(item))}</bdi></p>}
      {itemDetails(item,premiumItems[item])}
    </dialog>}
  </>;
}

export default function PremiumServices({service,onSelect,onExisting,uid,name,avatar}){
  const product=serviceCatalog.find(p=>p.id===(service==='collection'?'vip':service));
  if(product){
    const offer=product.id==='vip';
    return <section className="premium-panel">
      <h2>{ui(product.ar)}</h2><p>{ui(product.arDetail)}</p>
      {offer?<ProductShelf key={uid} {...{uid,name,avatar}}/>:<>
        <p>{ui('معاينة فقط · الشراء غير متاح بعد')}</p>
        {product.id==='equipment'&&<button onClick={()=>onExisting(product.id)}>{ui('فتح قسم الألعاب')}</button>}
        {product.id==='tickets'&&<button onClick={()=>onExisting(product.id)}>{ui('فتح مركز المضيف')}</button>}
      </>}
    </section>;
  }
  return <div className="premium-catalog">{serviceCatalog.filter(p=>p.id!=='collection').map(p=>
    <button type="button" key={p.id} onClick={()=>onSelect(p.id)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[p.icon]}/></svg>
      <strong>{ui(p.ar)}</strong><small>{p.price===null?ui(pricing[p.id]):amounts(p.price)+(p.days?' · '+ui(periods[p.days]):'')}</small>
    </button>)}</div>;
}

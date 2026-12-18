import React,{useEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {animatedShopFramePath,isAnimatedShopFrame,shopArtwork,shopBundle,shopItems,shopByCategory,shopFrameInventory,shopOwns,shopTabs,shopNewPremium} from './shop-catalog.mjs';
import {limitedOffer,premiumItems} from './premium-catalog.mjs';
import RoyalFrame from './RoyalFrame';
import {recordedEntrances,recordedEntranceByRide,recordedEntranceMediaPath} from '../worker/android-entrance-catalog.mjs';
import EntranceStage from './EntranceStage';
import {entranceCinema} from './entrance-cinema.mjs';
import {entranceAsset,entranceScenes} from './entrance-scenes.mjs';
import {unlockEffectsAudio} from './effect-audio.mjs';
import {premiumRequest,purchasePremium} from './premium-payment';
import {ui,uiError,interfaceLocale} from './interface-language.mjs';
import './clipi-store.css';

const amount=price=>new Intl.NumberFormat(interfaceLocale(),{maximumFractionDigits:6}).format(price/1e6)+' Pi';
const rideFor=sku=>premiumItems[sku]?.ride??shopNewPremium[sku]?.ride??recordedEntrances[sku]?.ride;
const artFor=(sku,art)=>{
 const ride=rideFor(sku),scene=entranceScenes[ride],recorded=recordedEntranceByRide[ride];
 return entranceCinema(ride)?.poster??(art?shopArtwork(art):scene?entranceAsset(scene.image):recorded?recordedEntranceMediaPath(recorded.id+'-still.webp'):null);
};

export default function ClipiStore({uid,name,avatar,other,initialTab='frames',ownedOnly=false}){
 const [tab,setTab]=useState(initialTab),[state,setState]=useState(null),[selected,select]=useState(null);
 const [playing,play]=useState(false),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[draft,setDraft]=useState('');
 const lock=useRef(false),alive=useRef(false),dialog=useRef(null),previewPlayer=useRef(null);
 useEffect(()=>{
  alive.current=true;
  premiumRequest({op:'premiumState'},uid).then(data=>{if(alive.current)setState(data)})
    .catch(e=>{if(alive.current)setNotice(uiError(e))});
  return ()=>{alive.current=false};
 },[uid]);
 async function run(action){
  if(lock.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{
   const message=await action();
   const data=await premiumRequest({op:'premiumState'},uid);
   if(alive.current){setState(data);setNotice(message||'')}
  }catch(e){if(alive.current)setNotice(uiError(e));}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{
  const current=dialog.current;
  if(current&&!current.open)current.showModal();
 },[selected?.sku]);
 const priceFor=item=>state?.prices?.[item.sku]??item.pi;
 const pending=sku=>state?.pending?.find(item=>item.sku===sku)?.payment;
 const entitled=sku=>shopOwns(state,sku,premiumItems,limitedOffer);
 const owns=sku=>shopOwns({...state,ownerAccess:false},sku,premiumItems,limitedOffer);
 const paymentLabel=sku=>ui(pending(sku)?'التحقق من الدفعة السابقة':'الدفع بمحفظة Pi');
 function buy(sku,label,price){
  void run(()=>purchasePremium({uid,sku,price,memo:'Clipi · '+ui(label),pendingId:pending(sku),
    notify:message=>{if(alive.current)setNotice(message)}}));
 }
 function startPreview(update){
  unlockEffectsAudio();
  flushSync(update);
  previewPlayer.current?.();
 }
 function choose(sku,label,art,start=false){
  const open=()=>{setNotice('');setDraft('');select({...shopItems[sku],category:premiumItems[sku]?.slot==='frame'?'frames':shopItems[sku]?.category,label,art});play(start);};
  if(start)startPreview(open);else open();
 }
 function visual(sku,art){
  if(isAnimatedShopFrame(sku))return <img src={animatedShopFramePath(sku,true)} alt="" loading="lazy"/>;
  const url=artFor(sku,art);
  return url?<img src={url} alt="" loading="lazy"/>:<RoyalFrame id={sku} className="clipi-shop-frame">👤</RoyalFrame>;
 }
 function card(item,inBundle=false){
  const {sku,label,art}=item;
  return <article key={sku} className={'clipi-shop-card '+item.category}>
   <button className="clipi-shop-art" type="button" aria-label={ui(label)} aria-haspopup="dialog" onClick={()=>choose(sku,label,art,Boolean(rideFor(sku)))}>
    {visual(sku,art)}
    {!inBundle&&item.category==='entrances'&&<span aria-hidden="true" className="clipi-shop-play">▶</span>}
   </button>
   <strong>{item.category!=='ribbons'||inBundle?ui(label):null}</strong>
   {!inBundle&&<>
    {!ownedOnly&&<bdi className="clipi-shop-price">{amount(priceFor(item))}</bdi>}
    {ownedOnly||owns(sku)?<button type="button" className="clipi-shop-action" onClick={()=>choose(sku,label,art)} aria-haspopup="dialog">
     {ui('مملوكة')}
    </button>:<button type="button" className="clipi-shop-action" disabled={busy||!state?.enabled}
     onClick={()=>buy(sku,label,priceFor(item))}>
     {paymentLabel(sku)}
    </button>}
   </>}
  </article>;
 }
 const cards=(ownedOnly&&tab==='frames'?shopFrameInventory(premiumItems):shopByCategory(tab))
  .filter(item=>!ownedOnly||owns(item.sku))
  .sort((a,b)=>priceFor(a)-priceFor(b));
 const tabs=ownedOnly?shopTabs.filter(([key])=>['frames','cars','entrances','ribbons'].includes(key)):shopTabs;
 const equipped=selected&&Object.values(state?.appearance||{}).includes(selected.sku);
 return <section className="clipi-shop" dir="rtl">
  <nav className="clipi-shop-tabs" aria-label={ui(ownedOnly?'الحقيبة':'متجر كليبي')}>
   {tabs.map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setNotice('')}}>{ui(label)}</button>)}
  </nav>
  <h2>{ui(shopTabs.find(([key])=>key===tab)[1])}</h2>
  {!ownedOnly&&state?.enabled===false&&tab!=='other'&&<p role="status">{ui('الدفع غير متاح حالياً.')}</p>}
  {ownedOnly&&state&&!cards.length&&<p role="status">{ui('ما عندك مقتنيات في هذا القسم بعد.')}</p>}
  {!selected&&notice&&<p role="status">{ui(notice)}</p>}
  {tab==='other'?other:<>
   <div className={'clipi-shop-grid '+(tab==='ribbons'?'ribbons':'')}>
    {tab==='bundle'?shopBundle.items.map(([sku,label,art])=>card({...shopItems[sku],label,art},true)):cards.map(i=>card(i))}
   </div>
   {tab==='bundle'&&<div className="clipi-shop-bundle">
    <strong><bdi>{amount(shopBundle.price)}</bdi></strong>
    <button type="button" disabled={busy||!state?.enabled||state?.owned?.some(i=>i.sku===shopBundle.id)}
     onClick={()=>buy(shopBundle.id,shopBundle.label,shopBundle.price)}>
     {state?.owned?.some(i=>i.sku===shopBundle.id)?ui('مملوكة'):paymentLabel(shopBundle.id)}
    </button>
   </div>}
  </>}
  {selected&&<dialog ref={dialog} className="clipi-shop-dialog" onCancel={e=>{e.preventDefault();if(!busy)select(null)}}>
   <h3>{ui(selected.label)}</h3>
   <div className="clipi-shop-preview">
    {playing&&(rideFor(selected.sku)||selected.category==='ribbons')?<EntranceStage key={selected.sku} ride={rideFor(selected.sku)||0}
      previewPlayer={previewPlayer} name={selected.category==='ribbons'?name||ui('مستخدم كليبي'):undefined} ribbon={selected.category==='ribbons'?selected.sku:null} avatar={avatar}
      onDone={()=>play(false)}/>:selected.category==='frames'?<RoyalFrame id={selected.sku} className="royal-frame-preview">{avatar?.startsWith('data:image/')?<img src={avatar} alt=""/>:avatar||'👤'}</RoyalFrame>:visual(selected.sku,selected.art)}
   </div>
   {(rideFor(selected.sku)||selected.category==='ribbons')&&!playing&&<button onClick={()=>startPreview(()=>play(true))}>{ui('تشغيل المؤثر')}</button>}
   {!ownedOnly&&!owns(selected.sku)&&<button type="button" disabled={busy||!state?.enabled} onClick={()=>buy(selected.sku,selected.label,priceFor(selected))}>
    {paymentLabel(selected.sku)} · <bdi>{amount(priceFor(selected))}</bdi>
   </button>}
   {entitled(selected.sku)&&<button type="button" disabled={busy} onClick={()=>run(async()=>{
    await premiumRequest({op:'premiumEquip',sku:selected.sku,remove:equipped},uid);
    return 'تم تحديث المظهر';
   })}>{ui(equipped?'إزالة من مظهري':'استخدم في حسابي')}</button>}
   {!ownedOnly&&state?.owner&&<form onSubmit={e=>{
    e.preventDefault();
    void run(async()=>{
     const price=Math.round(Number(draft.replace(',','.'))*1e6);
     await premiumRequest({op:'premiumPrice',sku:selected.sku,price},uid);
     return 'تم حفظ السعر';
    });
   }}>
    <label>{ui('سعر البيع بالباي')} <input inputMode="decimal" value={draft} onChange={e=>setDraft(e.target.value)}/></label>
    <button disabled={busy||!draft.trim()}>{ui('حفظ السعر')}</button>
   </form>}
   {notice&&<p role="status">{ui(notice)}</p>}
   <button disabled={busy} onClick={()=>select(null)}>{ui('إغلاق')}</button>
  </dialog>}
 </section>;
}

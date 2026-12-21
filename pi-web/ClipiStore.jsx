import React,{useEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {animatedShopFramePath,isAnimatedShopFrame,shopArtwork,shopBundle,shopItems,shopByCategory,shopFrameInventory,shopOwns,shopTabs,shopNewPremium} from './shop-catalog.mjs';
import {limitedOffer,premiumItems} from './premium-catalog.mjs';
import RoyalFrame from './RoyalFrame';
import {recordedEntrances,recordedEntranceByRide,recordedEntranceMediaPath} from '../worker/android-entrance-catalog.mjs';
import EntranceStage from './EntranceStage';
import GalaxySweeperEntrance,{galaxySweeperId} from './GalaxySweeperEntrance';
import {entranceCinema} from './entrance-cinema.mjs';
import {entranceAsset,entranceScenes} from './entrance-scenes.mjs';
import {unlockEffectsAudio} from './effect-audio.mjs';
import {premiumRequest,purchasePremium} from './premium-payment';
import {ui,uiError,interfaceLocale} from './interface-language.mjs';
import {cosmeticMedia,ManagedFrame,useManagedCosmetics} from './ManagedCosmetics';
import {PreviewClip} from './OwnerAdminMedia';
import {ownerEntranceGroup} from './owner-admin-catalog.mjs';
import './clipi-store.css';

const amount=price=>new Intl.NumberFormat(interfaceLocale(),{maximumFractionDigits:6}).format(price/1e6)+' Pi';
const rideFor=sku=>premiumItems[sku]?.ride??shopNewPremium[sku]?.ride??recordedEntrances[sku]?.ride;
const artFor=(sku,art)=>{
 const ride=rideFor(sku),scene=entranceScenes[ride],recorded=recordedEntranceByRide[ride];
 return entranceCinema(ride)?.poster??(art?shopArtwork(art):scene?entranceAsset(scene.image):recorded?recordedEntranceMediaPath(recorded.id+'-still.webp'):null);
};

export default function ClipiStore({uid,name,avatar,other,request,initialTab='frames',ownedOnly=false,
 legacyRides=[],onLegacyRide,onClearLegacyRide,onLookChange}){
 const managed=useManagedCosmetics(request,uid);
 const [custom,setCustom]=useState(null);
 const [customPlaying,setCustomPlaying]=useState(false);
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
 },[selected?.sku,custom?.id]);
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
 const managedName=item=>item.fields[interfaceLocale()==='ar'?'nameAr':'nameEn'];
 const activeCustom=section=>managed.items?.find(item=>item.section===section&&item.equipped);
 function applyCustom(item){
  void run(async()=>{
   await managed.equip(item,!item.equipped);
   if(!item.equipped&&item.section==='entrances')onClearLegacyRide?.();
   await managed.refresh();
   onLookChange?.();
  });
 }
 function useStandard(sku,remove=false){
  void run(async()=>{
   await premiumRequest({op:'premiumEquip',sku,remove},uid);
   const slot=premiumItems[sku]?.slot;
   const current=slot==='frame'?activeCustom('frames'):slot==='entrance'?activeCustom('entrances'):null;
   if(!remove&&current){await managed.equip(current,false);await managed.refresh();}
   if(!remove&&slot==='entrance')onClearLegacyRide?.();
   onLookChange?.();
   return 'تم تحديث المظهر';
  });
 }
 function useLegacy(item){
  void run(async()=>{
   const current=activeCustom('entrances');
   if((item.owned||state?.ownerAccess)&&!item.equipped&&current){await managed.equip(current,false);await managed.refresh();}
   onLegacyRide?.(item.good,state?.ownerAccess);
  });
 }
 function managedCard(item){
  const label=managedName(item);
  const image=cosmeticMedia(item.fields.image),video=cosmeticMedia(item.fields.video);
  return <article key={item.id} className={'clipi-shop-card '+(tab==='rides'?'entrances':tab)}>
   <button type="button" className="clipi-shop-art" aria-label={label} aria-haspopup="dialog" onClick={()=>{
    setNotice('');setCustomPlaying(false);setCustom(item.id);
   }}>
    {image?<img src={image} alt="" loading="lazy"/>:video&&<video src={video+'#t=0.1'} muted playsInline preload="metadata" aria-hidden="true"/>}
    {item.section==='entrances'&&<span aria-hidden="true" className="clipi-shop-play">▶</span>}
   </button>
   <strong>{label}</strong>
   {!ownedOnly&&!item.canUse&&<bdi className="clipi-shop-price">{managedPrice(item)}</bdi>}
   <button type="button" className="clipi-shop-action" disabled={busy} onClick={()=>{
    if(item.canUse)applyCustom(item);
    else {setNotice('');setCustomPlaying(false);setCustom(item.id);}
   }}>{ui(item.canUse?(item.equipped?'إلغاء الاستخدام':'استخدام'):item.pendingPayment?'التحقق من الدفعة السابقة':'شراء')}</button>
  </article>;
 }
 function managedPrice(item){
  return item.fields.piMicros?amount(item.fields.piMicros):item.fields.diamonds+' 💎';
 }
 function customBuy(item){
  void run(async()=>{
   const result=await managed.buy(item,managedName(item),setNotice);
   await managed.refresh();
   return typeof result==='string'?result:'تم الشراء';
  });
 }
 function card(item,inBundle=false){
  const {sku,label,art}=item;
  const accessible=entitled(sku);
  return <article key={sku} className={'clipi-shop-card '+(item.category==='rides'?'entrances':item.category)}>
   <button className="clipi-shop-art" type="button" aria-label={ui(label)} aria-haspopup="dialog" onClick={()=>choose(sku,label,art,Boolean(rideFor(sku)))}>
    {visual(sku,art)}
    {!inBundle&&['entrances','rides'].includes(item.category)&&<span aria-hidden="true" className="clipi-shop-play">▶</span>}
   </button>
   <strong>{item.category!=='ribbons'||inBundle?ui(label):null}</strong>
   {!inBundle&&<>
    {!ownedOnly&&!accessible&&<bdi className="clipi-shop-price">{amount(priceFor(item))}</bdi>}
    {accessible?<button type="button" className="clipi-shop-action" disabled={busy} onClick={()=>useStandard(sku)}>
     {ui('استخدام')}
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
 const tabs=ownedOnly?shopTabs.filter(([key])=>['frames','rides','entrances','ribbons'].includes(key)):shopTabs;
 const customCards=managed.items?.filter(item=>(!ownedOnly||item.canUse)&&
  (item.section==='frames'?'frames':ownerEntranceGroup(item.fields))===tab)??[];
 const customItem=managed.items?.find(item=>item.id===custom);
 const galaxyPreview=customItem?.id===galaxySweeperId;
 const rides=tab==='rides'?legacyRides.filter(item=>!ownedOnly||item.owned||state?.ownerAccess):[];
 const selectedSlot=selected&&premiumItems[selected.sku]?.slot;
 const equipped=selected&&Object.values(state?.appearance||{}).includes(selected.sku)&&
  !(selectedSlot==='frame'?activeCustom('frames'):selectedSlot==='entrance'&&
    (activeCustom('entrances')||legacyRides.some(item=>item.equipped)));
 return <section className="clipi-shop" dir="rtl">
  <nav className="clipi-shop-tabs" aria-label={ui(ownedOnly?'الحقيبة':'متجر كليبي')}>
   {tabs.map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setNotice('')}}>{ui(label)}</button>)}
  </nav>
  <h2>{ui(shopTabs.find(([key])=>key===tab)[1])}</h2>
  {!ownedOnly&&state?.enabled===false&&tab!=='other'&&<p role="status">{ui('الدفع غير متاح حالياً.')}</p>}
  {ownedOnly&&state&&managed.items&&!cards.length&&!customCards.length&&!rides.length&&<p role="status">{ui('ما عندك مقتنيات في هذا القسم بعد.')}</p>}
  {!selected&&!customItem&&notice&&<p role="status">{ui(notice)}</p>}
  {tab==='other'?other:<>
   <div className={'clipi-shop-grid '+(tab==='ribbons'?'ribbons':'')}>
    {tab==='bundle'?shopBundle.items.map(([sku,label,art])=>card({...shopItems[sku],label,art},true)):cards.map(i=>card(i))}
    {rides.map(item=><article className="clipi-shop-card entrances" key={item.good[1]}>
     <div className="clipi-shop-art"><img src={entranceAsset(entranceScenes[item.ride].image)} alt="" loading="lazy"/></div>
     <strong>{ui(item.good[1])}</strong>
     {!item.owned&&!state?.ownerAccess&&<bdi>{item.good[2]} 💎</bdi>}
     <button type="button" className="clipi-shop-action" disabled={busy} onClick={()=>useLegacy(item)}>
      {ui(item.equipped?'إلغاء الاستخدام':item.owned||state?.ownerAccess?'استخدام':'شراء')}
     </button>
    </article>)}
    {customCards.map(managedCard)}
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
   {!ownedOnly&&!entitled(selected.sku)&&<button type="button" disabled={busy||!state?.enabled} onClick={()=>buy(selected.sku,selected.label,priceFor(selected))}>
    {paymentLabel(selected.sku)} · <bdi>{amount(priceFor(selected))}</bdi>
   </button>}
   {entitled(selected.sku)&&<button type="button" disabled={busy} onClick={()=>useStandard(selected.sku,Boolean(equipped))}>
    {ui(equipped?'إزالة من مظهري':'استخدام')}
   </button>}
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
  {customItem&&<dialog ref={dialog} className="clipi-shop-dialog" onCancel={event=>{
   event.preventDefault();if(!busy)setCustom(null);
  }}>
   <h3>{managedName(customItem)}</h3>
   <div className="clipi-shop-preview">
    {customItem.section==='frames'?<ManagedFrame frame={customItem.fields}><span className="clipi-shop-frame">
     {avatar?.startsWith('data:image/')?<img src={avatar} alt=""/>:avatar||'👤'}
    </span></ManagedFrame>:galaxyPreview?(customPlaying&&<GalaxySweeperEntrance media={customItem.fields}
     onDone={()=>setCustomPlaying(false)}/>):customPlaying?<PreviewClip video={cosmeticMedia(customItem.fields.video)} audio={cosmeticMedia(customItem.fields.audio)}
     seconds={20} onDone={()=>setCustomPlaying(false)}/>:customItem.fields.image?
     <img src={cosmeticMedia(customItem.fields.image)} alt=""/>:
     <video src={cosmeticMedia(customItem.fields.video)+'#t=0.1'} muted playsInline preload="metadata" aria-hidden="true"/>}
   </div>
   {customItem.section==='entrances'&&!customPlaying&&<button type="button" onClick={()=>setCustomPlaying(true)}>{ui('تشغيل المؤثر')}</button>}
   {customItem.canUse?<button type="button" disabled={busy} onClick={()=>applyCustom(customItem)}>
    {ui(customItem.equipped?'إلغاء الاستخدام':'استخدام')}
   </button>:<button type="button" disabled={busy} onClick={()=>customBuy(customItem)}>
    {ui(customItem.pendingPayment?'التحقق من الدفعة السابقة':'تأكيد الشراء')} · <bdi>{managedPrice(customItem)}</bdi>
   </button>}
   {notice&&<p role="status">{ui(notice)}</p>}
   <button type="button" disabled={busy} onClick={()=>setCustom(null)}>{ui('إغلاق')}</button>
  </dialog>}
 </section>;
}

import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ui,uiError,interfaceLocale} from './interface-language.mjs';
import {guardianAircraft,commerceAircraft,aircraftById,isEliteAircraft,defaultAircraft,activeAircraft} from './sky-guardian-catalog.mjs';
import {arcadeAircraftStyle} from './sky-guardian-rules.mjs';
import {GUARDIAN_SPRITES} from './sky-guardian-sprites.mjs';

const emptyState={owned:[defaultAircraft],selected:defaultAircraft,enabled:false,eliteEnabled:false,pending:[],prices:{},expiries:{},guardianStage:1,serverNow:0,receivedAt:0};
const monotonicNow=()=>typeof performance!=='undefined'?performance.now():Date.now();
const estimatedNow=state=>Number.isSafeInteger(state.serverNow)&&state.serverNow>0?state.serverNow+Math.max(0,(monotonicNow()-state.receivedAt)/1000):Infinity;
const currentInventory=state=>{
  const now=estimatedNow(state);
  const owned=state.owned.filter(id=>!isEliteAircraft(id)||Number.isSafeInteger(state.expiries[id])&&state.expiries[id]>now);
  return {...state,owned,selected:activeAircraft(state.selected,owned),now};
};
function normalize(data){
  if(!data||!Array.isArray(data.owned))return emptyState;
  const owned=commerceAircraft.filter(item=>item.id===defaultAircraft||data.owned.includes(item.id)).map(item=>item.id);
  return {...data,owned,selected:activeAircraft(data.selected,owned),enabled:data.enabled===true,eliteEnabled:data.eliteEnabled===true,
    prices:data.prices&&typeof data.prices==='object'?data.prices:{},expiries:data.expiries&&typeof data.expiries==='object'?data.expiries:{},guardianStage:Number.isSafeInteger(data.guardianStage)&&data.guardianStage>=1?data.guardianStage:1,serverNow:Number.isSafeInteger(data.serverNow)?data.serverNow:0,receivedAt:monotonicNow(),
    pending:Array.isArray(data.pending)?data.pending:[]};
}
export function useGuardianHangar(uid,request){
  const [state,setState]=useState(emptyState),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [loadedUid,setLoadedUid]=useState(null);
  const sequence=useRef(0),lock=useRef(false),alive=useRef(false);
  const ask=useCallback(async body=>{
    if(typeof uid!=='string'||!uid.startsWith('pi:')||!request)throw Error(ui('سجّل الدخول بحساب Pi'));
    return request('/account-number',body);
  },[uid,request]);
  useEffect(()=>{
    alive.current=true;setLoading(true);setBusy(false);setState(emptyState);setLoadedUid(null);setNotice('');
    const call=++sequence.current;
    ask({op:'premiumGuardianState'}).then(data=>{if(alive.current&&call===sequence.current){setState(normalize(data));setLoadedUid(uid);}})
      .catch(e=>{if(alive.current&&call===sequence.current)setNotice(uiError(e))})
      .finally(()=>{if(alive.current&&call===sequence.current)setLoading(false)});
    return()=>{alive.current=false;sequence.current++;lock.current=false;};
  },[ask,uid]);
  const verified=loadedUid===uid&&typeof uid==='string';
  const [,setClock]=useState(0);
  useEffect(()=>{
    if(!verified||!Object.keys(state.expiries).length)return;
    const interval=setInterval(()=>setClock(v=>v+1),1000);
    return ()=>clearInterval(interval);
  },[verified,state.expiries]);
  const active=currentInventory(verified?state:emptyState);
  const refresh=useCallback(async()=>{
    if(lock.current)return;
    const call=sequence.current;
    try{
      const data=normalize(await ask({op:'premiumGuardianState'}));
      if(alive.current&&call===sequence.current&&!lock.current){setState(data);setLoadedUid(uid);}
    }catch(error){if(alive.current&&call===sequence.current&&!lock.current)setNotice(uiError(error));}
  },[ask,uid]);
  async function checkForStart(expected){
    if(!isEliteAircraft(expected))return {id:expected,deadline:null};
    if(!verified)return null;
    const call=sequence.current;
    try{
      // The server re-checks expiry and selected entitlement before each
      // new Elite game and stage; a stale client cannot authorize its use.
      const next=normalize(await ask({op:'premiumGuardianState'}));
      if(!alive.current||call!==sequence.current)return null;
      const current=currentInventory(next);
      setState(next);setLoadedUid(uid);
      if(current.selected!==expected||!current.owned.includes(expected)){
        setNotice(ui('يتطلب امتلاك المقتنى'));return null;
      }
      return {id:expected,deadline:monotonicNow()+(current.expiries[expected]-current.now)*1000};
    }catch(error){if(alive.current&&call===sequence.current)setNotice(uiError(error));return null;}
  }
  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice('');
    const call=sequence.current;
    try{
      const message=await action();
      if(alive.current&&call===sequence.current){
        const data=await ask({op:'premiumGuardianState'});
        if(alive.current&&call===sequence.current){setState(normalize(data));setLoadedUid(uid);setNotice(message||'');}
      }
    }catch(e){if(alive.current&&call===sequence.current)setNotice(uiError(e))}
    finally{if(alive.current&&call===sequence.current){lock.current=false;setBusy(false)}}
  }
  function equip(id){
    if(!verified||!active.owned.includes(id))return;
    void run(async()=>{await ask({op:'premiumGuardianEquip',sku:id});return ui('مفعّلة');});
  }
  function buy(id){
    const item=aircraftById(id),pendingId=active.pending.find(p=>p.sku===id)?.payment;
    const price=active.prices?.[id];
    const elite=isEliteAircraft(id),enabled=elite?active.eliteEnabled:active.enabled;
    if(elite&&!pendingId&&item?.level>active.guardianStage)return;
    if(!verified||!item||item.price<=0||active.owned.includes(id)||(!enabled&&!pendingId)||price!==item.price)return;
    // The server must both enable this catalog and quote the exact price first.
    // Verified payment reconciliation remains available for an existing receipt.
    const call=sequence.current;
    void run(async()=>{
      const {purchasePremium}=await import('./premium-payment');
      return purchasePremium({uid,sku:id,price,pendingId,memo:elite?'Clipi · Sky Guardian · 7-day aircraft access · '+item.labelEn:'Clipi · Sky Guardian aircraft · '+ui(item.label),
        notify:message=>{if(alive.current&&call===sequence.current)setNotice(ui(message))}});
    });
  }
  return {...active,loading,busy,notice,verified,equip,buy,checkForStart,refresh};
}

export default function GuardianHangar({hangar,onBack}){
  const amount=price=>new Intl.NumberFormat(interfaceLocale(),{maximumFractionDigits:6}).format(price/1e6)+' Pi';
  return <section className="clipi-sky-dialog clipi-hangar">
    <p className="clipi-sky-kicker">CLIPI SKY GUARDIAN</p>
    <h1>{ui('حظيرة الطائرات')}</h1>
    <div className="clipi-hangar-grid">
      {guardianAircraft.map(item=>{
        const owned=hangar.owned.includes(item.id),selected=hangar.selected===item.id;
        const pending=hangar.pending.find(p=>p.sku===item.id);
        const price=hangar.prices[item.id]??item.price,style=arcadeAircraftStyle(item.id);
        return <article key={item.id} className={'clipi-hangar-card'+(selected?' selected':'')} style={{'--craft':item.color}}>
          <div className="clipi-hangar-art"><img src={GUARDIAN_SPRITES[item.art]} alt={ui(item.label)}/><i/></div>
          <strong>{ui(item.label)}</strong>
          <small className="clipi-hangar-ability">{ui(style.label)} · <bdi>×{new Intl.NumberFormat(interfaceLocale(),{maximumFractionDigits:2}).format(style.damage)}</bdi></small>
          <bdi>{item.price===0?ui('مجاني'):amount(price)}</bdi>
          {selected?<span className="clipi-hangar-selected">{ui('مفعّلة')}</span>:owned?
            <button type="button" disabled={hangar.busy||!hangar.verified} onClick={()=>hangar.equip(item.id)}>{ui('استخدام')}</button>:
            <button type="button" disabled={hangar.busy||hangar.loading||(!hangar.enabled&&!pending)} onClick={()=>hangar.buy(item.id)}>
              {ui(pending?'التحقق من الدفعة السابقة':hangar.enabled?'الدفع بمحفظة Pi':'قريبًا')}
            </button>}
        </article>;
      })}
    </div>
    {!hangar.enabled&&<p className="clipi-hangar-notice">{ui('الأسعار مقترحة والشراء لم يُفعّل بعد.')}</p>}
    {hangar.notice&&<p className="clipi-hangar-status" role="status">{hangar.notice}</p>}
    <button type="button" className="clipi-sky-primary" disabled={hangar.busy} onClick={onBack}>{ui('العودة')}</button>
  </section>;
}

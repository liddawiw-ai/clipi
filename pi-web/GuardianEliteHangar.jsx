import React,{useState} from 'react';
import {interfaceLocale} from './interface-language.mjs';
import {hubPlanes,planeSvg,attackRating,byPlaneId} from './guardian-elite-catalog.mjs';
import {supportsStarPulses} from './guardian-star-pulses.mjs';

export const eliteText=(ar,en)=>interfaceLocale().startsWith('ar')?ar:en;
export const eliteName=id=>{const p=byPlaneId(id);return p?eliteText(p.ar,p.en):'';};
export const planeImage=p=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(planeSvg(p));
function timeLeft(expires,now){
  const seconds=Math.max(0,Math.ceil(expires-now));
  const d=Math.floor(seconds/86400),h=Math.floor(seconds%86400/3600),m=Math.floor(seconds%3600/60);
  return eliteText((d?d+' يوم ':'')+(h?h+' ساعة ':'')+m+' دقيقة',(d?d+'d ':'')+(h?h+'h ':'')+m+'m');
}

// Verified server inventory is the only source of ownership; purchases use official Pi Wallet.
export default function GuardianEliteHangar({hangar,onBack}){
  const [tier,setTier]=useState(()=>byPlaneId(hangar.selected)?.level||1);
  const visible=hubPlanes.filter(c=>c.level===tier);
  const stat=(label,value)=><div className="hub-plane-stat" key={label}><span>{label}</span><meter min={0} max={100} value={value} aria-label={label}/><b>{value}</b></div>;
  return <section className="clipi-sky-dialog hub-plane-hangar" dir={eliteText('rtl','ltr')} data-plane-total={hubPlanes.length}>
    <p className="clipi-sky-kicker">SKY GUARDIAN · ELITE FLEET</p>
    <h1>{eliteText('حظيرة النخبة','Elite Hangar')}</h1>
    <p>{eliteText('١٢٠ طائرة · ١٠ مستويات · صعوبة قصوى','120 aircraft · 10 tiers · extreme difficulty')}</p>
    <p className="hub-plane-disclaimer" data-guardian-stage={hangar.guardianStage}>{eliteText('مستواك الحالي: ','Your current level: ')}{hangar.guardianStage}</p>
    <p className="hub-plane-disclaimer">{hangar.eliteEnabled?eliteText('اشتراك استخدام لمدة 7 أيام بعد تأكيد الدفع بمحفظة Pi الرسمية. لا تجديد تلقائي.','7 days of access after verified payment in the official Pi Wallet. No auto-renewal.'):eliteText('الشراء متوقف لحين التحقق من محفظة الاستقبال. لا يتم خصم أي Pi.','Purchases are paused until the receiving wallet is verified. No Pi will be deducted.')}</p>
    <label>{eliteText('مستوى الطائرة','Aircraft tier')}<select aria-label={eliteText('مستوى الطائرة','Aircraft tier')} value={tier} onChange={e=>setTier(Number(e.target.value))}>
      {Array.from({length:10},(_,i)=><option value={i+1} key={i}>{eliteText('المستوى ','Tier ')}{i+1}</option>)}
    </select></label>
    <div className="hub-plane-grid">{visible.map(c=>{
      const owned=hangar.owned.includes(c.id),selected=hangar.selected===c.id;
      const pending=hangar.pending.find(p=>p.sku===c.id);
      const locked=c.level>hangar.guardianStage&&!pending;
      const priceMatches=hangar.prices?.[c.id]===c.price;
      return <article className="hub-plane-card" data-plane-id={c.id} key={c.id} style={{'--hull-color':c.hull.accent}}>
      <div className="hub-plane-art"><img src={planeImage(c)} alt={eliteText(c.ar,c.en)} loading="lazy"/></div>
      <strong>{eliteText(c.ar,c.en)}</strong><small>{eliteText(c.roleAr,c.role)} · {eliteText('المستوى المطلوب ' ,'Required level ')}{c.level}</small><bdi className="hub-plane-price">{c.pricePi} Pi</bdi>
      {supportsStarPulses(c.id)&&<small className="hub-plane-star-badge">✦ {eliteText('صواريخ النجوم · اجمعها أثناء اللعب','Star Pulses · collect during play')}</small>}
      {stat(eliteText('قوة اللعب','Arcade power'),attackRating(c))}
      {stat(eliteText('الرشاقة','Agility'),c.agility)}
      {stat(eliteText('الدرع','Shield'),c.shield)}
      {stat(eliteText('الاستعادة','Recovery'),c.recovery)}
      {stat(eliteText('الطاقة','Endurance'),c.endurance)}
      {owned&&<p className="hub-plane-subscription" data-elite-expiry={c.id}>{eliteText('مملوكة · متبقي ','Owned · remaining ')}{timeLeft(hangar.expiries[c.id],hangar.now)}</p>}
      {selected?<span className="clipi-hangar-selected">{eliteText('مفعّلة','Equipped')}</span>:owned?
        <button type="button" className="clipi-sky-secondary" disabled={!hangar.verified||hangar.busy} onClick={()=>hangar.equip(c.id)}>{eliteText('استخدام','Equip')}</button>:
        <button type="button" className="clipi-sky-secondary" data-elite-purchase={c.id} disabled={!hangar.verified||hangar.busy||hangar.loading||!priceMatches||locked||(!hangar.eliteEnabled&&!pending)} onClick={()=>hangar.buy(c.id)}>
          {pending?eliteText('التحقق من الدفعة السابقة','Recover payment'):locked?eliteText('يفتح عند المستوى '+c.level,'Unlock at level '+c.level):hangar.eliteEnabled&&priceMatches?eliteText('شراء أسبوع بـ '+c.pricePi+' Pi','7 days · '+c.pricePi+' Pi'):eliteText('الشراء غير متاح حاليًا','Purchase unavailable')}
        </button>}
    </article>})}</div>
    {hangar.notice&&<p className="clipi-hangar-status" role="status">{hangar.notice}</p>}
    <button type="button" className="clipi-sky-primary" disabled={hangar.busy} onClick={onBack}>{eliteText('العودة','Back')}</button>
  </section>
}

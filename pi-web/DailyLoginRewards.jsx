import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {interfaceLocale,isRTL,ui,uiError} from './interface-language.mjs';
import './daily-login-rewards.css';

const days=['اليوم الأول','اليوم الثاني','اليوم الثالث','اليوم الرابع','اليوم الخامس','اليوم السادس','اليوم السابع'];

export default function DailyLoginRewards({request}){
  const [reward,setReward]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [dismissedDate,setDismissedDate]=useState(null);
  const active=useRef(false),claiming=useRef(false),revision=useRef(0),dialog=useRef(null);
  useEffect(()=>{
    active.current=true;
    async function refresh(){
      if(document.hidden||claiming.current)return;
      const ticket=++revision.current;
      try{
        const snapshot=await request('dailyLoginReward');
        if(active.current&&ticket===revision.current)setReward(snapshot);
      }catch{/* A failed offer check must not block the video feed. */}
    }
    void refresh();
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('online',refresh);
    return ()=>{
      active.current=false;revision.current++;
      document.removeEventListener('visibilitychange',refresh);
      window.removeEventListener('online',refresh);
    };
  },[request]);

  const visible=reward?.claimed===false&&Array.isArray(reward.amounts)&&reward.date!==dismissedDate;
  useEffect(()=>{
    if(!visible)return;
    const element=dialog.current;
    if(!element)return;
    if(typeof element.showModal==='function')element.showModal();
    else element.setAttribute('open','');
    return ()=>{if(typeof element.close==='function')element.close();else element.removeAttribute('open')};
  },[visible]);

  async function claim(){
    if(claiming.current||!reward)return;
    claiming.current=true;revision.current++;setBusy(true);setError('');
    try{
      const snapshot=await request('claimDailyLoginReward',{date:reward.date});
      if(active.current)setReward(snapshot);
    }catch(failure){
      if(active.current&&failure.status===409){
        try{
          const snapshot=await request('dailyLoginReward');
          if(active.current)setReward(snapshot);
        }catch{/* Leave the current offer available for retry. */}
      }
      if(active.current)setError(uiError(failure,'تعذّر استلام المكافأة. حاول مجددًا.'));
    }finally{
      claiming.current=false;
      if(active.current)setBusy(false);
    }
  }
  if(!visible)return null;
  const number=new Intl.NumberFormat(interfaceLocale());
  return createPortal(<dialog ref={dialog} className="clipi-login-reward" dir={isRTL()?'rtl':'ltr'}
    aria-labelledby="clipi-login-reward-title" aria-describedby="clipi-login-reward-rules"
    onCancel={event=>{event.preventDefault();if(!busy)setDismissedDate(reward.date)}}>
    <header>
      <span className="clipi-reward-emblem" aria-hidden="true">◈</span>
      <h2 id="clipi-login-reward-title">{ui('المكافآت اليومية')}</h2>
      <p>{ui('استلم الألماس التفاعلي كل يوم لتزيد مكافأتك')}</p>
    </header>
    <div className="clipi-reward-days">
      {reward.amounts.map((amount,index)=>{
        const current=index===reward.day;
        const day=ui(days[index]);
        return <div key={day} className={current?'clipi-reward-day is-current':'clipi-reward-day'} aria-current={current?'step':undefined}>
          <span>{day}</span>
          <strong><span className="clipi-reward-gem" aria-hidden="true">◈</span> {number.format(amount)}</strong>
          <button type="button" disabled={!current||busy} onClick={claim} aria-label={ui('استلام')+' · '+day}>
            {ui(current&&busy?'جارٍ الاستلام…':'استلام')}
          </button>
        </div>;
      })}
    </div>
    <footer id="clipi-login-reward-rules">
      <p>{ui('هذا الألماس للهدايا التفاعلية فقط، ولا يُحتسب ضمن مكافآت باي.')}</p>
      <p>{ui('إذا لم تستلم مكافأة اليوم التالي، تعود إلى اليوم الأول.')}</p>
    </footer>
    {error&&<div className="clipi-reward-error"><p role="status">{error}</p>
      <button type="button" disabled={busy} onClick={()=>setDismissedDate(reward.date)}>{ui('العودة إلى الفيديوهات')}</button></div>}
  </dialog>,document.body);
}

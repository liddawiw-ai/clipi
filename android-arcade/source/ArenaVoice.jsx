import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {arenaVoiceMode,executeArenaVoiceAction} from './arena-voice-controls.mjs';
import './arena-voice.css';

const labels={
  on:'كتم الميكروفون',off:'تشغيل الميكروفون',locked:'المضيف كتم الميكروفون',connecting:'جاري الاتصال',
  waiting:'إلغاء الطلب',request:'طلب مايك',return:'العودة إلى البث'
};
function MicGlyph({on}){
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0014 0v-2M12 19v3M8 22h8"/>{!on&&<path d="M3 3l18 18" strokeWidth="2.4"/>}</svg>;
}
export default function ArenaVoice({voice,participant=false}){
  const mode=arenaVoiceMode(voice,participant),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false);
  const lock=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{setOpen(false);setError(false);},[mode]);
  if(mode==='hidden')return null;
  async function action(kind){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError(false);
    try{const ok=await executeArenaVoiceAction(voice,participant,kind);if(ok&&alive.current)setOpen(false);}
    catch{if(alive.current)setError(true);}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  const disabled=busy||!!voice?.mediaControls?.busy||mode==='locked'||mode==='connecting';
  const buttonAction={off:'enable',request:'request',waiting:'cancel',return:'return'}[mode];
  return <div className="ca-voice" data-testid="arena-voice" data-state={mode}>
    <button type="button" className={'ca-button ca-trophy ca-voice-toggle'+(mode==='on'?' ca-voice-active':'')} data-clipi-control="true"
      data-testid="arena-voice-toggle" aria-label={ui(labels[mode])} title={ui(labels[mode])} aria-pressed={mode==='on'} aria-expanded={open} disabled={disabled}
      onClick={()=>mode==='on'?void action('mute'):setOpen(v=>!v)}><MicGlyph on={mode==='on'}/></button>
    {open&&buttonAction&&<div className="ca-voice-popover" role="group" aria-label={ui('ميكروفون الغرفة')}>
      <strong>{ui('ميكروفون الغرفة')}</strong>
      <p>{ui('صوتك مسموع لجميع الموجودين في البث، وليس للاعبين فقط.')}</p>
      {mode==='request'&&<p>{ui('بعد الموافقة على طلب المايك، يمكنك تشغيل الميكروفون بنفسك.')}</p>}
      {error&&<p role="alert">{ui('تعذر تشغيل الميكروفون. حاول مرة أخرى.')}</p>}
      <div className="ca-voice-actions"><button type="button" data-clipi-control="true" data-testid="arena-voice-confirm" className="ca-button ca-primary" disabled={disabled}
        onClick={()=>void action(buttonAction)}>{ui(labels[mode])}</button>
      <button type="button" className="ca-button" data-clipi-control="true" onClick={()=>setOpen(false)}>{ui('إغلاق')}</button></div>
    </div>}
  </div>;
}

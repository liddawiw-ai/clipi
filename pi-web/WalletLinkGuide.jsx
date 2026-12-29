import React,{useId,useState,useSyncExternalStore} from 'react';
import {interfaceLocale,interfaceRevision,subscribeInterface} from './interface-language.mjs';
import {walletGuide} from './wallet-link-guide.mjs';

function steps(text,locale){
 try{return Array.from(new Intl.Segmenter(locale,{granularity:'sentence'}).segment(text),s=>s.segment.trim()).filter(Boolean)}
 catch{return text.split(/(?<=[.!?。؟।])\s+|(?<=。)/u).map(s=>s.trim()).filter(Boolean)}
}

function GuideText({guide}){
 return <article className="clipi-wallet-guide-text" lang={guide.code} dir={guide.direction}>
   <h3>{guide.title}</h3>
   <h4>{guide.linkHeading}</h4><ol>{steps(guide.linkBody,guide.code).map((step,i)=><li key={i}>{step}</li>)}</ol>
   <h4>{guide.payHeading}</h4><ol>{steps(guide.payBody,guide.code).map((step,i)=><li key={i}>{step}</li>)}</ol>
   <p className="clipi-wallet-guide-warning">{guide.warning}</p>
   <p className="clipi-wallet-guide-note">{guide.note}</p>
 </article>;
}

export function WalletLinkGuide({children}){
 useSyncExternalStore(subscribeInterface,interfaceRevision,interfaceRevision);
 const [open,setOpen]=useState(false);
 const id=useId(),local=walletGuide(interfaceLocale()),english=walletGuide('en');
 return <>
  <div className="clipi-wallet-link-actions">
   {children}
   <button className="clipi-wallet-guide-trigger" type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><span aria-hidden="true">ⓘ</span> {local.title} <span aria-hidden="true">{open?'▴':'▾'}</span></button>
  </div>
  <section id={id} className="clipi-wallet-guide-panel" aria-label={local.title} hidden={!open}>
   {open&&<><GuideText guide={english}/>{local.code!=='en'&&<GuideText guide={local}/>}</>}
  </section>
 </>;
}

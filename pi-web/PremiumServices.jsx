import React,{useState} from 'react';
import {serviceCatalog,displayPi} from './premium-catalog.mjs';
const paths={crown:'M3 7l5 5 4-8 4 8 5-5-2 12H5L3 7z',room:'M3 21V9l9-6 9 6v12H3zm6 0v-7h6v7',gem:'M3 9l4-5h10l4 5-9 12L3 9zm0 0h18M7 4l5 17 5-17',game:'M6 7h12c3 0 4 4 4 8s-2 5-4 2l-3-3H9l-3 3c-2 3-4 2-4-2s1-8 4-8zm2 2v5m-2-2h4m6-1h.1m2 2h.1',boost:'M3 20l7-7 4 4 7-12m-6 0h6v6',ticket:'M3 6h18v4a2 2 0 000 4v4H3v-4a2 2 0 000-4V6zm12 2v2m0 2v2m0 2v1',heart:'M12 21C7 17 2 13 2 8a5 5 0 0110-1 5 5 0 0110 1c0 5-5 9-10 13z',talent:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6z'};
export default function PremiumServices({locale='en',initialId='',onExisting}){
 const ar=locale==='ar',t=(a,e)=>ar?a:e;
 const [selected,setSelected]=useState(initialId);
 const product=serviceCatalog.find(x=>x.id===selected);
 return <section dir={ar?'rtl':'ltr'} lang={ar?'ar':'en'} style={{padding:12,color:'#f6e9c9',background:'#101b2b',borderRadius:22,fontFamily:'inherit'}}>
 <div style={{padding:'20px 14px',background:'linear-gradient(135deg,#233450,#101b2b)',border:'1px solid #8f7546',borderRadius:16}}>
 <div style={{fontSize:12,letterSpacing:2,color:'#e9c779'}}>CLIPI PRIVILEGES</div>
 <h2 style={{margin:'8px 0',fontSize:23}}>{t('خدمات كليبي','Discover premium services')}</h2>
 <p style={{margin:0,fontSize:13,lineHeight:1.6}}>{t('معاينة الخدمات المقترحة. لا توجد عمليات دفع جديدة مفعلة.','Preview planned services. New checkout is not enabled.')}</p>
 </div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:9,marginTop:12}}>
 {serviceCatalog.map(p=><button key={p.id} type="button" aria-pressed={selected===p.id} onClick={()=>setSelected(p.id)} style={{textAlign:'start',font:'inherit',color:'#f6e9c9',border:'1px solid '+(selected===p.id?'#f5d17b':'#41516a'),background:'#1b2940',borderRadius:14,padding:12,minHeight:112,cursor:'pointer'}}>
 <svg aria-hidden="true" viewBox="0 0 24 24" width="29" height="29" fill="none" stroke="#eac875" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[p.icon]}/></svg>
 <div style={{fontWeight:700,fontSize:14,margin:'6px 0'}}>{ar?p.ar:p.en}</div>
 <small style={{color:'#eac875'}}>{p.price===null?t('يحدد لاحقًا','Price pending'):displayPi(p.price)+' Pi'}</small>
 </button>)}
 </div>
 {product&&<div role="region" aria-label={ar?product.ar:product.en} style={{marginTop:12,padding:15,border:'1px solid #8f7546',borderRadius:14,background:'#202e43'}}>
 <h3 style={{margin:'0 0 8px'}}>{ar?product.ar:product.en}</h3>
 <p style={{fontSize:14,lineHeight:1.6}}>{ar?product.arDetail:product.enDetail}</p>
 <p style={{fontSize:12,color:'#eac875'}}>{t('معاينة فقط — السعر المقترح غير نهائي','Preview only — proposed price is not final')}</p>
 <button type="button" disabled style={{font:'inherit',padding:10,borderRadius:10,border:0,color:'#d5c7ac',background:'#414754',width:'100%'}}>{t('الشراء غير متاح حاليًا','Checkout not available yet')}</button>
 {['collection','equipment','tickets'].includes(product.id)&&<button type="button" onClick={()=>onExisting(product.id)} style={{marginTop:8,padding:10,width:'100%',borderRadius:10,border:'1px solid #b79a60',background:'transparent',color:'#f5d17b',font:'inherit'}}>{t('فتح القسم الحالي','Open existing section')}</button>}
 </div>}
 </section>;
}

import React,{useState} from 'react';
import {Modal} from 'react-native';
import {interfaceLocale,ui} from './interface-language.mjs';

// Curated links to the owner's other two Pi apps. Clipi is deliberately omitted.
// The icons are bundled, so rendering the launcher sends no requests to another app.
const myAppsLabels=Object.freeze({"ar":"تطبيقاتي","en":"My apps","zh-Hans":"我的应用","zh-Hant":"我的應用","es":"Mis aplicaciones","fr":"Mes applications","de":"Meine Apps","pt":"Meus aplicativos","it":"Le mie app","tr":"Uygulamalarım","ru":"Мои приложения","uk":"Мої застосунки","pl":"Moje aplikacje","nl":"Mijn apps","fa":"برنامه‌های من","ur":"میری ایپس","he":"האפליקציות שלי","hi":"मेरे ऐप्स","bn":"আমার অ্যাপ","ta":"எனது செயலிகள்","id":"Aplikasi saya","ms":"Aplikasi saya","fil":"Mga app ko","vi":"Ứng dụng của tôi","th":"แอปของฉัน","ja":"マイアプリ","ko":"내 앱","sw":"Programu zangu","el":"Οι εφαρμογές μου","ro":"Aplicațiile mele"});
const myApps=Object.freeze([
  {
    "name": "بوابة المطورين / Developer Portal",
    "url": "https://app1330.pinet.com/",
    "icon": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2246%22%20height%3D%2246%22%20viewBox%3D%220%200%2046%2046%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23805ae5%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%235335ac%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%2246%22%20height%3D%2246%22%20rx%3D%2215%22%20fill%3D%22url(%23g)%22%2F%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222%22%3E%3Crect%20x%3D%2219.5%22%20y%3D%2215%22%20width%3D%2215%22%20height%3D%228%22%20rx%3D%224%22%20transform%3D%22rotate(-39%2027%2019)%22%2F%3E%3Crect%20x%3D%2211.5%22%20y%3D%2221%22%20width%3D%2215%22%20height%3D%228%22%20rx%3D%224%22%20transform%3D%22rotate(-39%2019%2025)%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E"
  },
  {
    "name": "DramaZivo",
    "url": "https://dramazivo6856.pinet.com/",
    "icon": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22a%22%20x1%3D%220%22%20x2%3D%221%22%20y1%3D%220%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23ff8667%22%2F%3E%3Cstop%20offset%3D%22.36%22%20stop-color%3D%22%23f13c69%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%238a2aea%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20rx%3D%2229%22%20fill%3D%22%2316111c%22%2F%3E%3Cpath%20d%3D%22M34%2020h51c20%200%2028%2024%2012%2036L63%2081h29v22H42c-18%200-25-21-11-32l37-30H34z%22%20fill%3D%22url(%23a)%22%2F%3E%3Cpath%20d%3D%22m53%2043%2027%2019-27%2019z%22%20fill%3D%22%23fff%22%20opacity%3D%22.94%22%2F%3E%3C%2Fsvg%3E"
  }
]);

export default function MyApps({variant='feed'}){
  const [open,setOpen]=useState(false);
  const label=myAppsLabels[interfaceLocale()]||myAppsLabels.en;
  const close=()=>setOpen(false);
  return <>
    <style>{`
      .clipi-my-apps-control{display:flex;justify-content:center;align-items:center;pointer-events:none}
      .clipi-my-apps-control.on-feed{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 150px);left:0;right:0;z-index:4}
      .clipi-my-apps-control.on-landing{margin:8px auto 0;max-width:100%}
      .clipi-my-apps-control button{pointer-events:auto;min-height:44px;padding:4px 12px;border:1px solid #ffffff75;border-radius:999px;background:transparent;font:700 14px system-ui,sans-serif;color:#fff;text-shadow:0 1px 4px #000,0 1px 8px #000;cursor:pointer;touch-action:manipulation;text-align:center;max-width:95%}
      .clipi-my-apps-control.on-landing button{color:#17675a;border-color:#b3dbd2;text-shadow:none}
      .clipi-my-apps-overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:rgba(15,25,29,.56);font:inherit}
      .clipi-my-apps-dialog{position:relative;width:min(300px,100%);box-sizing:border-box;padding:22px;background:#fffefa;border:1px solid #a6c5b3;border-radius:20px;box-shadow:0 18px 55px #0004;display:flex;flex-direction:column;align-items:center;gap:14px;color:#173e38}
      .clipi-my-apps-heading{font:750 17px system-ui,sans-serif;margin:0;text-align:center;max-width:80%}
      .clipi-my-apps-close{position:absolute;top:4px;inset-inline-end:4px;width:44px;height:44px;border:0;background:transparent;border-radius:50%;color:#173e38;font:700 24px system-ui,sans-serif;cursor:pointer}
      .clipi-my-apps-icons{display:flex;gap:20px;justify-content:center;align-items:center;flex-wrap:wrap}
      .clipi-my-apps-icons a{display:grid;place-items:center;width:78px;height:78px;padding:0;border-radius:20px;box-sizing:border-box;text-decoration:none;touch-action:manipulation}
      .clipi-my-apps-icons img{width:72px;height:72px;object-fit:contain;border-radius:18px;display:block}
      .clipi-my-apps-icons a:focus-visible,.clipi-my-apps-close:focus-visible{outline:2px solid #086d60;outline-offset:3px}
    `}</style>
    <div className={'clipi-my-apps-control on-'+variant}><button type="button" data-testid="clipi-my-apps-trigger" aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(true)}>{label}</button></div>
    {open&&<Modal transparent animationType="fade" onRequestClose={close}>
      <div className="clipi-my-apps-overlay" onClick={event=>{if(event.target===event.currentTarget)close()}} onKeyDown={event=>{if(event.key==='Escape')close()}}>
        <section className="clipi-my-apps-dialog" role="dialog" aria-modal="true" aria-label={label}>
          <button type="button" className="clipi-my-apps-close" aria-label={ui('إغلاق')} onClick={close} autoFocus>×</button>
          <h2 className="clipi-my-apps-heading">{label}</h2>
          <div className="clipi-my-apps-icons">{myApps.map(app=><a key={app.url} href={app.url} target="_top" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-label={app.name} onClick={()=>setTimeout(close,0)}><img alt="" aria-hidden="true" src={app.icon} /></a>)}</div>
        </section>
      </div>
    </Modal>}
  </>;
}

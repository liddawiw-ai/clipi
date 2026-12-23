import {ui,isRTL} from './interface-language.mjs';
import React from 'react';

const accountSetup='https://developers.minepi.com/docs/build-first-app/Register';
const browserDownload='https://minepi.com/pi-browser/';
const wallet='https://wallet.pinet.com/';

const copy={
  ar:{
    title:'ما عندك حساب Pi؟',
    register:'أنشئ حسابك في تطبيق Pi Network.',
    registerLink:'افتح دليل التسجيل الرسمي',
    browser:'ثبّت Pi Browser وسجّل الدخول فيه من تطبيق Pi Network بنفس الحساب.',
    browserLink:'تنزيل Pi Browser',
    wallet:'لاستخدام معاملات Pi، أنشئ محفظتك من wallet.pinet.com داخل Pi Browser واحفظ عبارة المرور عندك.',
    walletLink:'افتح محفظة Pi',
    clipi:'ارجع إلى كليبي داخل Pi Browser واضغط «الدخول بحساب Pi».',
  },
  en:{
    title:'New to Pi?',
    register:'Create your account in the Pi Network app.',
    registerLink:'Open the official registration guide',
    browser:'Install Pi Browser and sign in through the Pi Network app using the same account.',
    browserLink:'Download Pi Browser',
    wallet:'To use Pi transactions, create your wallet at wallet.pinet.com inside Pi Browser and keep the passphrase private.',
    walletLink:'Open Pi Wallet',
    clipi:'Return to Clipi in Pi Browser and choose “Sign in with Pi”.',
  },
};

export default function PiAccountGuide({locale,inPiBrowser}){
  const text=Object.fromEntries(Object.entries(copy.ar).map(([key,value])=>[key,ui(value)]));
  return <details lang={locale} dir={isRTL()?'rtl':'ltr'} style={styles.guide}>
    <summary style={styles.summary}>{text.title}</summary>
    <ol style={styles.steps}>
      <li>{text.register} <a style={styles.link} href={accountSetup} target="_blank" rel="noopener noreferrer">{text.registerLink}</a></li>
      <li>{text.browser} <a style={styles.link} href={browserDownload} target="_blank" rel="noopener noreferrer">{text.browserLink}</a></li>
      <li>{text.wallet} {inPiBrowser&&<a style={styles.link} href={wallet} target="_blank" rel="noopener noreferrer">{text.walletLink}</a>}</li>
      <li>{text.clipi}</li>
    </ol>
  </details>;
}

const styles={
  guide:{color:'#123c34',lineHeight:1.55,fontSize:14,textAlign:'start'},
  summary:{cursor:'pointer',paddingBlock:10,fontWeight:700},
  steps:{marginBlock:'0 10px',paddingInlineStart:22,display:'grid',gap:8},
  link:{color:'#075e50',fontWeight:700},
};

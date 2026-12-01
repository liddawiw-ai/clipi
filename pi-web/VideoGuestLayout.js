import React from 'react';
import {isRTL} from './interface-language.mjs';
import './video-guest-layout.css';

export default function VideoGuestLayout({audio,attach,controls,children}){
  if(audio)return children;
  return <div className="clipi-guest-row" dir={isRTL()?'rtl':'ltr'}>
    {children}
    <aside className="clipi-guest-side"><div className="clipi-guest-tile" ref={attach}/>{controls}</aside>
  </div>;
}

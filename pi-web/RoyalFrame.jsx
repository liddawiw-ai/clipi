import {shopFrameArtwork} from './shop-catalog.mjs';
import React from 'react';
import {royalFrames} from './premium-catalog.mjs';
import './royal-frame.css';

export default function RoyalFrame({id,children,className=''}) {
  const hasArtwork=royalFrames.includes(id);
  const asset='/royal-frames/'+id,shop=shopFrameArtwork(id);
  return <span className={'royal-avatar-frame '+className} data-frame={id}>
    <span className="royal-avatar-photo">{children}</span>
    {hasArtwork&&<picture aria-hidden="true">
      <source media="(prefers-reduced-motion: reduce)" srcSet={shop||asset+'-still.webp'}/>
      <img src={shop||asset+'.webp'} alt="" decoding="async"/>
    </picture>}
    <span className="royal-frame-light" aria-hidden="true"/>
  </span>;
}

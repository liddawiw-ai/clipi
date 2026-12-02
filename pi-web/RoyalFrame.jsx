import React from 'react';
import {royalFrames} from './premium-catalog.mjs';
import './royal-frame.css';

export default function RoyalFrame({id,children,className=''}) {
  const hasArtwork=royalFrames.includes(id);
  const asset='/royal-frames/'+id;
  return <span className={'royal-avatar-frame '+className} data-frame={id}>
    <span className="royal-avatar-photo">{children}</span>
    {hasArtwork&&<picture aria-hidden="true">
      <source media="(prefers-reduced-motion: reduce)" srcSet={asset+'-still.webp'}/>
      <img src={asset+'.webp'} alt="" decoding="async"/>
    </picture>}
    <span className="royal-frame-light" aria-hidden="true"/>
  </span>;
}

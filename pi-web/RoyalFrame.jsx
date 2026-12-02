import React from 'react';
import './royal-frame.css';

export default function RoyalFrame({id,children,className=''}) {
  const asset='/royal-frames/'+id;
  return <div className={'royal-avatar-frame '+className}>
    <div className="royal-avatar-photo">{children}</div>
    <picture aria-hidden="true">
      <source media="(prefers-reduced-motion: reduce)" srcSet={asset+'-still.webp'}/>
      <img src={asset+'.webp'} alt="" decoding="async"/>
    </picture>
  </div>;
}

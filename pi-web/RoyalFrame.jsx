import {animatedShopFramePath,isAnimatedShopFrame,shopFrameArtwork,shopFramePortrait} from './shop-catalog.mjs';
import React from 'react';
import {royalFrames} from './premium-catalog.mjs';
import './royal-frame.css';

export default function RoyalFrame({id,children,className=''}) {
  const hasArtwork=royalFrames.includes(id);
  const asset='/royal-frames/'+id,shop=shopFrameArtwork(id);
  const animated=isAnimatedShopFrame(id);
  const still=animated?animatedShopFramePath(id,true):shop||asset+'-still.webp';
  const moving=animated?animatedShopFramePath(id):shop||asset+'.webp';
  return <span className={'royal-avatar-frame '+className} data-frame={id}>
    <span className="royal-avatar-photo" style={animated?{right:"auto",bottom:"auto",...shopFramePortrait(id)}:undefined}>{children}</span>
    {hasArtwork&&<picture aria-hidden="true">
      <source media="(prefers-reduced-motion: reduce)" srcSet={still}/>
      <img src={moving} alt="" decoding="async"/>
    </picture>}
    <span className="royal-frame-light" aria-hidden="true"/>
  </span>;
}

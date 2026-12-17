import {shopArtwork,shopRibbonColor} from './shop-catalog.mjs';
import React from 'react';
import {ui} from './interface-language.mjs';
import ribbon from './assets/entrances/entry-ribbon.png';

export default function EntranceRibbon({name,role,sku,avatar,gift=false}){
  const color=shopRibbonColor(sku);
  if(color)return <div className="clipi-entry-ribbon clipi-entry-ribbon-premium" aria-live="polite">
    <span className="clipi-entry-ribbon-art" style={{display:'flex',width:'90%',maxWidth:580,height:'65%',alignItems:'center',border:'2px solid #e4bd60',borderRadius:18,
      color:sku==='ribbon-silver'?'#153a37':'#fff',background:'linear-gradient(90deg,'+color+',#0005,'+color+')',backgroundColor:color}}>
      <img alt="" src={shopArtwork(sku+'-trim')} style={{height:'100%',maxWidth:'25%',objectFit:'fill'}}/>
      <bdi style={{flex:1,textAlign:'center',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
        {avatar?.startsWith('data:image/')&&<img alt="" src={avatar} style={{width:23,height:23,borderRadius:'50%',verticalAlign:'middle',marginInlineEnd:8}}/>}
        {gift?name:ui('دخل ')+name+' '+ui('الغرفة')}
      </bdi>
      <img alt="" src={shopArtwork(sku+'-trim')} style={{height:'100%',maxWidth:'25%',transform:'scaleX(-1)'}}/>
    </span>
  </div>;
  return <div className="clipi-entry-ribbon" style={{backgroundImage:'url('+ribbon+')'}} aria-live="polite">
    <span className={'clipi-entry-legend'+(gift?' clipi-gift-legend':'')}><b dir="auto">{gift?name:ui('دخل ')+name}</b>
      {role&&<small>{ui(role)}</small>}</span>
  </div>;
}

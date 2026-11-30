import React from 'react';
import {ui} from './interface-language.mjs';
import ribbon from './assets/entrances/entry-ribbon.png';

export default function EntranceRibbon({name,role}){
  return <div className="clipi-entry-ribbon" style={{backgroundImage:'url('+ribbon+')'}} aria-live="polite">
    <span className="clipi-entry-legend"><b dir="auto">{ui('دخل ')}{name}</b>
      {role&&<small>{ui(role)}</small>}</span>
  </div>;
}

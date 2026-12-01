import React from 'react';
import {ui} from './interface-language.mjs';

export default function VideoMicButton({controls,moderated}){
  const on=controls.micOn;
  return <button type="button" aria-label={ui(on?'كتم الميكروفون':'تشغيل الميكروفون')}
    aria-pressed={!on} onClick={controls.mic} disabled={controls.busy||moderated}
    style={{minWidth:38,minHeight:38,padding:'0 5px',border:'1px solid #ffffff70',borderRadius:12,
      background:on?'#132723df':'#832d39',color:'#fff',fontSize:17,position:'relative'}}>
    <span aria-hidden="true">🎙️</span>
    {!on&&<span aria-hidden="true" style={{position:'absolute',width:23,height:2,top:'50%',left:'50%',background:'white',transform:'translate(-50%,-50%) rotate(-45deg)'}}/>}
  </button>;
}

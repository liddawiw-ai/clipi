import React, {useId, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {languages} from './languages.mjs';

const choices = ['en','ar',...Object.keys(languages).filter(code=>code!=='en'&&code!=='ar')];
const css = `
.clipi-language-trigger {box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:.75rem;width:100%;min-height:46px;font:inherit;color:#173e38;cursor:pointer;background:linear-gradient(160deg,#fff,#e4f5f1 53%,#fff);border:1px solid #b3dbd2;border-radius:16px;padding:.65rem .85rem;text-align:start}
.clipi-language-sheet {position:fixed;inset:auto;margin:0;box-sizing:border-box;max-height:none;max-width:none;overflow:hidden;padding:6px 0;border:1px solid #e5f3ed;border-radius:20px;color:#173e38;background:#f4faf5de;box-shadow:0 12px 32px #173f3538;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
.clipi-language-sheet::backdrop {background:transparent}
.clipi-language-options {max-height:var(--clipi-list-height,400px);overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch}
.clipi-language-options button {position:relative;display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;min-height:44px;padding:6px 13px;border:0;background:transparent;color:inherit;font:inherit;text-align:start;cursor:pointer}
.clipi-language-options button[aria-pressed=true] {font-weight:700;background:#0e6d6017}
.clipi-language-options button:focus-visible {outline:2px solid #528b80;outline-offset:-3px}
.clipi-language-mark {flex:0 0 12px;color:#086d60}
`;

function LanguageList({selected,onPick,label,onClose,id,trigger}){
  const dialog=useRef(null),list=useRef(null),active=useRef(null);
  useLayoutEffect(()=>{
    const element=dialog.current,field=trigger.current,viewport=window.visualViewport;
    function position(){
      const rect=field.getBoundingClientRect();
      const width=viewport?.width??window.innerWidth,height=viewport?.height??window.innerHeight;
      const x=viewport?.offsetLeft??0,y=viewport?.offsetTop??0;
      const gap=8,before=rect.top-y-2*gap,after=y+height-rect.bottom-2*gap;
      const preferred=Math.min(440,height*.64);
      const below=after>=preferred||after>=before;
      const listHeight=Math.min(preferred,Math.max(44,(below?after:before)-14));
      const popupWidth=Math.min(260,width-2*gap);
      const edge=languages[selected].direction==='rtl'?rect.left:rect.right-popupWidth;
      element.style.width=popupWidth+'px';
      element.style.left=Math.max(x+gap,Math.min(x+width-popupWidth-gap,edge))+'px';
      element.style.setProperty('--clipi-list-height',listHeight+'px');
      const top=below?rect.bottom+gap:rect.top-element.offsetHeight-gap;
      element.style.top=Math.max(y+gap,Math.min(y+height-element.offsetHeight-gap,top))+'px';
    }
    element.showModal();
    position();
    active.current?.focus({preventScroll:true});
    if(active.current)list.current.scrollTop=Math.max(0,active.current.offsetTop-list.current.clientHeight/3);
    window.addEventListener('resize',position);
    viewport?.addEventListener('resize',position);
    viewport?.addEventListener('scroll',position);
    return ()=>{
      window.removeEventListener('resize',position);
      viewport?.removeEventListener('resize',position);
      viewport?.removeEventListener('scroll',position);
      element.close();
    };
  },[selected,trigger]);
  return createPortal(<dialog className="clipi-language-sheet" ref={dialog} id={id}
    dir={languages[selected].direction} aria-label={label}
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{
      if(event.target!==dialog.current)return;
      const rect=dialog.current.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onClose();
    }}>
    <div ref={list} className="clipi-language-options">
      {choices.map(code=><button key={code} type="button" ref={code===selected?active:null}
        aria-pressed={code===selected} aria-label={languages[code].name} onClick={()=>{onPick(code);onClose();}}>
        <span aria-hidden="true" className="clipi-language-mark">{code===selected?'✓':''}</span>
        <bdi lang={code}>{languages[code].name}</bdi>
      </button>)}
    </div>
  </dialog>,document.body);
}

export function LanguageDropdown({selected,onPick,label}){
  const [expanded,setExpanded]=useState(false);
  const trigger=useRef(null),id=useId();
  function close(){
    setExpanded(false);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  return <div style={{margin:'12px 0 8px',fontFamily:'system-ui'}}>
    <style>{css}</style>
    <button ref={trigger} type="button" className="clipi-language-trigger" aria-haspopup="dialog"
      aria-expanded={expanded} aria-controls={expanded?id:undefined} onClick={()=>setExpanded(true)}>
      <span>{label} · <bdi lang={selected}>{languages[selected].name}</bdi></span>
      <span aria-hidden="true">⌄</span>
    </button>
    {expanded&&<LanguageList {...{selected,onPick,label,id,trigger}} onClose={close}/>}
  </div>;
}

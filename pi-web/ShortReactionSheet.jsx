import React,{useEffect,useRef,useState} from 'react';
import {isRTL} from './interface-language.mjs';
import './short-reactions.css';

export const reactionOptions=[['like','👍','إعجاب'],['love','❤️','أحببته'],['laugh','😂','ضحك'],['wow','😮','واو'],['sad','😢','حزين'],['angry','😠','غاضب']];

// Navigation and reaction changes are separate: browsing who reacted must
// never send or remove a reaction.
export function ShortReactionTabs({tab,onTab,count,counts,selected,translate}){
  return <div className="clipi-comment-reaction-tabs" role="tablist" aria-label={translate('التفاعلات')} dir={isRTL()?'rtl':'ltr'}>
    <button type="button" role="tab" aria-selected={tab==='comments'} onClick={()=>onTab('comments')}><span>{translate('التعليقات')}</span><b>{count??0}</b></button>
    {reactionOptions.map(([key,emoji,label])=><button type="button" key={key} role="tab" aria-selected={tab===key} onClick={()=>onTab(key)}>
      <span>{emoji} {translate(label)}</span><b>{counts?.[key]??0}{selected===key?' ✓':''}</b>
    </button>)}
  </div>;
}

// The comment-composer strip offers the actual video reaction independently
// from the comment keyboard's emoji and stickers (which edit comment text).
export function ShortReactionChoices({selected,onSelect,translate,error}){
  return <div className="clipi-comment-own-reactions" role="group" aria-label={translate('التفاعلات')} dir={isRTL()?'rtl':'ltr'}>
    {reactionOptions.map(([key,emoji,label])=><button key={key} type="button" aria-label={translate(label)} title={translate(label)} aria-pressed={selected===key} onClick={()=>onSelect(selected===key?null:key)}>{emoji}</button>)}
    {!!error&&<p className="clipi-reaction-error" role="status">{error}</p>}
  </div>;
}
export function ShortReactionDetails({tab,owner,api,selected,onSelect,close,translate,onAuthor,counts,Avatar,error:saveError}){
  const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[loaded,setLoaded]=useState(false),[saving,setSaving]=useState(false);
  const active=useRef(true),sequence=useRef(0),savingRef=useRef(false);
  const option=reactionOptions.find(x=>x[0]===tab);
  async function read(before=null){
    if(!owner)return;
    const id=++sequence.current;
    setBusy(true);setError(false);
    try{
      const result=await api('shortReactions',{kind:tab,...(before===null?{}:{before})});
      if(!Array.isArray(result?.items))throw Error('Invalid reactions');
      if(!active.current||sequence.current!==id)return;
      setItems(old=>before===null?result.items:[...old,...result.items.filter(row=>!old.some(item=>item.uid===row.uid))]);
      setCursor(result.nextCursor??null);setLoaded(true);
    }catch{if(active.current&&sequence.current===id)setError(true)}
    finally{if(active.current&&sequence.current===id)setBusy(false)}
  }
  useEffect(()=>{active.current=true;setItems([]);setCursor(null);setLoaded(false);void read();return()=>{active.current=false;sequence.current++}},[owner,tab]);
  async function choose(){
    if(savingRef.current)return;
    savingRef.current=true;setSaving(true);
    try{await onSelect(selected===tab?null:tab);}
    finally{
      savingRef.current=false;
      if(active.current){setSaving(false);if(owner)void read();}
    }
  }
  if(!option)return null;
  const [key,emoji,label]=option,people=items.filter(row=>row.reaction===key);
  return <section className="clipi-comment-reaction-panel" role="tabpanel" aria-label={translate(label)} dir={isRTL()?'rtl':'ltr'}>
    <div className="clipi-comment-reaction-choice">
      <button type="button" aria-label={translate(label)} aria-pressed={selected===key} disabled={saving} onClick={choose}><b aria-hidden="true">{emoji}</b> {translate(label)} {selected===key?'✓':''}</button>
      <strong aria-live="polite">{counts?.[key]??0}</strong>
    </div>
    {!!saveError&&<p role="status" className="clipi-reaction-error">{saveError}</p>}
    {owner&&<div className="clipi-reaction-people">
      <h3>{translate('الأشخاص المتفاعلون')}</h3>
      {people.map(row=><button key={row.uid} type="button" className="clipi-reaction-person" onClick={()=>{close();onAuthor?.(row.uid,row.name||translate('مستخدم'),null,false,row.avatar)}}>
        <Avatar name={row.name||translate('مستخدم')} avatar={row.avatar} size={34}/>
        <span dir="auto">{row.name||translate('مستخدم')}{row.number&&<small dir="ltr">ID: {row.number}</small>}</span><b aria-hidden="true">{emoji}</b>
      </button>)}
      {loaded&&!people.length&&cursor==null&&!busy&&<p>{translate('لا توجد تفاعلات بعد')}</p>}
      {busy&&<p role="status">{translate('جارٍ التحميل…')}</p>}
      {error&&<button type="button" onClick={()=>read(loaded?cursor:null)}>{translate('إعادة المحاولة')}</button>}
      {cursor!=null&&!busy&&!error&&<button type="button" onClick={()=>read(cursor)}>{translate('عرض المزيد')}</button>}
    </div>}
  </section>
}

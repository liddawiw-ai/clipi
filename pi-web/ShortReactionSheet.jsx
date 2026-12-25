import React,{useEffect,useRef,useState} from 'react';
import {shortProfile} from './photo';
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
export function ShortReactionDetails({tab,owner,api,viewer,isViewerCurrent=()=>true,onPreference,selected,onSelect,close,translate,onAuthor,counts,Avatar,error:saveError}){
  const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[loaded,setLoaded]=useState(false),[saving,setSaving]=useState(false);
  const [ownPublic,setOwnPublic]=useState(false),[followBusy,setFollowBusy]=useState(null);
  const active=useRef(true),sequence=useRef(0),savingRef=useRef(false);
  const option=reactionOptions.find(x=>x[0]===tab);
  async function read(before=null){
    if(!owner||!isViewerCurrent())return;
    const id=++sequence.current;
    setBusy(true);setError(false);
    try{
      const result=await api('shortReactions',{kind:tab,...(before===null?{}:{before})});
      if(!Array.isArray(result?.items))throw Error('Invalid reactions');
      if(!active.current||!isViewerCurrent()||sequence.current!==id)return;
      setItems(old=>before===null?result.items:[...old,...result.items.filter(row=>!old.some(item=>item.uid===row.uid))]);
      setCursor(result.nextCursor??null);setOwnPublic(result.ownPublic===true);setLoaded(true);
    }catch{if(active.current&&isViewerCurrent()&&sequence.current===id)setError(true)}
    finally{if(active.current&&isViewerCurrent()&&sequence.current===id)setBusy(false)}
  }
  useEffect(()=>{active.current=true;setItems([]);setCursor(null);setLoaded(false);void read();return()=>{active.current=false;sequence.current++}},[owner,tab]);
  async function choose(){
    if(savingRef.current||!isViewerCurrent())return;
    savingRef.current=true;setSaving(true);
    try{await onSelect(selected===tab?null:tab);}
    finally{
      savingRef.current=false;
      if(active.current&&isViewerCurrent()){setSaving(false);if(owner)void read();}
    }
  }
  const current=()=>active.current&&isViewerCurrent();
  async function visibility(){
    if(savingRef.current||!selected||!current())return;
    savingRef.current=true;setSaving(true);
    try{
      const profile=await shortProfile(viewer);if(!current())return;
      await api('shortReaction',{reaction:selected,publicReaction:!ownPublic,publicPreference:!ownPublic,profile});
      if(!current())return;onPreference?.(!ownPublic);await read();
    }catch{if(current())setError(true)}finally{savingRef.current=false;if(current())setSaving(false)}
  }
  async function follow(row){
    if(followBusy||!row.canFollow||!current())return;
    setFollowBusy(row.uid);
    try{
      const profile=await shortProfile(viewer);if(!current())return;
      const result=await api('shortProfileFollow',{owner:row.uid,following:!row.following,profile});
      if(current())setItems(old=>old.map(p=>p.uid===row.uid?{...p,following:!!result.following}:p));
    }catch{if(current())setError(true)}finally{if(current())setFollowBusy(null)}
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
      <p>{translate('تظهر الأسماء عند موافقة أصحاب التفاعلات على مشاركتها مع المشاهدين.')}</p>
      {selected===tab&&<button type="button" disabled={saving} onClick={visibility}>{translate(ownPublic?'إخفاء اسمي في هذا التفاعل والتفاعلات الجديدة':'إظهار اسمي في هذا التفاعل والتفاعلات الجديدة')}</button>}
      <h3>{translate('الأشخاص المتفاعلون')}</h3>
      {people.map(row=><div key={row.uid} style={{display:'flex',alignItems:'center',gap:8}}><button type="button" className="clipi-reaction-person" style={{flex:1}} onClick={()=>{if(!current())return;close();onAuthor?.(row.uid,row.name||translate('مستخدم'),null,false,row.avatar)}}>
        <Avatar name={row.name||translate('مستخدم')} avatar={row.avatar} size={34}/>
        <span dir="auto">{row.name||translate('مستخدم')}</span><b aria-hidden="true">{emoji}</b>
      </button>{row.canFollow&&<button type="button" disabled={followBusy===row.uid} onClick={()=>follow(row)}>{translate(row.following?'متابَع':'متابعة')}</button>}</div>)}
      {loaded&&!people.length&&cursor==null&&!busy&&<p>{translate('لا توجد تفاعلات بعد')}</p>}
      {busy&&<p role="status">{translate('جارٍ التحميل…')}</p>}
      {error&&<button type="button" onClick={()=>read(loaded?cursor:null)}>{translate('إعادة المحاولة')}</button>}
      {cursor!=null&&!busy&&!error&&<button type="button" onClick={()=>read(cursor)}>{translate('عرض المزيد')}</button>}
    </div>}
  </section>
}

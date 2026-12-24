import React,{useEffect,useRef,useState} from 'react';
import {Modal} from 'react-native';
import {ShortAvatar} from './ShortCommentsSheet';
import './short-reactions.css';

export const reactionOptions=[['like','👍','إعجاب'],['love','❤️','أحببته'],['laugh','😂','ضحك'],['wow','😮','واو'],['sad','😢','حزين'],['angry','😠','غاضب']];
export default function ShortReactionSheet({owner,api,selected,onSelect,close,translate,onAuthor,counts}){
  const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[loaded,setLoaded]=useState(false);
  const active=useRef(true),inFlight=useRef(false);
  async function read(before=null){
    if(!owner||inFlight.current)return;
    inFlight.current=true;setBusy(true);setError(false);
    try{
      const result=await api('shortReactions',before===null?{}:{before});
      if(!active.current)return;
      setItems(old=>before===null?result.items:[...old,...result.items.filter(row=>!old.some(item=>item.uid===row.uid))]);
      setCursor(result.nextCursor);setLoaded(true);
    }catch{if(active.current)setError(true)}
    finally{inFlight.current=false;if(active.current)setBusy(false)}
  }
  useEffect(()=>{active.current=true;void read();return()=>{active.current=false}},[owner]);
  return <Modal transparent animationType="fade" onRequestClose={close}>
    <div className="clipi-sheet-overlay clipi-video-settings" onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <section className="clipi-feed-sheet clipi-reaction-sheet" role="dialog" aria-label={translate('التفاعلات')}>
        <header><h2>{translate('التفاعلات')}</h2><button type="button" aria-label={translate('إغلاق')} onClick={close}>×</button></header>
        <div className="clipi-reaction-options">{reactionOptions.map(([key,emoji,label])=><button type="button" key={key} aria-label={translate(label)} aria-pressed={selected===key} onClick={()=>{onSelect(selected===key?null:key);close()}}><b aria-hidden="true">{emoji}</b><span>{translate(label)}</span><small>{counts?.[key]??0}</small></button>)}</div>
        {owner&&<div className="clipi-reaction-people"><h3>{translate('الأشخاص المتفاعلون')}</h3>
          {items.map(row=><button key={row.uid} type="button" className="clipi-reaction-person" onClick={()=>{close();onAuthor?.(row.uid,row.name||translate('مستخدم'),null,false,row.avatar)}}>
            <ShortAvatar name={row.name||translate('مستخدم')} avatar={row.avatar} size={34}/>
            <span>{row.name||translate('مستخدم')}{row.number&&<small>ID: {row.number}</small>}</span><b aria-label={translate(reactionOptions.find(x=>x[0]===row.reaction)?.[2]||'إعجاب')}>{reactionOptions.find(x=>x[0]===row.reaction)?.[1]||'👍'}</b>
          </button>)}
          {loaded&&!items.length&&<p>{translate('لا توجد تفاعلات بعد')}</p>}
          {busy&&<p role="status">{translate('جارٍ التحميل…')}</p>}
          {error&&<button type="button" onClick={()=>read(cursor)}>{translate('إعادة المحاولة')}</button>}
          {cursor!=null&&!busy&&!error&&<button type="button" onClick={()=>read(cursor)}>{translate('عرض المزيد')}</button>}
        </div>}
      </section>
    </div>
  </Modal>
}

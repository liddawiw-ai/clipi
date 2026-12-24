import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ui} from './interface-language.mjs';
import {choosePhoto,encodePhotoFile} from './photo';
import './chat-photo.css';

export const chooseChatPhoto=()=>choosePhoto(1280,{maxDataLength:409623});
export const encodeChatPhoto=file=>encodePhotoFile(file,1280,{maxDataLength:409623});
const photoPattern=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
// One small LRU per active room or conversation. No persistent/cacheable link,
// and at most 3 concurrent fetches. Offscreen components release their bytes.
export function createChatPhotoCache(read){
  const cache=new Map(),pending=new Map(),queue=[];
  let workers=0,closed=false;
  function pump(){
    while(!closed&&workers<3&&queue.length){
      const {id,resolve,reject}=queue.shift();workers++;
      Promise.resolve().then(()=>read(id)).then(({photo})=>{
        if(typeof photo!=='string'||photo.length>409623||!photoPattern.test(photo))throw Error('الصورة غير متاحة');
        if(!closed){cache.set(id,photo);while(cache.size>12)cache.delete(cache.keys().next().value);}
        resolve(photo);
      }).catch(reject).finally(()=>{workers--;pending.delete(id);pump();});
    }
  }
  function load(id){
    if(closed)return Promise.reject(Error('الصورة غير متاحة'));
    if(cache.has(id)){const photo=cache.get(id);cache.delete(id);cache.set(id,photo);return Promise.resolve(photo);}
    if(pending.has(id))return pending.get(id);
    const task=new Promise((resolve,reject)=>queue.push({id,resolve,reject}));
    pending.set(id,task);pump();return task;
  }
  return {load,clear(){closed=true;cache.clear();pending.clear();for(const item of queue.splice(0))item.reject(Error('الصورة غير متاحة'));}};
}
export function useChatPhotoCache(key,read){
  const handler=useRef(read);handler.current=read;
  const cache=useMemo(()=>createChatPhotoCache(id=>handler.current(id)),[key]);
  useEffect(()=>()=>cache.clear(),[cache]);
  return cache;
}
export default function ChatPhoto({photoId,cache,compact=false}){
  const root=useRef(null),dialog=useRef(null);
  const [visible,setVisible]=useState(false),[photo,setPhoto]=useState(null),[failed,setFailed]=useState(false),[preview,setPreview]=useState(false),[retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!root.current||typeof IntersectionObserver==='undefined'){setVisible(true);return;}
    const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{rootMargin:'80px'});
    observer.observe(root.current);return()=>observer.disconnect();
  },[photoId]);
  useEffect(()=>{
    if(!visible&&!preview){setPhoto(null);return;}
    let active=true;
    setFailed(false);
    void cache.load(photoId).then(data=>{if(active)setPhoto(data);}).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[photoId,cache,visible,preview,retry]);
  useEffect(()=>{if(preview&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[preview]);
  const open=event=>{event.stopPropagation();if(photo)setPreview(true);else setRetry(n=>n+1);};
  return <span ref={root} className={'clipi-chat-photo'+(compact?' compact':'')}>
    <button type="button" className="clipi-chat-photo-open" aria-label={ui(photo?'صورة مرفقة':failed?'أعد محاولة تحميل الصورة':'تحميل الصورة')} onClick={open}>
      {photo?<img src={photo} alt={ui('صورة مرفقة')} draggable={false}/>:<span>{ui(failed?'أعد محاولة تحميل الصورة':'جارٍ تحميل الصورة…')}</span>}
    </button>
    {preview&&photo&&createPortal(<dialog ref={dialog} className="clipi-chat-photo-dialog" onClose={()=>setPreview(false)} onClick={e=>e.stopPropagation()}>
      <button type="button" aria-label={ui('إغلاق')} onClick={()=>setPreview(false)}>{ui('إغلاق')} ×</button>
      <img src={photo} alt={ui('صورة مرفقة')} data-clipi-shareable-image="true"/>
    </dialog>,document.body)}
  </span>;
}

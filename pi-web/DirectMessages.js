import ChatStickerPicker,{StickerImage,StickerDraft} from './ChatStickers';
import {quickChatPayload,stickerCaption,validSticker} from '../chat-stickers.mjs';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {interfaceLocale,ui,uiError} from './interface-language.mjs';
import './direct-messages.css';
import ChatPhoto,{chooseChatPhoto,useChatPhotoCache} from './ChatPhoto';

const when=value=>new Intl.DateTimeFormat(interfaceLocale(),{hour:'numeric',minute:'2-digit'}).format(value);
const merge=(existing,latest,key)=>Array.from(new Map([...existing,...latest].map(row=>[row[key],row])).values());
const nameOf=person=>person?.name||ui('مستخدم كليبي');

export default function DirectMessages({uid,peer,onSelect,onBack,request,dock,blocked=[]}){
  const [rows,setRows]=useState([]),[next,setNext]=useState(null),[name,setName]=useState('');
  const [canSend,setCanSend]=useState(false);
  const [text,setText]=useState(''),[sending,setSending]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const initialRead=useRef(true),scrollAfterRead=useRef(null);
  const alive=useRef(false),inFlight=useRef(false),sendLock=useRef(false),attempt=useRef(null),scroll=useRef(null);
  const hide=peer&&blocked.includes(peer.uid);
  const [stickerId,setStickerId]=useState(null);
  const [photo,setPhoto]=useState(null),[picking,setPicking]=useState(false);
  const photoCache=useChatPhotoCache(peer?.uid||'inbox',photoId=>request('/account-number',{op:'dmPhoto',peer:peer.uid,photoId},AbortSignal.timeout(12000)));
  async function attach(){
    if(picking||sending||!canSend||hide)return;
    setPicking(true);setError('');
    try{const selected=await chooseChatPhoto();if(selected&&alive.current){setPhoto(selected);attempt.current=null;}}
    catch(e){if(alive.current)setError(uiError(e,'تعذّر إرسال الصورة'));}
    finally{if(alive.current)setPicking(false);}
  }

  useEffect(()=>{
    alive.current=true;
    if(hide){setLoading(false);return()=>{alive.current=false;};}
    let stopped=false,timer;
    const refresh=async()=>{
      if(!document.hidden)await read();
      if(!stopped)timer=setTimeout(refresh,5000);
    };
    const visible=()=>{if(!document.hidden)void read()};
    void refresh();document.addEventListener('visibilitychange',visible);
    return()=>{stopped=true;alive.current=false;clearTimeout(timer);document.removeEventListener('visibilitychange',visible)};
  },[hide]);
  useLayoutEffect(()=>{
    const view=scroll.current,position=scrollAfterRead.current;
    if(!peer||!view||!position)return;
    scrollAfterRead.current=null;
    if(position.bottom)view.scrollTop=view.scrollHeight;
    else view.scrollTop=view.scrollHeight-position.height+position.top;
  },[rows,peer]);

  async function read(before){
    if(inFlight.current||hide)return;
    inFlight.current=true;
    try{
      const result=await request('/account-number',peer?{op:'dmThread',peer:peer.uid,before}:{op:'dmInbox',before},AbortSignal.timeout(12000));
      if(!alive.current)return;
      if(peer){
        setCanSend(true);
        if(result.profile?.name)setName(result.profile.name);
        const view=scroll.current;
        if(view&&before)scrollAfterRead.current={height:view.scrollHeight,top:view.scrollTop};
        else if(initialRead.current||view&&view.scrollHeight-view.scrollTop-view.clientHeight<150)
          scrollAfterRead.current={bottom:true};
        setRows(old=>merge(old,result.messages,'id').sort((a,b)=>a.id-b.id));
        if(before||initialRead.current)setNext(result.next);
      }else{
        setRows(old=>merge(before?old:old.filter(item=>result.next&&item.lastId<result.next),result.threads,'uid')
          .sort((a,b)=>b.lastId-a.lastId));
        if(before||initialRead.current)setNext(result.next);
      }
      initialRead.current=false;setError('');
    }catch(e){
      if(!alive.current)return;
      if(peer&&e.status===403){setCanSend(false);setRows([]);setNext(null);}
      setError(uiError(e,'تعذّر تحميل الرسائل'));
    }
    finally{inFlight.current=false;if(alive.current)setLoading(false);}
  }

  async function send(event,quick=null){
    event?.preventDefault?.();
    const direct=!!quick,body=direct?quick.text:text.trim(),sendPhoto=direct?null:photo,sendSticker=direct?quick.stickerId:stickerId;
    if(!peer||!canSend||(!body&&!sendPhoto&&!sendSticker)||sendLock.current||hide||picking)return;
    sendLock.current=true;setSending(true);setError('');
    const nonce=!direct&&attempt.current?.body===body&&attempt.current?.photo===photo&&attempt.current?.stickerId===stickerId?attempt.current.nonce:crypto.randomUUID();
    if(!direct)attempt.current={body,photo,stickerId,nonce};
    try{
      const {message}=await request('/account-number',{op:'dmSend',peer:peer.uid,body,nonce,...(sendPhoto?{photo:sendPhoto}:{}),...(sendSticker?{stickerId:sendSticker}:{})},AbortSignal.timeout(12000));
      if(!alive.current)return;
      scrollAfterRead.current={bottom:true};
      setRows(old=>merge(old,[message],'id').sort((a,b)=>a.id-b.id));
      if(!direct){setText('');setPhoto(null);setStickerId(null);attempt.current=null;}
    }catch(e){
      if(!alive.current)return;
      if(e.status===403){setCanSend(false);setRows([]);setNext(null);}
      setError(uiError(e,'تعذّر إرسال الرسالة'));
    }
    finally{sendLock.current=false;if(alive.current)setSending(false);}
  }

  return <section className="clipi-direct" aria-label={ui('الرسائل')}>
    <header>
      <button aria-label={ui('رجوع')} onClick={onBack}>‹</button>
      <strong dir="auto" data-clipi-selectable={peer?'true':undefined}>{peer?(name||nameOf(peer)):ui('الرسائل')}</strong>
    </header>
    {hide?<p role="status">{ui('المحادثة متاحة بين الأصدقاء')}</p>:<>
      <main ref={scroll} aria-label={ui('الرسائل')}>
        {peer&&next&&<button onClick={()=>void read(next)}>{ui('رسائل أقدم')}</button>}
        {loading&&<p role="status">{ui('جارٍ التحميل')}</p>}
        {!loading&&!rows.length&&!error&&<p role="status">{ui(peer?'ابدأ المحادثة برسالة':'ما عندك رسائل بعد')}</p>}
        {peer?rows.map(message=><article className={message.sender===uid?'direct-mine':'direct-peer'} key={message.id}>
          {stickerCaption(message.body,message.stickerId)&&<span dir="auto" data-clipi-selectable="true">{stickerCaption(message.body,message.stickerId)}</span>}{validSticker(message.stickerId)&&<StickerImage id={message.stickerId}/>}{message.photoId&&<ChatPhoto key={message.photoId} photoId={message.photoId} cache={photoCache}/>}<time dateTime={new Date(message.created).toISOString()}>{when(message.created)}</time>
        </article>):rows.filter(item=>!blocked.includes(item.uid)).map(item=><button className="direct-thread" key={item.uid} onClick={()=>onSelect(item)}>
          {item.avatar?.startsWith('data:image/')?<img alt="" src={item.avatar}/>:<span className="direct-avatar">{Array.from(nameOf(item))[0]}</span>}
          <span dir="auto"><strong>{nameOf(item)}</strong><small>{item.body||ui('صورة مرفقة')}</small></span>
          {item.unread?<span aria-label={ui('رسالة غير مقروءة')} className="direct-unread"/>:null}<time>{when(item.created)}</time>
        </button>)}
        {!peer&&next&&<button onClick={()=>void read(next)}>{ui('عرض المزيد')}</button>}
      </main>
      {error&&<p role="alert">{error} <button onClick={()=>void read()}>{ui('إعادة المحاولة')}</button></p>}
      {peer&&canSend&&<><StickerDraft id={stickerId} disabled={sending} onRemove={()=>{setStickerId(null);attempt.current=null}}/>{photo&&<div className="clipi-chat-photo-pending"><img src={photo} alt={ui('صورة مرفقة')}/><span>{ui('صورة مرفقة')}</span><button type="button" disabled={sending} aria-label={ui('حذف المرفق')} onClick={()=>{setPhoto(null);attempt.current=null}}>×</button></div>}<form onSubmit={send}>
        <ChatStickerPicker disabled={sending||picking} onEmoji={emoji=>{const quick=quickChatPayload('emoji',emoji);if(quick)void send(null,quick)}} onSticker={id=>{const quick=quickChatPayload('sticker',id);if(quick)void send(null,quick)}}/>
        <button type="button" aria-label={ui('إرفاق صورة')} disabled={sending||picking} onClick={attach}>🖼</button>
        <textarea aria-label={ui('اكتب رسالة')} placeholder={ui('اكتب رسالة')} maxLength={1000} value={text}
          onChange={e=>{setText(e.target.value);attempt.current=null}} disabled={sending}/>
        <button type="submit" disabled={sending||picking||(!text.trim()&&!photo&&!stickerId)}>{ui('إرسال')}</button>
      </form></>}
    </>}
    {dock}
  </section>;
}

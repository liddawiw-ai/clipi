import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {interfaceLocale,ui,uiError} from './interface-language.mjs';
import './direct-messages.css';

const when=value=>new Intl.DateTimeFormat(interfaceLocale(),{hour:'numeric',minute:'2-digit'}).format(value);
const merge=(existing,latest,key)=>Array.from(new Map([...existing,...latest].map(row=>[row[key],row])).values());
const nameOf=person=>person?.name||ui('مستخدم كليبي');

export default function DirectMessages({uid,peer,onSelect,onBack,request,dock,onProfile,blocked=[]}){
  const [rows,setRows]=useState([]),[next,setNext]=useState(null),[name,setName]=useState('');
  const [canSend,setCanSend]=useState(false);
  const [text,setText]=useState(''),[sending,setSending]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const initialRead=useRef(true),scrollAfterRead=useRef(null);
  const alive=useRef(false),inFlight=useRef(false),sendLock=useRef(false),attempt=useRef(null),scroll=useRef(null);
  const hide=peer&&blocked.includes(peer.uid);
  function profileName(person,name,className=''){
    return <button type="button" className={'direct-sender '+className} dir="auto"
      aria-label={ui('عرض الملف الشخصي')+' · '+name} onClick={()=>onProfile?.({...person,name})}>{name}</button>;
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

  async function send(event){
    event.preventDefault();
    const body=text.trim();
    if(!peer||!canSend||!body||sendLock.current||hide)return;
    sendLock.current=true;setSending(true);setError('');
    const nonce=attempt.current?.body===body?attempt.current.nonce:crypto.randomUUID();
    attempt.current={body,nonce};
    try{
      const {message}=await request('/account-number',{op:'dmSend',peer:peer.uid,body,nonce},AbortSignal.timeout(12000));
      if(!alive.current)return;
      scrollAfterRead.current={bottom:true};
      setRows(old=>merge(old,[message],'id').sort((a,b)=>a.id-b.id));
      setText('');attempt.current=null;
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
      {peer&&!hide?profileName(peer,name||nameOf(peer)):<strong dir="auto">{peer?nameOf(peer):ui('الرسائل')}</strong>}
    </header>
    {hide?<p role="status">{ui('المحادثة متاحة بين الأصدقاء')}</p>:<>
      <main ref={scroll} aria-label={ui('الرسائل')}>
        {peer&&next&&<button onClick={()=>void read(next)}>{ui('رسائل أقدم')}</button>}
        {loading&&<p role="status">{ui('جارٍ التحميل')}</p>}
        {!loading&&!rows.length&&!error&&<p role="status">{ui(peer?'ابدأ المحادثة برسالة':'ما عندك رسائل بعد')}</p>}
        {peer?rows.map(message=><article className={message.sender===uid?'direct-mine':'direct-peer'} key={message.id}>
          {message.sender!==uid&&profileName(peer,name||nameOf(peer))}
          <span dir="auto">{message.body}</span><time dateTime={new Date(message.created).toISOString()}>{when(message.created)}</time>
        </article>):rows.filter(item=>!blocked.includes(item.uid)).map(item=><div className="direct-thread" key={item.uid}>
          <button type="button" className="direct-open-avatar" aria-label={ui('الرسائل')+' · '+nameOf(item)} onClick={()=>onSelect(item)}>
            {item.avatar?.startsWith('data:image/')?<img alt="" src={item.avatar}/>:<span className="direct-avatar">{Array.from(nameOf(item))[0]}</span>}
          </button>
          <div className="direct-thread-copy">{profileName(item,nameOf(item))}
            <button type="button" className="direct-preview" dir="auto" onClick={()=>onSelect(item)}>{item.body}</button>
          </div>
          {item.unread?<span aria-label={ui('رسالة غير مقروءة')} className="direct-unread"/>:null}<time>{when(item.created)}</time>
        </div>)}
        {!peer&&next&&<button onClick={()=>void read(next)}>{ui('عرض المزيد')}</button>}
      </main>
      {error&&<p role="alert">{error} <button onClick={()=>void read()}>{ui('إعادة المحاولة')}</button></p>}
      {peer&&canSend&&<form onSubmit={send}>
        <textarea aria-label={ui('اكتب رسالة')} placeholder={ui('اكتب رسالة')} maxLength={1000} value={text}
          onChange={e=>{setText(e.target.value);attempt.current=null}} disabled={sending}/>
        <button type="submit" disabled={sending||!text.trim()}>{ui('إرسال')}</button>
      </form>}
    </>}
    {dock}
  </section>;
}

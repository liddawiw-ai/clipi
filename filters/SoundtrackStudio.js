import React,{useEffect,useRef,useState} from 'react';
import {ui} from './look-language.mjs';
import {mixShortMusic} from './short-music-mix.mjs';
import {checkShortVideo} from './short-upload-limits.mjs';

const initialMix={start:0,end:null,volume:.4,original:.7};

export default function SoundtrackStudio({onApply,onClose}){
  const [sources,setSources]=useState(null),[duration,setDuration]=useState(0);
  const [mix,setMix]=useState(initialMix),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const video=useRef(null),audio=useRef(null),active=useRef(false),working=useRef(false);
  useEffect(()=>{
    active.current=true;
    const stop=new AbortController();
    const urls=[];
    const read=async uri=>{
      const response=await fetch(uri,{signal:stop.signal});
      if(!response.ok)throw Error('تعذّر تحميل الأغنية أو الفيديو');
      return response.blob();
    };
    Promise.all([read('/source'),read('/soundtrack')]).then(([clip,song])=>{
      if(stop.signal.aborted)return;
      const file=new File([clip],'clipi-mix.mp4',{type:'video/mp4'});
      urls.push(URL.createObjectURL(file),URL.createObjectURL(song));
      setSources({file,song,video:urls[0],audio:urls[1]});
    }).catch(cause=>{if(!stop.signal.aborted)setError(cause.message);});
    return ()=>{active.current=false;stop.abort();urls.forEach(url=>URL.revokeObjectURL(url));};
  },[]);
  const end=mix.end??duration;
  const valid=duration>=.2&&end-mix.start>=.19;
  function sync(){
    const song=audio.current,clip=video.current;
    if(!song||!clip||song.readyState<1||!valid)return;
    const time=mix.start+clip.currentTime%(end-mix.start);
    if(Math.abs(song.currentTime-time)>.12||song.currentTime>=end)song.currentTime=time;
  }
  useEffect(()=>{
    if(video.current)video.current.volume=mix.original;
    if(audio.current)audio.current.volume=mix.volume;
    sync();
  },[sources,duration,mix]);
  useEffect(()=>{
    if(!sources||busy)return;
    const timer=setInterval(sync,90);
    return ()=>clearInterval(timer);
  },[sources,busy,mix,duration]);
  async function apply(){
    if(!valid||!sources||working.current)return;
    working.current=true;setBusy(true);setError('');
    video.current?.pause();audio.current?.pause();
    try{
      const result=await mixShortMusic(sources.file,{...mix,end,file:sources.song});
      if(!active.current)return;
      const invalid=await checkShortVideo(result);
      if(invalid)throw Error(invalid.error);
      if(active.current)await onApply(result,'video');
    }catch(cause){
      if(active.current)setError(/^[\u0600-\u06ff]/.test(cause.message)?cause.message:'تعذّر مزج الموسيقى');
    }finally{working.current=false;if(active.current)setBusy(false);}
  }
  return <main className="soundtrack-studio">
    <header><button type="button" className="filter-button" disabled={busy} onClick={onClose}>{ui('الرجوع')}</button>
      <strong>{ui('قص ومزج الموسيقى')}</strong></header>
    {sources&&<>
      <video ref={video} src={sources.video} playsInline controls
        onPlay={()=>{sync();void audio.current?.play().catch(()=>{});}} onPause={()=>audio.current?.pause()}
        onEnded={()=>audio.current?.pause()} onSeeked={sync}/>
      <audio ref={audio} src={sources.audio} preload="metadata"
        onLoadedMetadata={event=>{
          const seconds=event.currentTarget.duration;
          if(Number.isFinite(seconds))setDuration(seconds);
        }}
        onError={()=>setError('تعذّر قراءة الأغنية')}/>
      <section className="soundtrack-adjust">
        <label>{ui('بداية الموسيقى')} <output dir="ltr">{mix.start.toFixed(1)} s</output>
          <input type="range" dir="ltr" min={0} max={Math.max(0,end-.2)} step=".1" value={mix.start} disabled={busy||duration<.2}
            onChange={event=>setMix(value=>({...value,start:Number(event.target.value)}))}/></label>
        <label>{ui('نهاية الموسيقى')} <output dir="ltr">{end.toFixed(1)} s</output>
          <input type="range" dir="ltr" min={Math.min(duration,mix.start+.2)} max={duration} step=".1" value={end} disabled={busy||duration<.2}
            onChange={event=>setMix(value=>({...value,end:Number(event.target.value)}))}/></label>
        {[[ 'volume','مستوى الموسيقى'],['original','الصوت الأصلي']].map(([key,label])=><label key={key}>{ui(label)}
          <output dir="ltr">{Math.round(mix[key]*100)}%</output>
          <input type="range" dir="ltr" min={0} max={1} step=".05" value={mix[key]} disabled={busy}
            onChange={event=>setMix(value=>({...value,[key]:Number(event.target.value)}))}/></label>)}
      </section>
    </>}
    {!!error&&<p role="alert" className="filter-status">{ui(error)}</p>}
    <button type="button" className="filter-button filter-confirm" disabled={!sources||!valid||busy}
      onClick={apply}>{ui(busy?'جارٍ تجهيز المقطع…':'تطبيق مزج الموسيقى')}</button>
  </main>;
}

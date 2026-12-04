import React,{useEffect,useRef,useState} from 'react';
import {ui,interfaceLocale} from './interface-language.mjs';
import {musicStarters} from './music-starters.mjs';
import './music-library.css';

const bundled=musicStarters.map(track=>({...track,url:'/clipi-music/'+track.id+'.wav'}));
const maxBytes=12*1024*1024;

export function MusicLibrary({request,getToken,onClose,onChoose,onStop,onVolume,initial,live=false}){
  const [tracks,setTracks]=useState([]),[owner,setOwner]=useState(false),[storage,setStorage]=useState(false);
  const [choice,setChoice]=useState(initial),[source,setSource]=useState(initial?.file?'device':'catalog');
  const [volume,setVolume]=useState(initial?.volume??.4),[original,setOriginal]=useState(initial?.original??.7),[start,setStart]=useState(initial?.start||0);
  const [duration,setDuration]=useState(0),[error,setError]=useState(''),[uploading,setUploading]=useState(false),[saving,setSaving]=useState(false),[title,setTitle]=useState('');
  const [file,setFile]=useState(null),[previewUrl,setPreviewUrl]=useState('');
  const [query,setQuery]=useState(''),[playing,setPlaying]=useState(false),[position,setPosition]=useState(0);
  const audio=useRef(null);
  useEffect(()=>{
    let current=true;
    request('/account-number',{op:'musicList'}).then(result=>{
      if(!current)return;
      setTracks(result.tracks||[]);setOwner(result.owner);setStorage(result.storage);
    }).catch(()=>{});
    return()=>{current=false;};
  },[]);
  useEffect(()=>{
    setDuration(0);
    setPosition(0);
    const url=choice?.file?URL.createObjectURL(choice.file):choice?.url;
    setPreviewUrl(url||'');
    return()=>{if(choice?.file)URL.revokeObjectURL(url)};
  },[choice]);
  useEffect(()=>{if(audio.current)audio.current.volume=volume},[volume,previewUrl]);
  const label=track=>track.english&&interfaceLocale()!=='ar'?track.english:track.title;
  function pick(track){audio.current?.pause();setChoice(track);setStart(0);setError('');}
  function previewTrack(track){
    const player=audio.current;
    if(choice?.id===track.id&&!player.paused){player.pause();return;}
    if(choice?.id!==track.id){
      pick(track);
      if(player.getAttribute('src')!==track.url)player.setAttribute('src',track.url);
    }
    player.volume=volume;
    void player.play().catch(()=>setError('تعذّر تشغيل معاينة الصوت'));
  }
  function togglePreview(){
    const player=audio.current;
    if(player.paused)void player.play().catch(()=>setError('تعذّر تشغيل معاينة الصوت'));
    else player.pause();
  }
  function pickFile(event,publicFile){
    const selected=event.target.files[0];
    event.target.value='';
    if(!selected)return;
    if(!selected.size||selected.size>maxBytes){setError('اختر ملفًا صوتيًا حتى ١٢ ميغابايت');return;}
    if(publicFile){setFile(selected);return;}
    pick({file:selected,title:selected.name});
  }
  async function add(){
    if(!file||!title.trim()||saving)return;
    setSaving(true);setError('');
    try{
      const id=crypto.randomUUID();
      const response=await fetch('/music-library/audio/'+id,{method:'PUT',headers:{
        Authorization:'Bearer '+await getToken(),'X-Music-Title':encodeURIComponent(title.trim()),'Content-Type':'application/octet-stream'
      },body:file});
      if(!response.ok)throw Error((await response.json()).error);
      setTracks(old=>[{id,title:title.trim()},...old]);setUploading(false);setFile(null);setTitle('');setSource('catalog');
    }catch(e){setError(e.message||'تعذّرت إضافة الأغنية')}
    finally{setSaving(false)}
  }
  async function apply(){
    if(!choice||saving||!duration)return;
    setSaving(true);setError('');
    audio.current?.pause();
    try{await onChoose({...choice,volume,original,start});onClose()}
    catch(e){setError(e.message||'تعذّر تجهيز الصوت')}
    finally{setSaving(false)}
  }
  const results=[...tracks.map(t=>({...t,url:'/music-library/audio/'+t.id})),...bundled]
    .filter(track=>live||[track.title,track.english].some(name=>name?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  return <div className="clipi-music-backdrop"><section role="dialog" aria-modal="true" aria-label={ui('مكتبة الأغاني')} className={'clipi-music-panel'+(live?'':' clipi-music-editor')} dir="auto">
    <header><strong>{ui('مكتبة الأغاني')}</strong><button disabled={saving} aria-label={ui('إغلاق')} onClick={onClose}>×</button></header>
    <nav>
      <button aria-pressed={source==='catalog'} onClick={()=>setSource('catalog')}>{ui('مكتبة كليبي')}</button>
      <button aria-pressed={source==='device'} onClick={()=>setSource('device')}>{ui('من جهازي')}</button>
    </nav>
    {source==='catalog'?<>
      {!live&&<input className="music-search" type="search" aria-label={ui('ابحث عن صوت')} placeholder={ui('ابحث عن صوت')} value={query} onChange={event=>setQuery(event.target.value)}/>}
      <ul>{results.map(track=><li key={track.id}>
        {!live&&<button type="button" className="music-row-play" aria-label={ui(playing&&choice?.id===track.id?'إيقاف المعاينة':'معاينة الصوت')+' · '+label(track)}
          onClick={()=>previewTrack(track)}>{playing&&choice?.id===track.id?'Ⅱ':'▶'}</button>}
        <button type="button" aria-pressed={choice?.id===track.id} onClick={()=>{if(choice?.id!==track.id)pick(track);}}>{label(track)}</button>
      </li>)}</ul>
      {!results.length&&<p className="music-empty">{ui('لا توجد أصوات مطابقة')}</p>}
    </>:
      <label>{ui('اختر ملفًا صوتيًا')} <input type="file" accept="audio/*,.m4a,.mp3,.wav" onChange={e=>pickFile(e,false)}/></label>}
    <audio ref={audio} hidden={!live||!choice} controls={live} preload="metadata" src={previewUrl||undefined}
      onLoadedMetadata={e=>{setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0);e.currentTarget.currentTime=start;}}
      onTimeUpdate={event=>{if(!live)setPosition(event.currentTarget.currentTime);}}
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}
      onError={()=>{setDuration(0);setError('تعذّرت قراءة الملف الصوتي')}}/>
    {choice&&<div className="clipi-music-preview">
      <strong dir="auto">{label(choice)}</strong>
      {!live&&<div className="music-preview-transport">
        <button type="button" disabled={!duration} onClick={togglePreview} aria-label={ui(playing?'إيقاف المعاينة':'معاينة الصوت')}>{playing?'Ⅱ':'▶'}</button>
        <progress value={Math.min(position,duration)} max={duration||1} aria-label={ui('معاينة الصوت')}/>
        <bdi>{Math.floor(position)} / {Math.floor(duration)}s</bdi>
      </div>}
      <label>{ui('صوت الأغنية')}<input type="range" min="0" max="1" step=".05" value={volume} onChange={e=>{
        const value=Number(e.target.value);setVolume(value);if(initial&&choice&&(choice.id?choice.id===initial.id:choice.file===initial.file))onVolume?.(value);
      }}/></label>
      {!live&&<label>{ui('الصوت الأصلي')}<input type="range" min="0" max="1" step=".05" value={original} onChange={e=>setOriginal(Number(e.target.value))}/></label>}
      {!live&&<label>{ui('بداية الأغنية')} <bdi>{start}s</bdi><input type="range" min="0" max={Math.max(0,Math.floor(duration-.01))} step="1" value={start}
        onChange={e=>{const value=Number(e.target.value);setStart(value);if(audio.current)audio.current.currentTime=value}}/></label>}
      <button className="music-primary" disabled={saving||!duration} onClick={apply}>{ui(saving?'جارٍ تجهيز الصوت':live?'تشغيل في البث':'دمج مع المقطع')}</button>
    </div>}
    {initial&&onStop&&<button disabled={saving} onClick={()=>{onStop();onClose()}}>{ui('إيقاف الأغنية')}</button>}
    {owner&&storage&&getToken&&<div className="clipi-music-owner">
      <button onClick={()=>setUploading(!uploading)}>{ui('إضافة أغنية للمكتبة')}</button>
      {uploading&&<><label>{ui('اسم الأغنية')} <input value={title} onChange={e=>setTitle(e.target.value)} maxLength={80}/></label>
        <input aria-label={ui('اختر ملفًا صوتيًا')} type="file" accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4" onChange={e=>pickFile(e,true)}/>
        <button disabled={!file||!title.trim()||saving} onClick={add}>{ui('حفظ في مكتبة كليبي')}</button></>}
    </div>}
    {error&&<p role="alert">{ui(error)}</p>}
  </section></div>;
}

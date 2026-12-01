import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {MusicLibrary} from './MusicLibrary';
import {ui} from './interface-language.mjs';

export default function LiveRoomMusic({anchor,participant,trackSource,request,getToken,available}){
  const [open,setOpen]=useState(false),[current,setCurrent]=useState(null);
  const session=useRef(null),mounted=useRef(true),attempt=useRef(0);
  function release(value){
    if(!value)return;
    if(value.source){value.source.onended=null;try{value.source.stop()}catch{}}
    if(value.track){value.track.stop();if(value.published)void participant.unpublishTrack(value.track).catch(()=>{});}
    void value.context.close().catch(()=>{});
  }
  function stop(notify=true){
    attempt.current++;
    const value=session.current;session.current=null;release(value);
    if(mounted.current&&notify)setCurrent(null);
  }
  useEffect(()=>{
    mounted.current=true;
    return()=>{mounted.current=false;stop(false)};
  },[participant]);
  useEffect(()=>{if(!available){stop();setOpen(false)}},[available]);
  async function play(choice){
    stop();
    const sequence=attempt.current;
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)throw Error('تعذّر تجهيز الصوت');
    const context=new Context(),destination=context.createMediaStreamDestination();
    const gain=context.createGain(),value={context,gain,track:destination.stream.getAudioTracks()[0]};
    session.current=value;
    try{
      await context.resume();
      const response=choice.file?null:await fetch(choice.url);
      if(response&&!response.ok)throw Error('تعذّر تحميل الأغنية');
      const buffer=await context.decodeAudioData(await (response||choice.file).arrayBuffer());
      if(sequence!==attempt.current)return;
      gain.gain.value=choice.volume;gain.connect(destination);
      const source=context.createBufferSource();value.source=source;source.buffer=buffer;source.connect(gain);
      await participant.publishTrack(value.track,{name:'clipi-room-music',source:trackSource,forceStereo:true});
      value.published=true;
      if(sequence!==attempt.current){release(value);return;}
      source.onended=()=>stop();
      source.start();
      setCurrent(choice);
    }catch(e){
      if(sequence!==attempt.current)return;
      stop();throw Error(e.message||'تعذّر تشغيل الموسيقى في البث');
    }
  }
  if(!available||!anchor)return null;
  return <>
    {createPortal(<button type="button" className="clipi-live-music" aria-label={ui('مكتبة الأغاني')} aria-pressed={!!current}
      onClick={()=>setOpen(true)}>♫</button>,anchor)}
    {open&&createPortal(<MusicLibrary live request={request} getToken={getToken} initial={current}
      onClose={()=>setOpen(false)} onChoose={play} onStop={()=>stop()} onVolume={volume=>{
        if(session.current)session.current.gain.gain.value=volume;
        setCurrent(old=>old?{...old,volume}:null);
      }}/>,document.body)}
  </>;
}

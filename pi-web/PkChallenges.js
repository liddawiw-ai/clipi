import React,{useEffect,useRef,useState} from 'react';
import {RoomAction} from './RoomControls';
import PkHostPicker from './PkHostPicker';
import {ui} from './interface-language.mjs';

export default function PkChallenges({act,uid,count=0,activePk,onOpenChange}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState('');
 const anchor=useRef(null),action=useRef(act),lock=useRef(false),revision=useRef(0),alive=useRef(true);
 const portraits=useRef(new Map());
 function withPortraits(rows){
  return rows?.map(person=>{
   const id=person.uid||person.fromUid;
   if(person.avatar!=null)portraits.current.set(id,person.avatar);
   return {...person,avatar:portraits.current.get(id)};
  });
 }
 const lastStarted=useRef(activePk?.id);
 action.current=act;
 function started(id){
  if(id&&id!==lastStarted.current){lastStarted.current=id;setOpen(false);}
 }
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;revision.current++}},[]);
 useEffect(()=>{started(activePk?.id)},[activePk?.id]);
 useEffect(()=>{
  onOpenChange?.(open);
  return ()=>onOpenChange?.(false);
 },[open,onOpenChange]);
 async function command(op,extra={}){
  if(lock.current)return;
  const read=op==='pkList',seq=++revision.current;
  if(!read){lock.current=true;setBusy(true);}
  try{
   const next=await action.current(op,{...extra,picker:true,series:true,query,knownAvatars:[...portraits.current.keys()].slice(-256)});
   if(!alive.current||(read&&seq!==revision.current)||!next)return;
   const hosts=withPortraits(next.hosts),incoming=withPortraits(next.incoming);
   setData(old=>({...next,incoming,hosts:hosts??old?.hosts??[]}));setError('');
   if(next.challenge?.state==='active')started(next.challenge.id);
  }catch(e){if(alive.current&&(!read||seq===revision.current))setError(e.message||ui('تعذّر الاتصال'))}
  finally{if(!read){lock.current=false;if(alive.current)setBusy(false);}}
 }
 useEffect(()=>{
  if(!open)return;
  let stopped=false,timer;
  async function poll(){await command('pkList');if(!stopped)timer=setTimeout(poll,3500);}
  timer=setTimeout(poll,query?220:0);return()=>{stopped=true;revision.current++;clearTimeout(timer);};
 },[open,count,query]);
 const close=()=>setOpen(false);
 return <span className="pk-anchor" ref={anchor}>
  <RoomAction icon="PK" label="PK" active={open} onPress={()=>{portraits.current.clear();setError('');setData(null);setQuery('');setOpen(!open)}}/>
  {count>0&&<span className="pk-count" role="status">{count}</span>}
  {open&&<PkHostPicker anchor={anchor} close={close} hosts={data?.hosts||[]} incoming={data?.incoming||[]}
    {...{command,busy,error,uid,query,setQuery}} serverTime={data?.serverTime??activePk?.serverTime} ready={!!data} challenge={data?data.challenge:activePk}/>}
 </span>;
}

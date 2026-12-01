import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {View,Text,Modal,ScrollView,TouchableOpacity} from 'react-native';
import PkAutoSearch from './PkAutoSearch';
import {ui} from './interface-language.mjs';
const action={backgroundColor:'#155f57',borderRadius:10,padding:10,marginVertical:3};
export default function PkChallenges({act,uid,open,onOpen,onClose,invitationId,activePk}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[seconds,setSeconds]=useState(0);
 const current=useRef({act,onOpen,onClose});current.current={act,onOpen,onClose};
 const lock=useRef(false),mounted=useRef(false),lastInvite=useRef(null);
 const lastStarted=useRef(null),listRevision=useRef(0);
 const [searching,setSearching]=useState(false);
 function dismissAtStart(id){
  if(!id||id===lastStarted.current)return;
  lastStarted.current=id;setSearching(false);
  current.current.onClose();
 }
 useLayoutEffect(()=>{
  if(!activePk||lastStarted.current===activePk.id)return;
  setData({challenge:activePk,serverTime:activePk.serverTime});
  dismissAtStart(activePk.id);
 },[activePk]);
 async function command(op,extra={}){
  if(lock.current)return;
  const reading=op==='pkList';
  const revision=++listRevision.current;
  if(!reading){lock.current=true;setBusy(true);}
  const relevant=()=>mounted.current&&(!reading||revision===listRevision.current);
  try{
   const next=await current.current.act(op,extra);
   if(!relevant())return;
   const challenge=next?.challenge;
   if(challenge?.state==='pending'&&challenge.id===lastStarted.current)return;
   if(challenge?.state==='active')dismissAtStart(challenge.id);
   if(challenge?.state==='pending'&&challenge.toUid===uid)setSearching(false);
   setData(next);setError('');
  }
  catch(e){if(relevant())setError(e.message||ui('تعذّر الاتصال'));}
  finally{if(!reading){lock.current=false;if(mounted.current)setBusy(false);}}
 }
 useEffect(()=>{
  mounted.current=true;
  return()=>{mounted.current=false;};
 },[]);
 useEffect(()=>{
  if(!open){setSearching(false);return}
  let stopped=false,timer;
  async function poll(){await command(searching?'pkAuto':'pkList');if(!stopped)timer=setTimeout(poll,3500);}
  void poll();return()=>{stopped=true;listRevision.current++;clearTimeout(timer);};
 },[open,searching]);
 const challenge=data?.challenge,incoming=challenge?.state==='pending'&&challenge.toUid===uid;
 useEffect(()=>{
  if(!invitationId||lastInvite.current===invitationId||lastStarted.current===invitationId)return;
  lastInvite.current=invitationId;
  setData(previous=>previous?.challenge?.id===invitationId?previous:null);
  setError('');current.current.onOpen();
 },[invitationId]);
 useEffect(()=>{
  if(!open||!challenge||!data)return;
  const deadline=Date.now()+Math.max(0,challenge.expires-data.serverTime)*1000;
  const tick=()=>setSeconds(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
  tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);
 },[open,challenge?.id,challenge?.expires,data?.serverTime]);
 function button(label,press){return <TouchableOpacity disabled={busy} style={[action,busy&&{opacity:.5}]} onPress={press}><Text style={{color:'#fff',textAlign:'center',fontWeight:'700'}}>{label}</Text></TouchableOpacity>;}
 if(!open)return null;
 return <Modal transparent visible animationType="fade" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:16}}>
   <View style={{backgroundColor:'#F7F9F4',padding:16,borderRadius:18,maxHeight:'75%'}}>
    <Text style={{fontSize:24,fontWeight:'800',color:'#173e38'}}>PK</Text>
    {!!error&&<Text style={{color:'#a32232'}}>{error}</Text>}
    <ScrollView keyboardShouldPersistTaps="handled">
     {(!challenge||searching)&&<PkAutoSearch searching={searching} busy={busy} pending={!!challenge}
       onStart={()=>setSearching(true)} onStop={()=>{
         setSearching(false);
         if(challenge?.state==='pending'&&challenge.fromUid===uid)void command('pkEnd',{id:challenge.id,pendingOnly:true});
       }}/>}
     {challenge?<View>
       <Text style={{color:'#173e38',fontWeight:'700'}}>{challenge.state==='active'?ui('تم قبول طلب التحدي'):incoming?ui('طلب تحدي جديد'):ui('بانتظار قبول الدعوة')} · {seconds}s</Text>
       {incoming?<>{button(ui('قبول'),()=>command('pkAccept',{id:challenge.id}))}{button(ui('رفض'),()=>command('pkReject',{id:challenge.id}))}</>:!searching&&button(ui('إنهاء'),()=>command('pkEnd',{id:challenge.id}))}
     </View>:!searching&&<View><Text style={{color:'#173e38'}}>{ui('المضيفون المتصلون')}</Text>
      {!data?.hosts?.length&&<Text style={{color:'#425b58'}}>{ui('لا يوجد مضيفون متاحون')}</Text>}
      {(data?.hosts||[]).map(h=><View key={h.room} style={{padding:6}}><Text style={{color:'#173e38'}}>{h.name} {h.title?'· '+h.title:''}</Text>{button(ui('دعوة')+' PK',()=>command('pkInvite',{targetRoom:h.room}))}</View>)}
     </View>}
    </ScrollView>{button(ui('إغلاق'),onClose)}
   </View>
  </View>
 </Modal>;
}

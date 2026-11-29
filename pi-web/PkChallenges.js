import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Modal,ScrollView,TouchableOpacity} from 'react-native';
import {ui} from './interface-language.mjs';
const action={backgroundColor:'#155f57',borderRadius:10,padding:10,marginVertical:3};
export default function PkChallenges({act,uid,open,onOpen,onClose,invitationId}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[seconds,setSeconds]=useState(0);
 const current=useRef({act,onOpen});current.current={act,onOpen};
 const lock=useRef(false),mounted=useRef(false),lastInvite=useRef(null);
 async function command(op,extra={}){
  if(lock.current)return;lock.current=true;setBusy(true);
  try{const next=await current.current.act(op,extra);if(mounted.current){setData(next);setError('');}}
  catch(e){if(mounted.current)setError(e.message||ui('تعذّر الاتصال'));}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 useEffect(()=>{
  mounted.current=true;
  return()=>{mounted.current=false;};
 },[]);
 useEffect(()=>{
  if(!open)return;
  let stopped=false,timer;
  async function poll(){await command('pkList');if(!stopped)timer=setTimeout(poll,3500);}
  void poll();return()=>{stopped=true;clearTimeout(timer);};
 },[open]);
 const challenge=data?.challenge,incoming=challenge?.state==='pending'&&challenge.toUid===uid;
 useEffect(()=>{if(invitationId&&lastInvite.current!==invitationId){lastInvite.current=invitationId;current.current.onOpen();}},[invitationId]);
 useEffect(()=>{
  if(!open||!challenge||!data)return;
  const deadline=Date.now()+Math.max(0,challenge.expires-data.serverTime)*1000;
  const tick=()=>setSeconds(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
  tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);
 },[open,challenge?.id,challenge?.expires,data?.serverTime]);
 function button(label,press){return <TouchableOpacity disabled={busy} style={[action,busy&&{opacity:.5}]} onPress={press}><Text style={{color:'#fff',textAlign:'center',fontWeight:'700'}}>{label}</Text></TouchableOpacity>;}
 return <Modal transparent visible={open} animationType="fade" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:16}}>
   <View style={{backgroundColor:'#F7F9F4',padding:16,borderRadius:18,maxHeight:'75%'}}>
    <Text style={{fontSize:24,fontWeight:'800',color:'#173e38'}}>PK</Text>
    {!!error&&<Text style={{color:'#a32232'}}>{error}</Text>}
    <ScrollView keyboardShouldPersistTaps="handled">
     {challenge?<View>
       <Text style={{color:'#173e38',fontWeight:'700'}}>{challenge.state==='active'?ui('تم قبول طلب التحدي'):incoming?ui('طلب تحدي جديد'):ui('بانتظار قبول الدعوة')} · {seconds}s</Text>
       {challenge.state==='active'&&<Text style={{color:'#425b58'}}> {ui('ربط بث المضيفين والنتائج غير متاح في هذه المرحلة')}</Text>}
       {incoming?<>{button(ui('قبول'),()=>command('pkAccept',{id:challenge.id}))}{button(ui('رفض'),()=>command('pkReject',{id:challenge.id}))}</>:button(ui('إنهاء'),()=>command('pkEnd',{id:challenge.id}))}
     </View>:<View><Text style={{color:'#173e38'}}>{ui('المضيفون المتصلون')}</Text>
      {!data?.hosts?.length&&<Text style={{color:'#425b58'}}>{ui('لا يوجد مضيفون متاحون')}</Text>}
      {(data?.hosts||[]).map(h=><View key={h.room} style={{padding:6}}><Text style={{color:'#173e38'}}>{h.name} {h.title?'· '+h.title:''}</Text>{button(ui('دعوة')+' PK',()=>command('pkInvite',{targetRoom:h.room}))}</View>)}
     </View>}
    </ScrollView>{button(ui('إغلاق'),onClose)}
   </View>
  </View>
 </Modal>;
}

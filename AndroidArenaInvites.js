import React,{useEffect,useRef,useState} from 'react';
import {View,AppState} from 'react-native';
import {Text,Pressable} from './ControlSurface';
import auth from '@react-native-firebase/auth';
import {ui} from './interface-language.mjs';
import {arcadeAppCheckToken} from './EarningsWalletScreen';
import {androidArcadeAvailable} from './AndroidArcade';
export default function AndroidArenaInvites({uid,request,onJoin,blocked=[]}){
 const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[issue,setIssue]=useState(false);
 const handled=useRef(new Set()),alive=useRef(true),lock=useRef(false);
 const valid=()=>alive.current&&auth().currentUser?.uid===uid;
 const ask=async(op,fields={})=>{
  const token=await arcadeAppCheckToken();
  if(!valid())throw Error('ARENA_SESSION');
  return request('/account-number',{op,accountUid:uid,...fields},undefined,token);
 };
 useEffect(()=>{
  alive.current=true;if(!androidArcadeAvailable())return ()=>{alive.current=false};
  let timer;async function poll(){
   try{if(AppState.currentState==='active'){const r=await ask('androidArenaInviteInbox');if(valid())setItems(Array.isArray(r.invites)?r.invites:[])}}catch{}
   if(valid())timer=setTimeout(poll,20000);
  }
  void poll();return()=>{alive.current=false;clearTimeout(timer)};
 },[uid,request]);
 const invite=items.find(i=>i.room&&i.round&&!blocked.includes(i.sender)&&!handled.current.has(i.round));
 async function reply(join){
  if(lock.current||!invite||!valid())return;lock.current=true;setBusy(true);setIssue(false);
  try{
   if(join)await onJoin(invite.room,invite.round);
   if(!valid())return;
   await ask('androidArenaInviteDismiss',{room:invite.room,round:invite.round});handled.current.add(invite.round);
   if(valid())setItems(v=>v.filter(i=>i.round!==invite.round));
  }catch{if(valid())setIssue(true)}finally{lock.current=false;if(valid())setBusy(false)}
 }
 if(!invite)return null;
 return <View style={{position:'absolute',left:12,right:12,bottom:86,padding:14,borderRadius:14,backgroundColor:'#122535',borderWidth:1,borderColor:'#d6b562',elevation:8,zIndex:41}}>
  <Text style={{color:'#fff5d8',fontWeight:'700'}}>{ui('دعوة صديق')} · {String(invite.name||'Clipi')} · {ui('ساحة كليبي')}</Text>
  {issue&&<Text style={{color:'#f7aa91'}}>{ui('تعذر الاتصال بالساحة، نحاول مجددًا')}</Text>}
  <View style={{flexDirection:'row',gap:18}}><Pressable disabled={busy} onPress={()=>void reply(true)}><Text style={{color:'#9be9c8',padding:10}}>{ui('انضم')}</Text></Pressable><Pressable disabled={busy} onPress={()=>void reply(false)}><Text style={{color:'#fff',padding:10}}>{ui('إلغاء')}</Text></Pressable></View>
 </View>
}

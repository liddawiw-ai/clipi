import React,{useEffect,useRef,useState} from 'react';
import {Modal,Platform,View} from 'react-native';
import {Text,Pressable} from './ControlSurface';
import {requireNativeViewManager,requireOptionalNativeModule} from 'expo-modules-core';
import {randomUUID} from 'expo-crypto';
import auth from '@react-native-firebase/auth';
import {interfaceLocale,ui} from './interface-language.mjs';
import {arcadeAppCheckToken} from './EarningsWalletScreen';
import {progressPayload,arenaPayload,safeGameAccount} from './android-arcade/bridge-contract.mjs';
let ArcadeView=null;
if(Platform.OS==='android'){try{if(requireOptionalNativeModule('ClipiArcade'))ArcadeView=requireNativeViewManager('ClipiArcade')}catch{}}
export const androidArcadeAvailable=()=>!!ArcadeView;
export default function AndroidArcade({game,uid,name,request,onClose,roomId=null,roomSession=null,isHost=false,roomState=null,voiceControl=null}){
 const [sessionId]=useState(()=>randomUUID()),[response,setResponse]=useState(''),[failed,setFailed]=useState(false);
 const current=useRef(true),queue=useRef(Promise.resolve());
 useEffect(()=>{current.current=true;return()=>{current.current=false}},[]);
 const same=()=>current.current&&safeGameAccount(uid)&&auth().currentUser?.uid===uid;
 const [session]=useState(()=>JSON.stringify({game,sessionId,uid,name:String(name||'Clipi').slice(0,60),language:interfaceLocale(),...(roomId?{roomId,isHost}: {})}));
 function receive({nativeEvent:e}){
  if(e.sessionId!==sessionId||!same())return;
  queue.current=queue.current.catch(()=>{}).then(async()=>{
   if(!same())return;let value,ok=false;
   try{
    const raw=JSON.parse(e.payload);
    const payload=game==='arena'?arenaPayload(e.op,raw,!!roomId):progressPayload(e.op,raw);
    if((payload.kind==='guardian'&&game!=='guardian')||(payload.kind==='rally'&&game!=='rally'))throw Error('ARCADE_INVALID');
    const token=await arcadeAppCheckToken();
    if(!same())return;
    value=await request(roomId?'/room-control':'/account-number',roomId?{...payload,roomId,session:roomSession}:{...payload,accountUid:uid},undefined,token);
    if(game!=='arena'&&!Number.isSafeInteger(value?.nextStage))throw Error('ARCADE_INVALID');
    ok=true;
   }catch{value={code:'ARCADE_RETRY'}}
   if(same())setResponse(JSON.stringify({sessionId,id:e.id,ok,value}));
  });
 }
 return <Modal visible onRequestClose={onClose} animationType="fade" statusBarTranslucent>
  {roomId&&voiceControl&&<View style={{height:35,backgroundColor:'#142535',flexDirection:'row',justifyContent:'flex-end',alignItems:'center'}}><Pressable accessibilityRole="button" disabled={voiceControl.disabled} onPress={voiceControl.toggle}><Text style={{color:'#fff',paddingHorizontal:14}}>{voiceControl.on?'🎙 '+ui('كتم الميكروفون'):'🔇 '+ui('تشغيل الميكروفون')}</Text></Pressable></View>}
  {ArcadeView&&!failed?<ArcadeView style={{flex:1}} session={session} response={response} roomState={JSON.stringify({sessionId,arenaEnabled:roomState?.arenaEnabled===true,arena:roomState?.arena??null})} onArcadeRequest={receive} onArcadeClose={({nativeEvent:e})=>{if(e.sessionId===sessionId)onClose()}} onArcadeError={({nativeEvent:e})=>{if(e.sessionId===sessionId)setFailed(true)}}/>:<View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#101a29'}}><Text style={{color:'white'}}>{ui('تعذر تشغيل اللعبة')}</Text><Pressable onPress={onClose}><Text style={{color:'white',padding:20}}>{ui('العودة')}</Text></Pressable></View>}
 </Modal>
}

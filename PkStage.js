import React,{useEffect,useRef,useState} from 'react';
import {AppState,StyleSheet,View,Text,TouchableOpacity} from 'react-native';

import {ui} from './interface-language.mjs';
const selective={autoSubscribe:false};
function OpponentTracks({uid,muted,runtime}){
 const {useTracks,Track,isTrackReference,VideoTrack}=runtime;
 const tracks=useTracks([Track.Source.Camera,Track.Source.Microphone],{onlySubscribed:false});
 const publication=source=>tracks.find(t=>t.source===source&&t.participant.identity===uid&&isTrackReference(t));
 const camera=publication(Track.Source.Camera),microphone=publication(Track.Source.Microphone);
 const cameraPub=camera?.publication,micPub=microphone?.publication;
 useEffect(()=>{
  if(!cameraPub)return;
  cameraPub.setSubscribed(true);return()=>cameraPub.setSubscribed(false);
 },[cameraPub]);
 useEffect(()=>{
  if(!micPub||muted)return;
  micPub.setSubscribed(true);return()=>micPub.setSubscribed(false);
 },[micPub,muted]);
 return camera&&cameraPub.track?<VideoTrack trackRef={camera} style={StyleSheet.absoluteFillObject}/>:<Text style={{color:'#fff',textAlign:'center',padding:20}}>{ui('كاميرا المضيف مغلقة')}</Text>;
}
export function PkOpponent({pk,request,roomId,session,blocked,speakerMuted,runtime}){
 const {LiveKitRoom}=runtime;
 const [credentials,setCredentials]=useState(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const other=pk.fromRoom===roomId?pk.toUid:pk.fromUid;
 const hidden=blocked.includes(other);
 const retry=()=>{setFailed(false);setCredentials(null);setAttempt(n=>n+1);};
 useEffect(()=>{
  if(hidden)return;
  let active=true;const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  setCredentials(null);setFailed(false);
  request('/room-control',{op:'pkMedia',roomId,session,id:pk.id},controller.signal).then(v=>{if(active)setCredentials(v)}).catch(()=>{if(active)setFailed(true)}).finally(()=>clearTimeout(timeout));
  return()=>{active=false;clearTimeout(timeout);controller.abort()};
 },[pk.id,roomId,session,hidden,attempt]);
 useEffect(()=>{
  if(!failed||hidden||attempt>=3)return;
  const timer=setTimeout(retry,1500*(attempt+1));return()=>clearTimeout(timer);
 },[failed,hidden,attempt]);
 if(hidden||failed||!credentials)return <View style={{flex:1,backgroundColor:'#182d32',justifyContent:'center'}}><Text style={{color:'#fff',textAlign:'center'}}>{hidden?ui('غير متاح'):failed?ui('تعذّر الاتصال'):ui('يتم الاتصال')}</Text>
  {failed&&!hidden&&<TouchableOpacity accessibilityRole="button" onPress={retry}><Text style={{color:'#fff',textAlign:'center',padding:10}}>{ui('إعادة الاتصال')}</Text></TouchableOpacity>}</View>;
 return <View style={{flex:1,overflow:'hidden',backgroundColor:'#182d32'}}><LiveKitRoom serverUrl={credentials.serverUrl} token={credentials.token} connect audio={false} video={false} connectOptions={selective} speakerMuted={speakerMuted} onError={()=>setFailed(true)} onDisconnected={()=>setFailed(true)}><OpponentTracks runtime={runtime} uid={credentials.uid} muted={speakerMuted}/></LiveKitRoom></View>;
}
export function useActivePk(pk){
 const [ended,setEnded]=useState(null);
 const deadline=useRef(null);
 useEffect(()=>{
  if(pk?.state!=='active')return;
  const end=Date.now()+Math.max(0,pk.expires-pk.serverTime)*1000;
  const key=pk.id+':'+pk.expires;
  if(deadline.current?.key!==key)deadline.current={key,end};
  const expire=()=>{if(Date.now()>=deadline.current.end)setEnded(key);};
  const timer=setTimeout(expire,Math.max(0,deadline.current.end-Date.now()));
  const subscription=AppState.addEventListener('change',expire);
  return()=>{clearTimeout(timer);subscription.remove();};
 },[pk?.id,pk?.expires,pk?.serverTime,pk?.state]);
 return pk?.state==='active'&&pk.expires>pk.serverTime&&ended!==pk.id+':'+pk.expires?pk:null;
}
export function PkScore({pk,roomId}){
 const [remaining,setRemaining]=useState(0);
 useEffect(()=>{const end=Date.now()+Math.max(0,pk.expires-pk.serverTime)*1000;const tick=()=>setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000)));tick();const t=setInterval(tick,250);return()=>clearInterval(t)},[pk.id,pk.expires,pk.serverTime]);
 const fromLeft=roomId===pk.fromRoom;
 const a=Number(fromLeft?pk.first:pk.second)||0,b=Number(fromLeft?pk.second:pk.first)||0;
 const first=fromLeft?pk.firstName:pk.secondName,second=fromLeft?pk.secondName:pk.firstName;
 const left=a+b?100*a/(a+b):50;
 return <View pointerEvents="none" style={{backgroundColor:'#151d2e',padding:5}}>
  <View style={{height:6,backgroundColor:'#dc3459'}}><View style={{width:left+'%',height:6,backgroundColor:'#2587ec'}}/></View>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
  <Text numberOfLines={1} style={{flex:1,color:'#8dcaff'}}>{first} · {a}</Text>
  <Text style={{color:'white'}}>PK · {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</Text>
  <Text numberOfLines={1} style={{flex:1,color:'#ff9ca7',textAlign:'right'}}>{b} · {second}</Text></View></View>;
}

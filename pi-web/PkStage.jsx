import React,{useEffect,useState} from 'react';
import {View,Text} from 'react-native';
import {LiveKitRoom,useTracks,Track,isTrackReference,VideoTrack} from './media';
import {ui} from './interface-language.mjs';
const cameraOnly={autoSubscribe:false};
function RemoteCamera({uid}){
 const tracks=useTracks([Track.Source.Camera],{onlySubscribed:false});
 const camera=tracks.find(t=>t.participant.identity===uid&&isTrackReference(t));
 const publication=camera?.publication;
 useEffect(()=>{
  if(!publication)return;
  publication.setSubscribed(true);
  return()=>publication.setSubscribed(false);
 },[publication]);
 return camera&&publication.track?<VideoTrack trackRef={camera}/>:<Text style={{color:'#fff',textAlign:'center',padding:20}}>{ui('كاميرا المضيف مغلقة')}</Text>;
}
export function PkOpponent({pk,request,roomId,session,blocked,speakerMuted}){
 const [credentials,setCredentials]=useState(null),[failed,setFailed]=useState(false);
 const other=pk.fromRoom===roomId?pk.toUid:pk.fromUid;
 const hidden=blocked.includes(other);
 useEffect(()=>{
  if(hidden)return;
  let active=true;const controller=new AbortController();
  setCredentials(null);setFailed(false);
  request('/room-control',{op:'pkMedia',roomId,session,id:pk.id},controller.signal).then(v=>{if(active)setCredentials(v)}).catch(()=>{if(active)setFailed(true)});
  return()=>{active=false;controller.abort()};
 },[pk.id,roomId,session,hidden]);
 if(hidden||failed||!credentials)return <View style={{flex:1,backgroundColor:'#182d32',justifyContent:'center'}}><Text style={{color:'#fff',textAlign:'center'}}>{hidden?ui('غير متاح'):failed?ui('تعذّر الاتصال'):ui('يتم الاتصال')}</Text></View>;
 return <View style={{flex:1,overflow:'hidden',backgroundColor:'#182d32'}}><LiveKitRoom serverUrl={credentials.serverUrl} token={credentials.token} connect audio={false} video={false} connectOptions={cameraOnly} renderAudio={false}><RemoteCamera uid={credentials.uid}/></LiveKitRoom></View>;
}
export function PkScore({pk}){
 const [remaining,setRemaining]=useState(0);
 useEffect(()=>{const end=Date.now()+Math.max(0,pk.expires-pk.serverTime)*1000;const tick=()=>setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000)));tick();const t=setInterval(tick,250);return()=>clearInterval(t)},[pk.id,pk.expires,pk.serverTime]);
 const a=Number(pk.first)||0,b=Number(pk.second)||0,total=a+b;
 const left=total?100*a/total:50;
 return <View pointerEvents="none" style={{backgroundColor:'#151d2ee8',padding:8,borderRadius:12,marginHorizontal:10}}>
  <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text numberOfLines={1} style={{color:'#8dcaff',flex:1,fontWeight:'700'}}>{pk.firstName||'1'} · {a}</Text><Text style={{color:'#fff',fontWeight:'900'}}>PK</Text><Text numberOfLines={1} style={{color:'#ff9ca7',flex:1,textAlign:'right',fontWeight:'700'}}>{b} · {pk.secondName||'2'}</Text></View>
  <View style={{height:12,borderRadius:6,overflow:'hidden',flexDirection:'row',backgroundColor:'#dc3459',marginVertical:5}}><View style={{width:left+'%',backgroundColor:'#2587ec'}}/></View>
  <Text style={{color:'#fff4bd',textAlign:'center',fontWeight:'700'}}>{pk.state==='finished'?(a===b?ui('تعادل'):'🏆 '+ui('الفائز')+' '+(a>b?(pk.firstName||'1'):(pk.secondName||'2'))):Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}</Text>
 </View>;
}

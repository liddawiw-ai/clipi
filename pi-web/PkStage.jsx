import React,{useEffect,useRef,useState} from 'react';
import {View,Text,TouchableOpacity} from 'react-native';
import {LiveKitRoom,useTracks,Track,isTrackReference,VideoTrack} from './media';
import {ui} from './interface-language.mjs';
import {Alert} from './services';
const selective={autoSubscribe:false};
function OpponentTracks({uid,muted}){
 const tracks=useTracks([Track.Source.Camera,Track.Source.Microphone,Track.Source.ScreenShareAudio],{onlySubscribed:false});
 const publication=source=>tracks.find(t=>t.source===source&&t.participant.identity===uid&&isTrackReference(t));
 const camera=publication(Track.Source.Camera),microphone=publication(Track.Source.Microphone);
 const cameraPub=camera?.publication,micPub=microphone?.publication;
 const musicPub=publication(Track.Source.ScreenShareAudio)?.publication;
 useEffect(()=>{
  if(!cameraPub)return;
  cameraPub.setSubscribed(true);return()=>cameraPub.setSubscribed(false);
 },[cameraPub]);
 useEffect(()=>{
  if(muted)return;
  const audio=[micPub,musicPub].filter(Boolean);
  for(const publication of audio)publication.setSubscribed(true);
  return()=>{for(const publication of audio)publication.setSubscribed(false);};
 },[micPub,musicPub,muted]);
 return camera&&cameraPub.track?<VideoTrack trackRef={camera}/>:<Text style={{color:'#fff',textAlign:'center',padding:20}}>{ui('كاميرا المضيف مغلقة')}</Text>;
}
export function PkOpponent({pk,request,roomId,session,blocked,speakerMuted,registerPlayback,onVisit}){
 const [credentials,setCredentials]=useState(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const other=pk.fromRoom===roomId?pk.toUid:pk.fromUid;
 const otherRoom=pk.fromRoom===roomId?pk.toRoom:pk.fromRoom;
 const otherName=pk.fromRoom===roomId?pk.secondName:pk.firstName;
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
 return <View style={{flex:1,overflow:'hidden',backgroundColor:'#182d32'}}>
  <LiveKitRoom serverUrl={credentials.serverUrl} token={credentials.token} connect audio={false} video={false} connectOptions={selective} speakerMuted={speakerMuted} registerPlayback={registerPlayback} onError={()=>setFailed(true)} onDisconnected={()=>setFailed(true)}>
   <OpponentTracks uid={credentials.uid} muted={speakerMuted}/>
  </LiveKitRoom>
  <TouchableOpacity testID="pk-opponent-video" accessibilityRole="button" accessibilityLabel={ui('زيارة بث المضيف')}
   style={{position:'absolute',inset:0}} onPress={()=>Alert.alert(otherName||ui('المضيف'),'',[
    {text:ui('إلغاء'),style:'cancel'},{text:ui('زيارة'),onPress:()=>onVisit(otherRoom)},
   ])}/>
 </View>;
}
export function useActivePk(pk){
 const [ended,setEnded]=useState(null);
 const deadline=useRef(null);
 useEffect(()=>{
  if(pk?.state!=='active'||pk.series)return;
  const end=Date.now()+Math.max(0,pk.expires-pk.serverTime)*1000;
  const key=pk.id+':'+pk.expires;
  if(deadline.current?.key!==key)deadline.current={key,end};
  const expire=()=>{if(Date.now()>=deadline.current.end)setEnded(key);};
  const timer=setTimeout(expire,Math.max(0,deadline.current.end-Date.now()));
  document.addEventListener('visibilitychange',expire);
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',expire);};
 },[pk?.id,pk?.expires,pk?.serverTime,pk?.state,pk?.series]);
 return pk?.state==='active'&&(pk.series||(pk.expires>pk.serverTime&&ended!==pk.id+':'+pk.expires))?pk:null;
}
export function PkScore({pk,roomId}){
 const [remaining,setRemaining]=useState(0);
 useEffect(()=>{const end=Date.now()+Math.max(0,pk.expires-pk.serverTime)*1000;const tick=()=>setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000)));tick();const t=setInterval(tick,250);return()=>clearInterval(t)},[pk.id,pk.expires,pk.serverTime]);
 const fromLeft=roomId===pk.fromRoom;
 const a=Number(fromLeft?pk.first:pk.second)||0,b=Number(fromLeft?pk.second:pk.first)||0;
 const first=fromLeft?pk.firstName:pk.secondName,second=fromLeft?pk.secondName:pk.firstName;
 const previous=pk.previousRound;
 const previousLeft=fromLeft?previous?.first:previous?.second;
 const previousRight=fromLeft?previous?.second:previous?.first;
 const result=previous&&remaining>pk.roundDuration-9;
 const left=a+b?100*a/(a+b):50;
 const nameStyle={overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0};
 return <div dir="ltr" style={{background:'#151d2e',color:'white',fontWeight:700,fontSize:13,pointerEvents:'none'}}>
  <div style={{display:'flex',height:6,background:'#dc3459'}}><div style={{width:left+'%',background:'#2587ec'}}/></div>
  <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto minmax(0,1fr)',alignItems:'center',gap:6,padding:'3px 7px'}}>
   <span style={{...nameStyle,color:'#8dcaff'}}><bdi>{first||'1'}</bdi> · {a}</span>
   <span>PK{pk.round>0&&' '+pk.round} · {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</span>
   <span style={{...nameStyle,textAlign:'right',color:'#ff9ca7'}}>{b} · <bdi>{second||'2'}</bdi></span>
  </div>
  {result&&<div role="status" style={{textAlign:'center',padding:'2px 5px'}}>{ui('نتيجة الجولة')} {previous.round} · {previousLeft} / {previousRight}</div>}
 </div>;
}

import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {View,Text,Image,Modal,ScrollView,TouchableOpacity} from 'react-native';
import {ui} from './interface-language.mjs';
const action={backgroundColor:'#155f57',borderRadius:10,padding:10,marginVertical:3};
export default function PkChallenges({act,uid,open,onOpen,onClose,invitationId,activePk}){
 const [friendsOnly,setFriendsOnly]=useState(false),[searching,setSearching]=useState(false);
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[seconds,setSeconds]=useState(0);
 const current=useRef({act,onOpen,onClose});current.current={act,onOpen,onClose};
 const lock=useRef(false),mounted=useRef(false),lastInvite=useRef(null);
 const lastStarted=useRef(null),portraits=useRef(new Map());
 function dismissAtStart(id){
  if(!id||id===lastStarted.current)return;
  lastStarted.current=id;
  current.current.onClose();
 }
 useLayoutEffect(()=>{
  if(!activePk||lastStarted.current===activePk.id)return;
  dismissAtStart(activePk.id);
 },[activePk]);
 async function command(op,extra={}){
  if(lock.current)return;lock.current=true;setBusy(true);
  try{
   const next=await current.current.act(op,{...extra,picker:true,knownAvatars:[...portraits.current.keys()].slice(-256)});
   if(!mounted.current||!next)return;
   const challenge=next.challenge;
   const addPortrait=person=>{
    const id=person.uid||person.fromUid;
    if(person.avatar!=null)portraits.current.set(id,person.avatar);
    return {...person,avatar:portraits.current.get(id)};
   };
   const hosts=next.hosts?.map(addPortrait),incoming=next.incoming?.map(addPortrait);
   if(challenge?.state==='pending'&&challenge.id===lastStarted.current)return;
   if(challenge?.state==='active')dismissAtStart(challenge.id);
   if(op==='pkEnd'&&!extra.pendingOnly)current.current.onClose();
   if(challenge||incoming?.length)setSearching(false);
   setData(old=>({...next,hosts:hosts??old?.hosts??[],incoming}));setError('');
  }
  catch(e){if(mounted.current)setError(e.message||ui('تعذّر الاتصال'));}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 useEffect(()=>{
  mounted.current=true;
  return()=>{mounted.current=false;};
 },[]);
 useEffect(()=>{
  if(!open||activePk)return;
  let stopped=false,timer;
  async function poll(){await command(searching?'pkAuto':'pkList');if(!stopped)timer=setTimeout(poll,3500);}
  void poll();return()=>{stopped=true;clearTimeout(timer);};
 },[open,searching,activePk?.id]);
 const challenge=data?.challenge?.state==='pending'?data.challenge:null;
 const incoming=data?.incoming??(challenge?.state==='pending'&&challenge.toUid===uid?[challenge]:[]);
 const hosts=(data?.hosts||[]).filter(host=>!friendsOnly||host.friend);
 function close(){setSearching(false);onClose();}
 function portrait(person){
  return person.avatar?.startsWith('data:image/')?<Image source={{uri:person.avatar}} style={{width:32,height:32,borderRadius:16}}/>:null;
 }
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
 return <Modal transparent visible animationType="fade" onRequestClose={close}>
  <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:16}}>
   <View style={{backgroundColor:'#F7F9F4',padding:16,borderRadius:18,maxHeight:'75%'}}>
    <Text style={{fontSize:24,fontWeight:'800',color:'#173e38'}}>PK</Text>
    {!!error&&<Text style={{color:'#a32232'}}>{error}</Text>}
    <ScrollView keyboardShouldPersistTaps="handled">
     {activePk?button(ui('إنهاء تحدي PK'),()=>command('pkEnd',{id:activePk.id})):<>{incoming.map(invite=><View key={invite.id} style={{padding:6}}>
       {portrait(invite)}<Text style={{color:'#173e38',fontWeight:'700'}}>{invite.name||ui('طلب تحدي جديد')}</Text>
       {button(ui('قبول'),()=>command('pkAccept',{id:invite.id}))}
       {button(ui('رفض'),()=>command('pkReject',{id:invite.id}))}
     </View>)}
     {challenge&&challenge.toUid!==uid?<View>
       <Text style={{color:'#173e38',fontWeight:'700'}}>{ui('بانتظار قبول الدعوة')} · {seconds}s</Text>
       {button(ui('إنهاء'),()=>command('pkEnd',{id:challenge.id,pendingOnly:true}))}
     </View>:!challenge&&!incoming.length&&<View>
       {button(ui(searching?'إيقاف البحث':'بحث تلقائي عن منافس'),()=>setSearching(value=>!value))}
       {searching&&<Text accessibilityLiveRegion="polite" style={{color:'#173e38'}}>{ui('جارٍ البحث عن مضيف متاح…')}</Text>}
       {button(ui(friendsOnly?'المضيفون المتصلون':'الأصدقاء المتاحون'),()=>setFriendsOnly(value=>!value))}
       <Text style={{color:'#173e38'}}>{ui(friendsOnly?'الأصدقاء المتاحون':'المضيفون المتصلون')}</Text>
       {data&&!hosts.length&&<Text style={{color:'#425b58'}}>{ui('لا يوجد مضيفون متاحون')}</Text>}
       {hosts.map(host=><View key={host.room} style={{padding:6}}>
         {portrait(host)}<Text style={{color:'#173e38'}}>{host.name} {host.title?'· '+host.title:''}</Text>
         {button(ui('دعوة')+' PK',()=>{setSearching(false);void command('pkInvite',{targetRoom:host.room});})}
       </View>)}
     </View>}</>}
    </ScrollView>{button(ui('إغلاق'),close)}
   </View>
  </View>
 </Modal>;
}

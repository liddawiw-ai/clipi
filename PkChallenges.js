import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {BackHandler,View,Text,Image,ScrollView,StyleSheet,TouchableOpacity} from 'react-native';
import {ui} from './interface-language.mjs';
export default function PkChallenges({act,uid,open,onClose,invitationCount,activePk}){
 const [friendsOnly,setFriendsOnly]=useState(false),[searching,setSearching]=useState(false);
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[seconds,setSeconds]=useState(0);
 const current=useRef({act,onClose});current.current={act,onClose};
 const lock=useRef(false),mounted=useRef(false);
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
   if(op==='pkAccept'||op==='pkReject')void current.current.act('poll').catch(()=>{});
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
 },[open,searching,activePk?.id,invitationCount]);
 const challenge=data?.challenge?.state==='pending'?data.challenge:null;
 const incoming=data?.incoming??(challenge?.state==='pending'&&challenge.toUid===uid?[challenge]:[]);
 const hosts=(data?.hosts||[]).filter(host=>!friendsOnly||host.friend);
 function close(){setSearching(false);onClose();}
 function portrait(person){
  return person.avatar?.startsWith('data:image/')?<Image source={{uri:person.avatar}} style={{width:32,height:32,borderRadius:16}}/>:null;
 }
 useEffect(()=>{
  if(!open)return;
  const back=BackHandler.addEventListener('hardwareBackPress',()=>{close();return true;});
  return()=>back.remove();
 },[open,onClose]);
 useEffect(()=>{
  if(!open||!challenge||!data)return;
  const deadline=Date.now()+Math.max(0,challenge.expires-data.serverTime)*1000;
  const tick=()=>setSeconds(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
  tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);
 },[open,challenge?.id,challenge?.expires,data?.serverTime]);
 function button(label,press,style){
  return <TouchableOpacity accessibilityRole="button" disabled={busy} style={[styles.action,style,busy&&styles.disabled]} onPress={press}>
   <Text style={styles.actionText}>{label}</Text>
  </TouchableOpacity>;
 }
 if(!open)return null;
 return <View testID="pk-dock-panel" style={styles.panel}>
  {!!error&&<Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
  <ScrollView style={styles.list} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
   {activePk?button(ui('إنهاء تحدي PK'),()=>command('pkEnd',{id:activePk.id})):<>
    {incoming.map(invite=><View key={invite.id} style={styles.row}>
     {portrait(invite)}
     <Text numberOfLines={1} style={styles.name}>{invite.name||ui('طلب تحدي جديد')}</Text>
     {button(ui('قبول'),()=>command('pkAccept',{id:invite.id}))}
     {button(ui('رفض'),()=>command('pkReject',{id:invite.id}),styles.reject)}
    </View>)}
    {!incoming.length&&invitationCount>0&&!data&&<Text style={styles.help}>{ui('جارٍ تحميل طلبات التحدي…')}</Text>}
    {challenge&&challenge.toUid!==uid?<View style={styles.row}>
     <Text style={styles.name}>{ui('بانتظار قبول الدعوة')} · {seconds}s</Text>
     {button(ui('إلغاء الدعوة'),()=>command('pkEnd',{id:challenge.id,pendingOnly:true}),styles.reject)}
    </View>:!challenge&&!incoming.length&&(data||!invitationCount)&&<View>
     {button(ui(searching?'إيقاف البحث':'بحث تلقائي عن منافس'),()=>setSearching(value=>!value))}
     {searching&&<Text accessibilityLiveRegion="polite" style={styles.help}>{ui('جارٍ البحث عن مضيف متاح…')}</Text>}
     {button(ui(friendsOnly?'المضيفون المتصلون':'الأصدقاء المتاحون'),()=>setFriendsOnly(value=>!value))}
     {data&&!hosts.length&&<Text style={styles.help}>{ui('لا يوجد مضيفون متاحون')}</Text>}
     {hosts.map(host=><View key={host.room} style={styles.row}>
      {portrait(host)}<Text numberOfLines={1} style={styles.name}>{host.name}{host.title?' · '+host.title:''}</Text>
      {button(ui('دعوة')+' PK',()=>{setSearching(false);void command('pkInvite',{targetRoom:host.room});})}
     </View>)}
    </View>}
   </>}
  </ScrollView>
 </View>;
}
const styles=StyleSheet.create({
 panel:{marginBottom:6,backgroundColor:'#F7F9F4',padding:8,borderRadius:14,borderWidth:1,borderColor:'#b3c8bf'},
 list:{maxHeight:225},
 row:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:3},
 name:{flex:1,color:'#173e38',fontWeight:'700'},
 action:{backgroundColor:'#155f57',borderRadius:8,minHeight:40,justifyContent:'center',paddingHorizontal:10,marginVertical:2},
 reject:{backgroundColor:'#855052'},
 actionText:{color:'#fff',textAlign:'center',fontWeight:'700'},
 disabled:{opacity:.55},
 help:{color:'#425b58',padding:5},
 error:{color:'#a32232',padding:4},
});

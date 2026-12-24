import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {BackHandler,Keyboard,View,TextInput,Image,ScrollView,StyleSheet} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {ui} from './interface-language.mjs';
export default function PkChallenges({act,uid,open,onClose,invitationCount,activePk,position}){
 const [friendsOnly,setFriendsOnly]=useState(false),[searching,setSearching]=useState(false);
 const [showSearch,setShowSearch]=useState(false),[query,setQuery]=useState('');
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[seconds,setSeconds]=useState(0);
 const current=useRef({act,onClose,query});current.current={act,onClose,query};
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
   const next=await current.current.act(op,{...extra,picker:true,series:true,query:current.current.query,knownAvatars:[...portraits.current.keys()].slice(-256)});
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
  async function poll(){const blocked=lock.current;await command(searching?'pkAuto':'pkList');if(!stopped)timer=setTimeout(poll,blocked?250:3500);}
  timer=setTimeout(poll,query?220:0);return()=>{stopped=true;clearTimeout(timer);};
 },[open,searching,activePk?.id,invitationCount,query]);
 const challenge=data?.challenge?.state==='pending'?data.challenge:null;
 const incoming=data?.incoming??(challenge?.state==='pending'&&challenge.toUid===uid?[challenge]:[]);
 const term=query.trim().toLowerCase();
 const digits=term.replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
 const hosts=(data?.hosts||[]).filter(host=>(!friendsOnly||host.friend)&&
  (!term||host.name?.toLowerCase().includes(term)||String(host.number)===digits));
 function close(){Keyboard.dismiss();onClose();}
 useEffect(()=>{if(!open){setSearching(false);setShowSearch(false);setQuery('');setData(null);setError('');}},[open]);
 function portrait(person){
  return person.avatar?.startsWith('data:image/')?<Image source={{uri:person.avatar}} style={{width:32,height:32,borderRadius:16}}/>:<Text style={styles.avatar}>{person.avatar||Array.from(person.name||'•')[0]}</Text>;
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
 function tool(icon,label,selected,press){
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}}
   style={[styles.tool,selected&&styles.selectedTool]} onPress={press}><Text style={styles.toolText}>{icon}</Text></TouchableOpacity>;
 }
 if(!open||!position)return null;
 const choosing=!activePk&&!challenge&&!incoming.length;
 return <View testID="pk-dock-panel" accessibilityViewIsModal style={[styles.panel,position]}>
  <View style={styles.heading}>
   <Text style={styles.name}>PK</Text>
   {choosing&&<>
    {tool('⌕',ui('بحث'),showSearch,()=>{setSearching(false);setShowSearch(!showSearch);if(showSearch){Keyboard.dismiss();setQuery('');}})}
    {tool('👥',ui('الأصدقاء المتاحون'),friendsOnly,()=>setFriendsOnly(!friendsOnly))}
    {tool('⇄',ui(searching?'إيقاف البحث':'بحث تلقائي عن منافس'),searching,()=>{Keyboard.dismiss();setShowSearch(false);setQuery('');setSearching(!searching);})}
   </>}
   {tool('×',ui('إغلاق'),false,close)}
  </View>
  {choosing&&showSearch&&<TextInput autoFocus maxLength={80} accessibilityLabel={ui('البحث بالاسم أو المعرف')}
    placeholder={ui('البحث بالاسم أو المعرف')} placeholderTextColor="#425b58" value={query} onChangeText={setQuery} style={styles.search}/>}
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
     {searching&&<Text accessibilityLiveRegion="polite" style={styles.help}>{ui('جارٍ البحث عن مضيف متاح…')}</Text>}
     {data&&!hosts.length&&<Text style={styles.help}>{ui('لا يوجد مضيفون متاحون')}</Text>}
     {hosts.map(host=><View key={host.room} style={styles.row}>
      {portrait(host)}<Text numberOfLines={1} style={styles.name}>{host.name}{host.title?' · '+host.title:''}</Text>
      {button(ui('دعوة'),()=>{setSearching(false);void command('pkInvite',{targetRoom:host.room});})}
     </View>)}
    </View>}
   </>}
  </ScrollView>
 </View>;
}
const styles=StyleSheet.create({
 panel:{position:'absolute',backgroundColor:'#fff',padding:10,borderRadius:15,borderWidth:1,borderColor:'#d9e4e0',elevation:6},
 heading:{flexDirection:'row',alignItems:'center',gap:4},
 tool:{width:36,height:36,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:'#e9f2ee'},
 selectedTool:{backgroundColor:'#afd5c7'},
 toolText:{fontSize:21,color:'#173e38'},
 search:{height:38,borderWidth:1,borderColor:'#a9bfb6',borderRadius:8,color:'#173e38',marginTop:5,paddingHorizontal:8},
 list:{maxHeight:210,flexShrink:1},
 avatar:{width:30,height:30,borderRadius:15,backgroundColor:'#e5efeb',textAlign:'center',textAlignVertical:'center',color:'#173e38'},
 row:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:3},
 name:{flex:1,color:'#173e38',fontWeight:'700'},
 action:{backgroundColor:'#155f57',borderRadius:8,minHeight:34,justifyContent:'center',paddingHorizontal:10,marginVertical:2},
 reject:{backgroundColor:'#855052'},
 actionText:{color:'#fff',textAlign:'center',fontWeight:'700'},
 disabled:{opacity:.55},
 help:{color:'#425b58',padding:5},
 error:{color:'#a32232',padding:4},
});

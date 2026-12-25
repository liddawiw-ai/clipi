import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,StyleSheet,Switch,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {ui as t,interfaceLocale} from './interface-language.mjs';
import {normalizeNotifications,notificationCategories,notificationKinds,notificationSettings} from './notification-model.mjs';

export function useNotificationInbox({uid,enabled,request}){
 const [view,setView]=useState({uid:null,items:[],unread:null,nextCursor:null,loading:false,error:false});
 const scope=useRef(null),busy=useRef(false),writeEpoch=useRef(0),current=useRef(uid);current.current=uid;
 const run=useCallback(async(cursor=null)=>{
  const token=scope.current;if(!uid||token?.uid!==uid||busy.current)return;
  busy.current=true;const epoch=writeEpoch.current;
  setView(old=>old.uid!==uid?{uid,items:[],unread:null,nextCursor:null,loading:true,error:false}:{...old,loading:true,error:false});
  try{
   const data=normalizeNotifications(await request('/account-number',{op:'notificationList',...(cursor==null?{}:{cursor})}));
   if(scope.current!==token||current.current!==uid)return;
   if(epoch!==writeEpoch.current){setView(old=>({...old,loading:false}));return;}
   setView(old=>({uid,...data,items:cursor==null?data.items:[...new Map([...old.items,...data.items].map(row=>[String(row.id),row])).values()],loading:false,error:false}));
  }catch{if(scope.current===token&&current.current===uid)setView(old=>({...old,uid,loading:false,error:true}));}
  finally{if(scope.current===token)busy.current=false;}
 },[uid,request]);
 useEffect(()=>{
  const token={uid};scope.current=token;busy.current=false;writeEpoch.current++;
  setView({uid,items:[],unread:null,nextCursor:null,loading:false,error:false});
  return()=>{if(scope.current===token){scope.current=null;busy.current=false;}};
 },[uid]);
 useEffect(()=>{
  if(!uid||!enabled)return;
  const refresh=()=>{if(AppState.currentState!=='background'&&AppState.currentState!=='inactive')void run();};
  refresh();
  const timer=setInterval(refresh,30000),sub=AppState.addEventListener('change',next=>{if(next==='active')refresh();});
  return()=>{clearInterval(timer);sub.remove();};
 },[uid,enabled,run]);
 async function mark(id,all=false){
  const token=scope.current;if(!uid||token?.uid!==uid||(!all&&id==null))return false;
  writeEpoch.current++;
  try{
   await request('/account-number',all?{op:'notificationReadAll'}:{op:'notificationRead',id});
   if(scope.current!==token||current.current!==uid)return false;
   writeEpoch.current++;
   setView(old=>{if(old.uid!==uid)return old;const hit=old.items.find(row=>String(row.id)===String(id)&&!row.read);return {...old,items:old.items.map(row=>all||String(row.id)===String(id)?{...row,read:true}:row),unread:old.unread==null?null:all?0:Math.max(0,old.unread-Number(!!hit))};});
   return true;
  }catch{if(scope.current===token)setView(old=>({...old,error:true}));return false;}
 }
 const matching=view.uid===uid?view:{uid,items:[],unread:null,nextCursor:null,loading:false,error:false};
 return {...matching,refresh:()=>run(),more:()=>matching.nextCursor!=null&&run(matching.nextCursor),markRead:id=>mark(id),markAll:()=>mark(null,true)};
}
export function NotificationBell({unread,onPress,dark=false}){
 return <Pressable accessibilityRole="button" accessibilityLabel={t('الإشعارات')+(unread?' · '+unread:'')} testID="notification-bell" onPress={onPress} style={[s.bell,dark&&s.darkBell]}>
  <Text style={{fontSize:23}}>🔔</Text>{unread>0&&<View style={s.badge}><Text style={s.badgeText}>{unread>99?'99+':unread}</Text></View>}
 </Pressable>;
}
export function NotificationList({model,onOpen,onSettings}){
 const {items,loading,error,unread,nextCursor}=model;
 return <View testID="notification-inbox" style={s.list}>
  <View style={s.row}><Pressable accessibilityRole="button" onPress={onSettings} style={s.action}><Text style={s.link}>{t('إعدادات الإشعارات')}</Text></Pressable>
  <Pressable accessibilityRole="button" disabled={!unread} onPress={()=>void model.markAll()} style={[s.action,!unread&&{opacity:.45}]}><Text style={s.link}>{t('تحديد الكل كمقروء')}</Text></Pressable></View>
  {error&&<Pressable accessibilityRole="button" onPress={model.refresh} style={s.action}><Text style={s.error}>{t('تعذّر تحميل الإشعارات. أعد المحاولة')}</Text></Pressable>}
  {!items.length&&!loading&&!error&&<Text style={s.detail}>{t('لا توجد إشعارات بعد')}</Text>}
  {items.map(row=><Pressable key={String(row.id)} accessibilityRole="button" style={[s.card,!row.read&&s.unread]} onPress={()=>{void model.markRead(row.id);onOpen(row);}}>
   <Text style={s.title}>{!row.read?'● ':''}{row.title?t(row.title):t(notificationKinds[row.kind])}</Text>
   {!!row.body&&<Text style={s.detail}>{t(row.body)}</Text>}
   {!!row.created&&<Text style={s.time}>{new Date(Number(row.created)||row.created).toLocaleString(interfaceLocale())}</Text>}
  </Pressable>)}
  {loading?<ActivityIndicator/>:nextCursor!=null?<Pressable accessibilityRole="button" onPress={model.more} style={s.action}><Text style={s.link}>{t('عرض المزيد')}</Text></Pressable>:null}
 </View>;
}
export function NotificationPreferences({uid,request}){
 const [settings,setSettings]=useState(null),[error,setError]=useState(false),[busy,setBusy]=useState(false),alive=useRef(true),lock=useRef(false);
 async function load(update){
   if(!uid||lock.current)return;lock.current=true;setBusy(true);setError(false);
   try{const data=notificationSettings(await request('/account-number',{op:'notificationSettings',...(update?{settings:update}:{})}));if(alive.current)setSettings(data);}
   catch{if(alive.current)setError(true);}
   finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false};},[]);
 return <View style={s.list} testID="notification-preferences">
  {error&&<Pressable accessibilityRole="button" onPress={()=>load()} style={s.action}><Text style={s.error}>{t('تعذّر تحميل الإشعارات. أعد المحاولة')}</Text></Pressable>}
  {!settings&&busy&&<ActivityIndicator/>}
  {settings&&Object.entries(notificationCategories).map(([key,label])=><View key={key} style={s.setting}>
   <Text style={s.title}>{t(label)}</Text><Switch accessibilityLabel={t(label)} value={settings[key]} disabled={busy} onValueChange={value=>load({[key]:value})}/>
  </View>)}
 </View>;
}
const s=StyleSheet.create({bell:{width:43,height:43,borderRadius:22,backgroundColor:'#ecf6f2',alignItems:'center',justifyContent:'center'},darkBell:{backgroundColor:'#183b3bba',borderColor:'#fff7',borderWidth:1},badge:{position:'absolute',top:-2,right:-3,borderRadius:10,minWidth:18,paddingHorizontal:3,backgroundColor:'#c52743',alignItems:'center'},badgeText:{fontSize:10,color:'#fff',fontWeight:'800'},list:{gap:8,paddingVertical:6},row:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:8},card:{backgroundColor:'#fff',borderRadius:13,padding:12,borderColor:'#dfe8e4',borderWidth:1,gap:4},unread:{backgroundColor:'#e5f5ee',borderColor:'#85b9a7'},title:{fontSize:15,fontWeight:'700',color:'#17332d'},detail:{color:'#425a54',fontSize:14},time:{color:'#687d77',fontSize:11},action:{minHeight:42,justifyContent:'center',padding:6},link:{color:'#075f4b',fontWeight:'700'},error:{color:'#a72f41',fontWeight:'700'},setting:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,borderBottomWidth:1,borderColor:'#e0ece7',paddingVertical:8}});

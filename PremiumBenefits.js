import React,{useEffect,useRef,useState} from 'react';
import {AppState,Image,Linking,Pressable,Text,View} from 'react-native';
import {premiumItems,serviceCatalog,displayPi} from './premium-catalog.mjs';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';
import {RoomEntrance} from './RoomEntrance';
import {ui,uiError} from './interface-language.mjs';
const origin='https://clipi-mainnet.liddawiw.workers.dev';
function Action({label,onPress,disabled}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{padding:10}}><Text style={{color:'#18665C',fontWeight:'bold'}}>{label}</Text></Pressable>;
}
export default function PremiumBenefits({request,locale,vip,name}){
  const [item,select]=useState(vip?'crown':'ember-dragon'),[state,setState]=useState(null),[error,setError]=useState('');
  const [preview,play]=useState(false),[busy,setBusy]=useState(false),[revision,refresh]=useState(0);
  const locked=useRef(false);
  useEffect(()=>{
    let current=true;
    request('/account-number',{op:'premiumState'}).then(data=>{if(current){setState(data);setError('')}}).catch(e=>{if(current)setError(uiError(e))});
    return ()=>{current=false};
  },[request,revision]);
  useEffect(()=>{const sub=AppState.addEventListener('change',value=>{if(value==='active')refresh(n=>n+1)});return ()=>sub.remove()},[]);
  const meta=premiumItems[item],member=state?.owned?.some(row=>row.sku==='vip'),owned=state?.owned?.some(row=>row.sku===item);
  const equipped=state?.appearance?.[meta.slot]===item,price=state?.prices?.[vip?'vip':item];
  async function equip(){
    if(locked.current)return;
    locked.current=true;setBusy(true);
    try{await request('/account-number',{op:'premiumEquip',sku:item,remove:equipped});refresh(n=>n+1)}
    catch(e){setError(uiError(e))}finally{locked.current=false;setBusy(false)}
  }
  return <View style={{gap:10,padding:12}}>
    {serviceCatalog.filter(entry=>!vip||entry.id==='vip').map(entry=><View key={entry.id}>
      <Text style={{fontWeight:'bold'}}>{locale==='en'?entry.en:ui(entry.ar)}</Text><Text>{locale==='en'?entry.enDetail:ui(entry.arDetail)}</Text>
    </View>)}
    <View style={{flexDirection:'row',flexWrap:'wrap'}}>{Object.entries(premiumItems).map(([id,entry])=><Action key={id} label={ui(entry.label)} onPress={()=>{play(false);select(id)}}/>)}</View>
    {meta.ride?<View style={{height:210,backgroundColor:'#142737'}}>
      {preview?<RoomEntrance person={{ride:meta.ride,name}} muted={false} onDone={()=>play(false)}/>:<Image source={{uri:origin+entranceAsset(entranceScenes[meta.ride].image)}} resizeMode="contain" style={{height:160}}/>}
      {!preview&&<Action label={ui('تشغيل المؤثر')} onPress={()=>play(true)}/>}
    </View>:<View style={{alignSelf:'center',borderWidth:3,borderColor:item==='jade'?'#50bd94':'#e7bf69',borderRadius:20,padding:15}}><Text>{name}</Text></View>}
    {price!=null&&<Text>{displayPi(price)} Pi · {ui(vip?'أسبوع واحد':'ملكية دائمة')}</Text>}
    {(member||owned)&&<Action label={ui(equipped?'إزالة من مظهري':'استخدم في حسابي')} disabled={busy} onPress={equip}/>}
    <Action label={locale==='ar'?'فتح في Pi Browser':'Open in Pi Browser'} onPress={()=>Linking.openURL('pi://clipi-mainnet.liddawiw.workers.dev/room?open='+(vip?'vip':'entrances')).catch(e=>setError(uiError(e)))}/>
    {!!error&&<><Text accessibilityRole="alert">{error}</Text><Action label={ui('إعادة المحاولة')} onPress={()=>refresh(n=>n+1)}/></>}
  </View>;
}

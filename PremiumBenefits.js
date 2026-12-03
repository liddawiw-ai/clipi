import React,{useEffect,useRef,useState} from 'react';
import {AppState,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {canEquipPremium,premiumItems,serviceCatalog} from './premium-catalog.mjs';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';
import {RoomEntrance} from './RoomEntrance';
import RoyalFrame from './RoyalFrame';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';

const origin='https://clipi-mainnet.liddawiw.workers.dev';

function Action({label,onPress,disabled,selected}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:!!disabled,selected:!!selected}}
    disabled={disabled} onPress={onPress} style={[s.action,selected&&s.selected,disabled&&{opacity:.5}]}>
    <Text style={s.label}>{label}</Text>
  </Pressable>;
}

export default function PremiumBenefits({request,locale,vip,catalogOnly,name,avatar,onAppearanceChange}){
  const [group,setGroup]=useState('frame'),[item,select]=useState('emerald-crown');
  const [state,setState]=useState(null),[error,setError]=useState(''),[revision,refresh]=useState(0);
  const [preview,setPreview]=useState(false),[busy,setBusy]=useState(false);
  const locked=useRef(false),mounted=useRef(false);

  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let current=true;
    request('/account-number',{op:'premiumState'}).then(data=>{if(current){setState(data);setError('');}})
      .catch(e=>{if(current)setError(uiError(e));});
    return ()=>{current=false;};
  },[request,revision]);
  useEffect(()=>{
    const sub=AppState.addEventListener('change',value=>{if(value==='active')refresh(n=>n+1);});
    return ()=>sub.remove();
  },[]);

  const meta=premiumItems[item],art=entranceScenes[meta.ride];
  const equipped=state?.appearance?.[meta.slot]===item;
  const eligible=canEquipPremium(state,item);
  async function equip(){
    if(locked.current||(!eligible&&!equipped))return;
    locked.current=true;setBusy(true);setError('');
    try{
      await request('/account-number',{op:'premiumEquip',sku:item,remove:equipped});
      if(mounted.current){refresh(n=>n+1);onAppearanceChange?.();}
    }catch(e){if(mounted.current)setError(uiError(e));}
    finally{locked.current=false;if(mounted.current)setBusy(false);}
  }

  return <View style={s.root}>
    {!catalogOnly&&serviceCatalog.filter(entry=>!vip||entry.id==='vip').map(entry=><View key={entry.id}>
      <Text style={s.label}>{locale==='en'?entry.en:ui(entry.ar)}</Text>
      <Text style={s.detail}>{locale==='en'?entry.enDetail:ui(entry.arDetail)}</Text>
    </View>)}
    <View style={s.row}>{[['frame','إطارات'],['entrance','مؤثرات الدخول']].map(([slot,label])=>
      <Action key={slot} label={ui(label)} selected={group===slot} onPress={()=>{
        setGroup(slot);select(slot==='frame'?'emerald-crown':'imperial-limousine');setPreview(false);
      }}/>)}</View>
    <View style={s.showcase}>
      {art?preview?
        <RoomEntrance key={item} person={{ride:meta.ride,name:name||ui('مستخدم كليبي')}} muted={false} onDone={()=>setPreview(false)}/>:
        <Image accessibilityLabel={ui(meta.label)} source={{uri:origin+entranceAsset(art.image)}} resizeMode="contain" style={s.ride}/>:
        <RoyalFrame key={item} id={item} size={166}>
          {avatar?.startsWith('data:image/')?<Image source={{uri:avatar}} style={StyleSheet.absoluteFillObject}/>:
            <Text style={s.initial}>{avatar||Array.from(name||'👤')[0]}</Text>}
        </RoyalFrame>}
    </View>
    <Text accessibilityRole="header" style={s.heading}>{ui(meta.label)}</Text>
    <View style={s.row}>
      {!!art&&<Action label={ui('تشغيل المؤثر')} disabled={preview} onPress={()=>setPreview(true)}/>}
      {(eligible||equipped)&&<Action label={ui(equipped?'إزالة من مظهري':'استخدم في حسابي')} disabled={busy} onPress={equip}/>}
    </View>
    <View style={s.row}>{Object.entries(premiumItems).filter(([,entry])=>entry.slot===group).map(([sku,entry])=>
      <Action key={sku} label={ui(entry.label)} selected={item===sku} onPress={()=>{setPreview(false);select(sku);}}/>)}</View>
    {!!error&&<View><Text accessibilityRole="alert" style={s.detail}>{error}</Text>
      <Action label={ui('إعادة المحاولة')} onPress={()=>refresh(n=>n+1)}/></View>}
  </View>;
}

const s=StyleSheet.create({
  root:{gap:10},row:{flexDirection:'row',flexWrap:'wrap',gap:6},
  action:{paddingHorizontal:12,minHeight:44,justifyContent:'center',borderRadius:12,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line},
  selected:{backgroundColor:theme.mint,borderColor:theme.accent},
  label:{fontWeight:'700',color:theme.ink},detail:{color:theme.secondary},heading:{fontSize:18,fontWeight:'800',color:theme.ink},
  showcase:{height:235,backgroundColor:'#1E142D',borderRadius:16,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  ride:{width:'96%',height:'80%'},initial:{color:'#fff4d6',fontSize:34,fontWeight:'700'}
});

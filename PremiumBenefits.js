import {isRetiredCarEntrance} from './entranceStyles.mjs';
import {recordedEntrances,recordedEntranceByRide,recordedEntrancePath} from './android-entrance-catalog.mjs';
import {entranceCinema} from './entrance-cinema.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {AppState,Image,Platform,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {canEquipPremium,limitedOffer,premiumItems,serviceCatalog,vipTiers} from './premium-catalog.mjs';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';
import {RoomEntrance} from './RoomEntrance';
import RoyalFrame from './RoyalFrame';
import PremiumGift from './PremiumGift';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';

const origin='https://clipi-mainnet.liddawiw.workers.dev';
const featuredEntrances=Object.keys(recordedEntrances);

function Action({label,onPress,disabled,selected}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:!!disabled,selected:!!selected}}
    disabled={disabled} onPress={onPress} style={[s.action,selected&&s.selected,disabled&&{opacity:.5}]}>
    <Text style={s.label}>{label}</Text>
  </Pressable>;
}

export default function PremiumBenefits({request,locale,vip,catalogOnly,name,avatar,onAppearanceChange}){
  const [group,setGroup]=useState('frame'),[item,select]=useState('emerald-crown');
  const [state,setState]=useState(null),[error,setError]=useState(''),[revision,refresh]=useState(0);
  const [tier,setTier]=useState(null),[gift,setGift]=useState(null);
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
  const recorded=recordedEntranceByRide[meta.ride];
  const equipped=state?.appearance?.[meta.slot]===item;
  const eligible=canEquipPremium(state,item);
  const currentEntitlement=[...(state?.owned??[]),...(state?.gifted??[])].find(
    record=>record.sku===item||(record.sku===limitedOffer.id&&limitedOffer.items.includes(item))||
      (record.sku==='vip'&&meta.includedInVip));
  const choices=tier?tier.groups.flat().filter(sku=>premiumItems[sku].slot===group):
    Object.keys(premiumItems).filter(sku=>premiumItems[sku].slot===group&&!isRetiredCarEntrance(premiumItems[sku].ride)&&
      (Platform.OS!=='android'||!Object.hasOwn(recordedEntrances,sku)));
  function choose(sku){setPreview(false);setGift(null);select(sku);}
  function playFeatured(sku){
    setTier(null);setGroup('entrance');choose(sku);setPreview(true);
  }
  function selectTier(level){
    setTier(level);setGroup('frame');choose(level.groups.flat().find(sku=>premiumItems[sku].slot==='frame'));
  }
  async function ownerAccess(){
    if(locked.current||!state?.owner)return;
    locked.current=true;setBusy(true);setError('');
    try{
      await request('/account-number',{op:'premiumEnableOwnerAccess'});
      if(mounted.current)refresh(n=>n+1);
    }catch(e){if(mounted.current)setError(uiError(e));}
    finally{locked.current=false;if(mounted.current)setBusy(false);}
  }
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
    {Platform.OS==='android'&&<View style={s.root}>
      <Text accessibilityRole="header" style={s.heading}>{ui('مؤثرات الدخول')}</Text>
      <View style={s.row}>{featuredEntrances.map(sku=>
        <Action key={sku} label={ui(recordedEntrances[sku].label)} selected={item===sku}
          onPress={()=>playFeatured(sku)}/>)}</View>
    </View>}
    <View style={s.row}>{[['frame','إطارات'],['entrance','مؤثرات الدخول']].map(([slot,label])=>
      <Action key={slot} label={ui(label)} selected={group===slot} onPress={()=>{
        setGroup(slot);choose(tier?tier.groups.flat().find(sku=>premiumItems[sku].slot===slot):slot==='frame'?'emerald-crown':'red-flame-corvette');
      }}/>)}</View>
    <View style={s.showcase}>
      {(art||recorded)?preview?
        <RoomEntrance key={item} person={{ride:meta.ride,name:name||ui('مستخدم كليبي')}} muted={false} onDone={()=>setPreview(false)}/>:
        <Image accessibilityLabel={ui(meta.label)} source={{uri:origin+(entranceCinema(meta.ride)?.poster??(recorded?recordedEntrancePath(recorded.id+'-still.webp'):entranceAsset(art.image)))}} resizeMode="contain" style={s.ride}/>:
        <RoyalFrame key={item} id={item} size={166}>
          {avatar?.startsWith('data:image/')?<Image source={{uri:avatar}} style={StyleSheet.absoluteFillObject}/>:
            <Text style={s.initial}>{avatar||Array.from(name||'👤')[0]}</Text>}
        </RoyalFrame>}
    </View>
    <Text accessibilityRole="header" style={s.heading}>{ui(meta.label)}</Text>
    <View style={s.row}>
      {!!(art||recorded)&&<Action label={ui('تشغيل المؤثر')} disabled={preview} onPress={()=>setPreview(true)}/>}
      {(eligible||equipped)&&<Action label={ui(equipped?'إزالة من مظهري':'استخدم في حسابي')} disabled={busy} onPress={equip}/>}
    </View>
    {currentEntitlement?.expires>0&&<Text style={s.detail}>{ui('متاحة حتى')+' '+new Date(currentEntitlement.expires*1000).toLocaleDateString(locale)}</Text>}
    <View style={s.row}>
      <Action label={ui('كل المقتنيات')} selected={!tier} onPress={()=>{setTier(null);setGroup('frame');choose('emerald-crown');}}/>
      {vipTiers.map(level=><Action key={level.id} label={ui(level.label)} selected={tier===level} onPress={()=>selectTier(level)}/>)}
    </View>
    <View style={s.row}>{choices.map(sku=>
      <Action key={sku} label={ui(premiumItems[sku].label)} selected={item===sku} onPress={()=>choose(sku)}/>)}</View>
    {tier?.id==='limited'&&<Text style={s.detail}>{ui(limitedOffer.label)+' · '+ui('أسبوع واحد')}</Text>}
    {!catalogOnly&&serviceCatalog.filter(entry=>!vip||entry.id==='vip').map(entry=><View key={entry.id}>
      <Text style={s.label}>{locale==='en'?entry.en:ui(entry.ar)}</Text>
      <Text style={s.detail}>{locale==='en'?entry.enDetail:ui(entry.arDetail)}</Text>
    </View>)}
    {!!state?.owner&&<>
      {!state.ownerAccess&&<Action label={ui('تفعيل امتيازات المالك مجانًا')} onPress={ownerAccess} disabled={busy}/>}
      <View style={s.row}>
        <Action label={ui('إهداء المقتنى')} onPress={()=>setGift(item)}/>
        <Action label={ui('إهداء العضوية الملكية')} onPress={()=>setGift('vip')}/>
        <Action label={ui('إهداء المجموعة المحدودة')} onPress={()=>setGift(limitedOffer.id)}/>
      </View>
      {gift&&<PremiumGift key={gift} request={request} sku={gift} label={ui(
        gift==='vip'?'العضوية الملكية':gift===limitedOffer.id?limitedOffer.label:premiumItems[gift].label)}
        onComplete={()=>refresh(n=>n+1)}/>}
    </>}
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

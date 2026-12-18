import React,{useEffect,useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {animatedShopFramePath,isAnimatedShopFrame,shopArtwork,shopBundle,shopItems,shopByCategory,shopFrameInventory,shopOwns,shopTabs} from './shop-catalog.mjs';
import {premiumItems,limitedOffer} from './premium-catalog.mjs';
import {recordedEntrances,recordedEntranceByRide,recordedEntrancePath} from './android-entrance-catalog.mjs';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';
import {entranceCinema} from './entrance-cinema.mjs';
import {RoomEntrance} from './RoomEntrance';
import RoyalFrame from './RoyalFrame';
import {ui,uiError,interfaceLocale} from './interface-language.mjs';

const origin='https://clipi-mainnet.liddawiw.workers.dev';
const priceLabel=diamonds=>new Intl.NumberFormat(interfaceLocale()).format(diamonds)+' 💎';
const rideFor=sku=>premiumItems[sku]?.ride??recordedEntrances[sku]?.ride;
function assetFor(sku,art){
 const ride=rideFor(sku),recorded=recordedEntranceByRide[ride],scene=entranceScenes[ride];
 const poster=entranceCinema(ride)?.poster;
 if(poster||art)return poster??shopArtwork(art);
 return recorded?recordedEntrancePath(recorded.id+'-still.webp'):scene?entranceAsset(scene.image):null;
}
function Button({label,onPress,selected,disabled,dark=false}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress}
  style={[styles.button,selected&&styles.selected,dark&&styles.dark,disabled&&styles.disabled]}>
  <Text style={[styles.label,dark&&styles.darkText]}>{label}</Text>
 </Pressable>;
}
export default function ClipiStore({request,other,avatar,name,onChange,ownedOnly=false}) {
 const [tab,setTab]=useState('frames'),[state,setState]=useState(null),[selected,select]=useState(null);
 const [playing,play]=useState(false),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  let live=true;
  request('/account-number',{op:'premiumState'}).then(data=>{if(live)setState(data)})
   .catch(e=>{if(live)setNotice(uiError(e))});
  return ()=>{live=false;};
 },[request]);
 async function run(input){
  if(lock.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{
   const result=await request('/account-number',input);
   setState(await request('/account-number',{op:'premiumState'}));
   onChange?.(result.diamonds);
  }catch(e){setNotice(uiError(e));}
  finally{lock.current=false;setBusy(false);}
 }
 function itemArt(item){
  const url=isAnimatedShopFrame(item.sku)?animatedShopFramePath(item.sku,true):assetFor(item.sku,item.art);
  return url?<Image accessible={false} source={{uri:origin+url}}
   style={styles.art} resizeMode={item.category==='entrances'&&item.art?'cover':'contain'}/>:
   <RoyalFrame id={item.sku} size={90} animate={false}/>;
 }
 function card(item,inBundle=false){
  const hasEffect=Boolean(rideFor(item.sku));
  return <View key={item.sku} style={[styles.card,tab==='ribbons'&&styles.wide]}>
   <Pressable accessibilityRole="button" accessibilityLabel={ui(item.label)} onPress={()=>{
    setNotice('');select(item);play(hasEffect);
   }} style={[styles.artBox,tab==='ribbons'&&styles.ribbonArt]}>
    {itemArt(item)}
    {hasEffect&&<Text accessible={false} style={styles.play}>▶</Text>}
   </Pressable>
   {(tab!=='ribbons'||inBundle)&&<Text style={styles.label}>{ui(item.label)}</Text>}
   {!inBundle&&<Button dark label={shopOwns(state,item.sku,premiumItems,limitedOffer)
    ||ownedOnly?ui('مملوكة'):ui('شراء')+' · '+priceLabel(item.diamonds)}
    onPress={()=>{setNotice('');select(item);play(false)}}/>}
  </View>;
 }
 const tabs=ownedOnly?shopTabs.filter(([key])=>['frames','cars','entrances','ribbons'].includes(key)):shopTabs;
 const cards=(ownedOnly&&tab==='frames'?shopFrameInventory(premiumItems):shopByCategory(tab))
   .filter(item=>!ownedOnly||shopOwns({...state,ownerAccess:false},item.sku,premiumItems,limitedOffer))
   .sort((a,b)=>a.diamonds-b.diamonds);
 const owned=selected&&shopOwns(state,selected.sku,premiumItems,limitedOffer);
 const equipped=selected&&Object.values(state?.appearance||{}).includes(selected.sku);
 const close=()=>{if(!busy){select(null);play(false);}};
 return <View style={styles.root}>
  <View accessibilityLabel={ui(ownedOnly?'الحقيبة':'متجر كليبي')} style={styles.tabs}>
   {tabs.map(([key,label])=><View key={key} style={[styles.tab,ownedOnly&&styles.inventoryTab]}>
    <Button label={ui(label)} selected={tab===key} onPress={()=>{setTab(key);setNotice('')}}/>
   </View>)}
  </View>
  <Text accessibilityRole="header" style={styles.heading}>{ui(shopTabs.find(([key])=>key===tab)[1])}</Text>
  {tab==='other'?other:<View style={styles.grid}>
   {tab==='bundle'?shopBundle.items.map(([sku,label,art])=>card({...shopItems[sku],label,art},true)):cards.map(item=>card(item))}
  </View>}
  {ownedOnly&&state&&!cards.length&&<Text style={styles.label}>{ui('ما عندك مقتنيات في هذا القسم بعد.')}</Text>}
  {!selected&&!!notice&&<Text accessibilityRole="alert" style={styles.label}>{notice}</Text>}
  <Modal transparent visible={Boolean(selected)} onRequestClose={close} animationType="fade">
   {selected&&<View style={styles.shade}><ScrollView style={styles.modal} contentContainerStyle={styles.content}>
    <Text accessibilityRole="header" style={styles.heading}>{ui(selected.label)}</Text>
    <View style={styles.preview}>{playing&&(rideFor(selected.sku)||selected.category==='ribbons')?
     <RoomEntrance key={selected.sku} person={{ride:rideFor(selected.sku)||0,name:name||ui('مستخدم كليبي'),ribbon:selected.category==='ribbons'?selected.sku:null,ribbonAvatar:avatar}}
      muted={false} onDone={()=>play(false)}/>:selected.category==='frames'?
      <RoyalFrame key={selected.sku} id={selected.sku} size={142}>
        {avatar?<Image source={{uri:avatar}} style={styles.previewAvatar}/>:<Text style={styles.initial}>{name?.trim().charAt(0)||'👤'}</Text>}
      </RoyalFrame>:itemArt(selected)}</View>
    {(rideFor(selected.sku)||selected.category==='ribbons')&&!playing&&<Button label={ui('تشغيل المؤثر')} onPress={()=>play(true)}/>}
    {owned?<Button disabled={busy} label={ui(equipped?'إزالة من مظهري':'استخدم في حسابي')}
     onPress={()=>run({op:'premiumEquip',sku:selected.sku,remove:equipped})}/>:
     !ownedOnly&&<Button dark disabled={busy||!state} label={ui('شراء')+' · '+priceLabel(selected.diamonds)}
      onPress={()=>run({op:'premiumPhoneBuy',sku:selected.sku,price:selected.diamonds})}/>}
    {!!notice&&<Text accessibilityRole="alert" style={styles.label}>{notice}</Text>}
    <Button label={ui('إغلاق')} disabled={busy} onPress={close}/>
   </ScrollView></View>}
  </Modal>
 </View>;
}
const styles=StyleSheet.create({
 root:{backgroundColor:'#fff8ec',padding:8,borderRadius:16,gap:8},
 tabs:{flexDirection:'row',direction:'rtl',flexWrap:'wrap',justifyContent:'space-between',rowGap:6},
 tab:{width:'32%'},inventoryTab:{width:'49%'},
 button:{minHeight:40,justifyContent:'center',alignItems:'center',borderRadius:9,borderWidth:1,borderColor:'#c4a35e',backgroundColor:'#fffaf0',padding:4},
 selected:{backgroundColor:'#a8edbb',borderColor:'#69be89'},
 dark:{backgroundColor:'#053e36',borderColor:'#053e36',paddingHorizontal:11,minHeight:30},
 darkText:{color:'white'},disabled:{opacity:.5},
 label:{fontWeight:'800',color:'#083e35',textAlign:'center'},
 heading:{fontSize:25,fontWeight:'900',color:'#083e35',textAlign:'center',marginVertical:5},
 grid:{flexDirection:'row',direction:'rtl',flexWrap:'wrap',justifyContent:'space-between',rowGap:8},
 card:{width:'49%',borderWidth:1,borderColor:'#d6ba7e',borderRadius:13,backgroundColor:'#fffbf3',alignItems:'center',gap:4,padding:5},
 wide:{width:'100%'},artBox:{width:'100%',height:121,alignItems:'center',justifyContent:'center',overflow:'hidden',borderRadius:9},
 ribbonArt:{height:62},art:{width:'100%',height:'100%'},
 play:{position:'absolute',left:7,top:6,borderRadius:20,padding:4,color:'white',backgroundColor:'#092121da'},
 shade:{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#1026208c'},
 modal:{flexGrow:0,width:'90%',maxHeight:'89%',backgroundColor:'#fff8ec',borderRadius:16,borderColor:'#c4a35e',borderWidth:1},
 content:{padding:12,gap:8},preview:{height:170,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 previewAvatar:{width:'100%',height:'100%'},initial:{color:'#fff',fontSize:27,fontWeight:'800'}
});

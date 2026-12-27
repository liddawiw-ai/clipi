import {GiftCreateButton,OwnerGiftForm,useGiftCatalog} from './GiftCatalog';
import {repeatRingSegments,repeatElapsed} from './gift-repeat.mjs';
import {giftQuantityPresets,giftQuantityCost} from './room-gift-presentation.mjs';
import {luckGiftOdds} from './room-video-gifts.mjs';
import DiamondFundingChoice from './DiamondFundingChoice';
import {ui as appText} from './interface-language.mjs';
import GiftMark from './GiftMark';
import {theme} from './ClipiTheme';
import {royalRoom as royalColors} from './royal-room-ui.mjs';
import React, {useEffect, useRef, useState} from 'react';
import {BackHandler,FlatList,Image,Modal,Platform,ScrollView,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';

export function RoomAction({icon,label,active,expanded,testID,onPress,children,royal=false,gold=false,caption,disabled=false}) {
  return <TouchableOpacity testID={testID} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{selected:active,expanded,disabled}} disabled={disabled} onPress={onPress}
    style={[s.action,active&&s.active,royal&&s.royalAction,royal&&active&&s.royalActive,royal&&gold&&s.royalGift,disabled&&s.disabled]}>
    {children||<Text selectable={false} style={[s.glyph,active&&s.activeGlyph,royal&&s.royalGlyph,gold&&s.royalGoldGlyph]}>{icon}</Text>}
    {royal&&caption&&<Text selectable={false} numberOfLines={1} style={[s.royalCaption,gold&&s.royalGoldGlyph]}>{caption}</Text>}
  </TouchableOpacity>;
}

export function RoomOption({title, onPress, disabled}) {
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} style={[s.option,disabled&&s.disabled]} onPress={onPress}>
    <Text selectable={false} style={s.optionText}>{title}</Text>
  </TouchableOpacity>;
}

function GiftRecipientChoice({person,selected,onSelect,request}) {
  const [photo,setPhoto]=useState(null);
  useEffect(()=>{
    if(person.avatar)return;
    let active=true;
    request.current('giftRecipient',{recipient:person.uid}).then(data=>{
      if(active && data?.recipient?.uid===person.uid)setPhoto(data.recipient.avatar);
    }).catch(()=>{});
    return ()=>{active=false};
  },[person.uid,person.avatar,request]);
  const portrait=person.avatar||photo;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={person.name}
    accessibilityState={{selected}} onPress={()=>onSelect(person.uid)}
    style={s.recipientChoice}>
    <View style={[s.recipientRing,selected&&s.selectedRecipient]}>
      {portrait?.startsWith('data:image/')?<Image accessible={false} source={{uri:portrait}} style={s.recipientPhoto}/>:
        <Text style={s.recipientInitial}>{portrait||Array.from(person.name||'👤')[0]}</Text>}
    </View>
    <Text numberOfLines={1} style={[s.recipientName,selected&&s.chosenName]}>{person.name}</Text>
  </TouchableOpacity>;
}

export function GiftRecipients({people,target,userId,act,onSelect,allowSelf=false}) {
  const request=useRef(act);
  request.current=act;
  const others=people.filter(person=>person.uid!==userId);
  const selfSelected=target===userId;
  return <>
    {allowSelf&&<TouchableOpacity testID="room-gift-self" accessibilityRole="button"
      accessibilityState={{selected:selfSelected}} onPress={()=>onSelect(userId)}
      style={[s.selfGift,selfSelected&&s.selectedGift]}>
      <Text style={s.walletText}>{appText('إهداء لنفسي')}{selfSelected?' ✓':''}</Text>
    </TouchableOpacity>}
    {others.length>0&&<FlatList horizontal testID="room-gift-recipients" style={s.recipients}
      keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
      data={others} extraData={target} initialNumToRender={6} maxToRenderPerBatch={5} windowSize={3}
      keyExtractor={person=>person.uid} renderItem={({item})=>
        <GiftRecipientChoice person={item} selected={item.uid===target} request={request} onSelect={onSelect}/>}/>}
  </>;
}

export function RoomGiftSheet({visible, inRoom, recipientPicker, gifts, allLabel, translate, copy, recipient, recipientReady, recipientAvatar, balance, feedback, onWallet, onShop, onClose, onSend, funding, luckTest, children}) {
  const nativeModal=inRoom&&Platform.OS==='android';
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(()=>{
    if(!visible||nativeModal)return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      close.current();
      return true;
    });
    return ()=>subscription.remove();
  },[visible,nativeModal]);
  if(!visible)return null;
  const sheet=<View testID="room-gift-sheet" style={s.overlay} accessibilityViewIsModal>
    <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={onClose}/>
    <GiftPanelBoundary translate={translate} onClose={onClose}>
      <GiftPanel recipientPicker={recipientPicker} gifts={gifts} allLabel={allLabel} translate={translate} copy={copy}
        recipient={recipient} recipientReady={recipientReady} recipientAvatar={recipientAvatar} onWallet={onWallet} onShop={onShop}
        balance={balance} feedback={feedback} onClose={onClose} onSend={onSend} luckTest={luckTest} funding={funding}>{children}</GiftPanel>
    </GiftPanelBoundary>
  </View>;
  if(!nativeModal)return sheet;
  return <Modal visible transparent hardwareAccelerated animationType="fade" onRequestClose={onClose}>
    {sheet}
  </Modal>;
}

export function RepeatRoomGift({record,seconds,busy,translate,onRepeat}) {
  const [progress,setProgress]=useState(()=>repeatElapsed(record,record.pending?record.submittedAt:Date.now()));
  useEffect(()=>{
    const tick=()=>setProgress(repeatElapsed(record,record.pending?record.submittedAt:Date.now()));
    tick();if(record.pending)return;const timer=setInterval(tick,50);return()=>clearInterval(timer);
  },[record]);
  return <View testID="room-repeat-gift" pointerEvents="box-none" style={s.repeatGift}>
    <TouchableOpacity testID="room-repeat-send" accessibilityRole="button" disabled={busy}
      accessibilityState={{busy,disabled:busy}} accessibilityLabel={translate('إعادة إرسال الهدية')+' '+translate(record.gift[1])+' × '+record.quantity+' · '+record.cost+' 💎 · '+record.recipientName}
      onPress={onRepeat} style={s.repeatCircle}>
      <View pointerEvents="none" style={s.repeatFace}>
        <View style={s.repeatGloss}/><View style={s.repeatGlint}/>
        <Text style={s.repeatSeconds}>{busy?'…':seconds}</Text>
        <Text style={s.repeatCaption}>{translate('إعادة الإرسال')}</Text>
      </View>
      <View pointerEvents="none" style={StyleSheet.absoluteFillObject} testID="room-repeat-progress">
        {repeatRingSegments(progress).map(({angle,elapsed},i)=><View key={i} style={[s.repeatRingSpoke,{transform:[{rotate:angle+'deg'}]}]}><View style={[s.repeatRingMark,elapsed&&s.repeatRingElapsed]}/></View>)}
      </View>
    </TouchableOpacity>
    <Text numberOfLines={1} style={s.repeatCost}>{record.quantity} × · {record.cost.toLocaleString()} 💎</Text>
    <Text numberOfLines={1} style={s.repeatRecipient}>{record.recipientName}</Text>
  </View>;
}

// Only receives verified owner test results from the private local room state.
export function OwnerTrialGiftResult({outcome,translate,onDismiss}) {
  const [expanded,setExpanded]=useState(false);
  return <View testID="owner-trial-gift-result" pointerEvents="box-none" style={s.trialGiftResult}>
    <View accessibilityLiveRegion="polite" style={s.trialGiftCard}>
      <Text style={s.trialGiftHeading}>{translate('اختبار المالك برصيد تجريبي')} · {translate('نتيجة تجريبية')}</Text>
      <Text style={s.trialGiftMultiplier}>×{outcome.multiplier.toLocaleString()}</Text>
      <Text style={s.trialGiftAward}>{translate('المكافأة')} · {outcome.award.toLocaleString()} 💎</Text>
      <View style={s.trialGiftActions}>
        <TouchableOpacity testID="owner-trial-gift-details" accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={s.trialGiftAction}>
          <Text style={s.trialGiftActionText}>{translate('تفاصيل النتيجة')} {expanded?'▴':'▾'}</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="owner-trial-gift-dismiss" accessibilityRole="button" onPress={onDismiss} style={s.trialGiftAction}>
          <Text style={s.trialGiftActionText}>{translate('إغلاق')}</Text>
        </TouchableOpacity>
      </View>
      {expanded&&<View testID="owner-trial-gift-split" style={s.trialGiftDetails}>
        <Text style={s.trialGiftDetailText}>{translate('للمضيف')} · {outcome.hostShare.toLocaleString()} 💎</Text>
        <Text style={s.trialGiftDetailText}>{translate('للتطبيق')} · {outcome.platformShare.toLocaleString()} 💎</Text>
      </View>}
    </View>
  </View>;
}

class GiftPanelBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(error){console.warn('Gift panel could not render',error.name);}
  render(){
    if(!this.state.failed)return this.props.children;
    return <View style={s.sheet}>
      <View style={s.sheetHeading}>
        <Text accessibilityRole="alert" style={[s.title,s.errorTitle]}>{this.props.translate('تعذّر فتح صندوق الهدايا. أغلقه وحاول مجددًا.')}</Text>
        <RoomAction icon="×" label={this.props.translate('إغلاق')} onPress={this.props.onClose}/>
      </View>
    </View>;
  }
}

function GiftPanel({recipientPicker, gifts:baseGifts, allLabel, translate, copy, recipient, recipientReady, recipientAvatar, balance, feedback, onWallet, onShop, onClose, onSend, funding, luckTest, children}) {
  const {gifts,owner,refresh}=useGiftCatalog(baseGifts);
  const [editing,setEditing]=useState(false);
  const [category,setCategory]=useState(allLabel);
  const [selected,setSelected]=useState(null);
  const [quantity,setQuantity]=useState(1);
  const [pending,setPending]=useState(false);
  const sending=useRef(false);
  const categories=[allLabel,...new Set(gifts.map(gift=>gift[4]))];
  const luckSelected=Boolean(luckTest&&(selected?.[4]==='هدايا الحظ'||category==='هدايا الحظ'));
  const luckReady=selected?.[4]==='هدايا الحظ'&&luckTest?.balance>=selected[2]&&luckTest?.fund>=selected[2]*10;

  useEffect(()=>{if(selected&&!gifts.includes(selected))setSelected(null);},[gifts,selected]);
  const total=selected&&!luckSelected?giftQuantityCost(selected[2],quantity):null;
  const insufficient=!luckSelected&&total!==null&&Number.isSafeInteger(balance)&&balance<total;
  const canSend=Boolean(selected && gifts.includes(selected) && !pending && (luckSelected?luckReady:recipientReady&&total!==null&&!insufficient));
  const status=pending?translate("جارٍ إرسال الهدية"):feedback||
    (!luckSelected&&!recipientReady?translate("اختر مستلمًا للهدية"):insufficient?translate(copy.insufficient||"رصيد الماس المشترى غير كافٍ"):'');
  async function send(){
    if(!canSend||sending.current)return;
    sending.current=true;
    setPending(true);
    try{await onSend(selected,luckSelected?1:quantity)}finally{sending.current=false;setPending(false)}
  }
  if(editing&&owner)return <View style={s.sheet}>
    <OwnerGiftForm translate={translate} onCancel={()=>setEditing(false)}
      onCreated={()=>{refresh();setEditing(false);setCategory(allLabel);}}/>
  </View>;
  return <View style={s.sheet}>
    <View style={s.sheetHeading}>
      {!recipientPicker&&(recipientAvatar?.startsWith('data:image/jpeg;base64,')
        ?<Image accessibilityLabel={recipient} source={{uri:recipientAvatar}} style={{width:44,height:44,borderRadius:22}}/>
        :<Text accessibilityLabel={recipient} style={{fontSize:27}}>{recipientAvatar||'👤'}</Text>)}
      <View style={{flex:1}}>
        <Text accessibilityRole="header" style={s.title}>{appText(copy.title)}</Text>
        <Text numberOfLines={1} style={s.sub}>{recipient}</Text>
      </View>
      <RoomAction testID="room-gift-close" icon="×" label={appText(copy.close)} onPress={onClose}/>
    </View>
    {funding&&!luckSelected&&<DiamondFundingChoice {...funding} disabled={pending}/>}
    {owner&&<GiftCreateButton translate={translate} disabled={pending} onPress={()=>setEditing(true)}/>}
    {recipientPicker}
    <ScrollView horizontal style={s.tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabContent}>
      {categories.map(item=><TouchableOpacity key={item} accessibilityRole="tab"
        disabled={pending} accessibilityState={{selected:category===item}} onPress={()=>{
          setCategory(item);
          if(item!==allLabel&&selected?.[4]!==item){setSelected(null);setQuantity(1);}
        }} style={[s.tab,category===item&&s.active]}>
        <Text style={[s.sub,category===item&&s.activeGlyph]}>{translate(item)}</Text>
      </TouchableOpacity>)}
    </ScrollView>
    <FlatList testID="room-gift-grid" style={s.catalog}
      keyboardShouldPersistTaps="handled" numColumns={5} initialNumToRender={16} maxToRenderPerBatch={12}
      data={gifts.filter(gift=>category===allLabel||category===gift[4])} keyExtractor={gift=>gift[1]}
      columnWrapperStyle={s.gridRow} renderItem={({item:gift})=>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{selected:selected===gift}}
          disabled={pending} onPress={()=>{setSelected(gift);setQuantity(1);}} style={[s.gift,selected===gift&&s.selectedGift]}>
          {selected===gift&&<Text accessible={false} style={s.check}>✓</Text>}
          <GiftMark gift={gift} size={25}/>
          <Text numberOfLines={2} style={s.giftName}>{translate(gift[1])}</Text>
          <Text style={s.price}>{gift[2]} 💎</Text>
        </TouchableOpacity>}
    />
    {!luckSelected&&<View style={s.quantityPanel} testID="room-gift-quantity-panel">
      <Text style={s.quantityTotal} accessibilityLiveRegion="polite">{translate('الكمية')} · {translate('الإجمالي')} {total===null?'—':total.toLocaleString()} 💎</Text>
      <View style={s.quantityRow} accessibilityRole="radiogroup">
        {giftQuantityPresets.map(count=><TouchableOpacity key={count} testID={'room-gift-quantity-'+count} accessibilityRole="radio"
          accessibilityLabel={translate('الكمية')+' '+count} accessibilityState={{selected:quantity===count,disabled:pending||!selected}} disabled={pending||!selected}
          onPress={()=>setQuantity(count)} style={[s.quantityButton,quantity===count&&s.quantityActive,!selected&&s.disabled]}>
          <Text style={[s.quantityText,quantity===count&&s.activeGlyph]}>{count.toLocaleString()}</Text>
        </TouchableOpacity>)}
      </View>
    </View>}
    {luckSelected&&<Text style={s.sub}>
      {translate('اختبار المالك برصيد تجريبي')} · {translate('صندوق الجوائز')} {luckTest.fund.toLocaleString()} 💎
      {'\n'}{luckGiftOdds.map(({multiplier,chance})=>'×'+multiplier+' '+chance+'%').join(' · ')}
      {selected?.[4]==='هدايا الحظ'&&!luckReady&&'\n'+translate('الرصيد أو صندوق التجربة لا يكفي')}
    </Text>}
    {children}
    {!!status&&<Text accessibilityLiveRegion="polite" style={s.giftStatus}>{status}</Text>}
    <View style={s.footer}>
      {!luckSelected&&<TouchableOpacity accessibilityRole="button" disabled={pending} onPress={onWallet} style={s.edgeAction}>
        <Text style={s.walletText}>{appText(copy.wallet)}</Text>
      </TouchableOpacity>}
      <View style={s.funds}>
        <Text style={s.balance}>{appText(luckSelected?'رصيد التجربة':copy.balance)} · {(luckSelected?luckTest.balance:balance)??'…'} 💎</Text>
        {onShop&&!luckSelected&&<TouchableOpacity accessibilityRole="button" disabled={pending} onPress={onShop} style={s.shop}>
          <Text style={s.shopText}>{appText(copy.shop)}</Text>
        </TouchableOpacity>}
      </View>
      <TouchableOpacity testID="room-gift-send" accessibilityRole="button" disabled={!canSend}
        accessibilityState={{disabled:!canSend,busy:pending}}
        style={[s.edgeAction,s.sendAction,!canSend&&s.disabled]} onPress={send}>
        <Text style={s.sendText}>{appText(luckSelected?'جرّب الهدية':copy.send)}</Text>
      </TouchableOpacity>
    </View>
  </View>;
}

const s=StyleSheet.create({
  repeatGift:{position:'absolute',bottom:112,left:10,zIndex:180,elevation:36,alignItems:'center',width:86},
  repeatCircle:{width:80,height:80,borderRadius:40,backgroundColor:'#7C350A',alignItems:'center',justifyContent:'center',shadowColor:'#1C1106',shadowOpacity:.7,shadowRadius:5,shadowOffset:{width:0,height:4},elevation:8},
  repeatFace:{width:66,height:66,borderRadius:33,backgroundColor:'#EC6A12',borderColor:'#FFB966',borderWidth:2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  repeatGloss:{position:'absolute',top:1,left:3,right:3,height:28,borderRadius:22,backgroundColor:'#FFAA46'},
  repeatGlint:{position:'absolute',top:5,left:13,right:13,height:7,borderRadius:8,backgroundColor:'rgba(255,241,204,.65)'},
  repeatRingSpoke:{position:'absolute',left:38,top:0,width:4,height:80,alignItems:'center'},
  repeatRingMark:{width:4,height:6,borderRadius:2,backgroundColor:'#FFE0A5'},repeatRingElapsed:{backgroundColor:'#98501A'},
  repeatSeconds:{fontSize:24,fontWeight:'800',color:'#FFF',textShadowColor:'#6A2C05',textShadowRadius:3,textShadowOffset:{width:0,height:1}},repeatCaption:{fontSize:9,color:'#FFF',fontWeight:'700',textAlign:'center'},
  repeatCost:{maxWidth:86,fontSize:11,fontWeight:'700',color:'#FFF',textShadowColor:'#000',textShadowRadius:3,textShadowOffset:{width:0,height:1}},repeatRecipient:{maxWidth:86,fontSize:10,color:'#FFF',textShadowColor:'#000',textShadowRadius:3,textShadowOffset:{width:0,height:1}},
  trialGiftResult:{position:'absolute',top:'16%',left:20,right:20,zIndex:140,elevation:28},
  trialGiftCard:{padding:12,borderRadius:14,borderWidth:1,borderColor:royalColors.gold,backgroundColor:'#122B2A',alignItems:'center'},
  trialGiftHeading:{color:royalColors.gold,fontSize:13,fontWeight:'700'},trialGiftMultiplier:{color:'#FFF',fontSize:32,fontWeight:'800'},
  trialGiftAward:{color:'#FFF',fontSize:17,fontWeight:'700'},trialGiftActions:{flexDirection:'row',justifyContent:'space-between',gap:10},
  trialGiftAction:{minHeight:44,justifyContent:'center',paddingHorizontal:12},trialGiftActionText:{color:'#F8D87D',fontSize:13,fontWeight:'700'},
  trialGiftDetails:{alignSelf:'stretch',borderTopWidth:1,borderTopColor:'#335751',paddingTop:6},trialGiftDetailText:{color:'#DDD',fontSize:13,textAlign:'center'},
  royalAction:{width:46,height:46,borderRadius:23,backgroundColor:'#1C393B',borderWidth:1,borderColor:royalColors.outline,gap:0},
  royalActive:{borderColor:'#91DABE99',backgroundColor:'#244D48'},
  royalGift:{width:51,height:48,borderRadius:13,backgroundColor:'#E4C16B',borderColor:'#F9E5AA',borderWidth:1.5,elevation:2},
  royalGlyph:{fontSize:17,color:royalColors.gold,fontWeight:'800'},royalCaption:{fontSize:8,fontWeight:'700',color:royalColors.muted,maxWidth:43,textAlign:'center'},
  royalGoldGlyph:{color:royalColors.ink},
  action:{width:40,height:42,borderRadius:13,backgroundColor:'transparent',alignItems:'center',justifyContent:'center'},
  glyph:{fontSize:19,fontWeight:'800',color:theme.accent,},
  active:{backgroundColor:'transparent',borderBottomColor:theme.accent},
  activeGlyph:{color:theme.accent,fontWeight:'800'},
  option:{width:'100%',minHeight:44,padding:8,borderRadius:0,backgroundColor:'transparent',justifyContent:"center",borderBottomWidth:1,borderBottomColor:theme.line,alignItems:'stretch',paddingHorizontal:4,paddingVertical:8},
  optionText:{color:theme.ink,fontSize:15,fontWeight:'600',textAlign:'auto'},
  overlay:{...StyleSheet.absoluteFillObject,zIndex:150,elevation:30,justifyContent:'flex-end',backgroundColor:theme.scrim},
  gridRow:{justifyContent:'flex-start'},
  errorTitle:{flex:1},
  sheet:{backgroundColor:'#fff',borderTopLeftRadius:26,borderTopRightRadius:26,padding:14,maxHeight:'88%',borderWidth:1,borderColor:theme.line},
  sheetHeading:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},
  title:{fontSize:20,fontWeight:'800',color:theme.ink},
  sub:{fontSize:12,color:theme.secondary},
  selfGift:{minHeight:44,flexShrink:0,paddingHorizontal:12,marginBottom:6,justifyContent:'center',
    alignItems:'center',borderRadius:10,borderWidth:1,borderColor:theme.line},
  recipients:{flexGrow:0,flexShrink:0,marginBottom:6},
  recipientChoice:{width:68,alignItems:'center',paddingHorizontal:3,paddingVertical:2},
  recipientRing:{width:36,height:36,borderRadius:18,borderWidth:2,borderColor:'transparent',alignItems:'center',justifyContent:'center',overflow:'hidden'},
  selectedRecipient:{borderColor:theme.accent},recipientPhoto:{width:30,height:30,borderRadius:15},
  recipientInitial:{fontSize:16,color:theme.ink},recipientName:{maxWidth:'100%',fontSize:12,color:theme.ink,textAlign:'center'},
  chosenName:{color:theme.accent,fontWeight:'800'},
  tabs:{flexGrow:0,maxHeight:43,marginBottom:8},
  tabContent:{alignItems:'center',gap:6},
  tab:{backgroundColor:'transparent',paddingVertical:8,paddingHorizontal:11,borderRadius:0,borderBottomWidth:1,borderBottomColor:theme.line},
  catalog:{maxHeight:234,minHeight:50,flexGrow:0,flexShrink:1},
  quantityPanel:{flexShrink:0,paddingTop:6},quantityRow:{flexDirection:'row',alignItems:'center',gap:3},
  quantityTotal:{color:theme.ink,fontSize:13,fontWeight:'700',marginBottom:3},quantityButton:{flex:1,minWidth:0,minHeight:44,borderRadius:9,borderWidth:1,borderColor:theme.line,alignItems:'center',justifyContent:'center'},quantityActive:{borderColor:theme.accent,backgroundColor:theme.mint},quantityText:{color:theme.ink,fontSize:13,fontWeight:'700'},
  gift:{width:'20%',minHeight:83,marginBottom:5,backgroundColor:theme.canvas,borderWidth:1,borderColor:theme.line,borderRadius:12,padding:4,alignItems:'center'},
  check:{position:'absolute',top:2,right:5,color:theme.accent,fontSize:15,fontWeight:'900'},
  selectedGift:{borderColor:theme.accent,backgroundColor:theme.mint},
  giftIcon:{fontSize:23},
  giftName:{fontSize:12,fontWeight:'700',color:theme.ink,textAlign:'center'},
  price:{fontSize:11,color:theme.secondary,marginTop:3},
  giftStatus:{flexShrink:0,color:theme.ink,fontSize:13,marginTop:4},
  footer:{direction:'ltr',flexDirection:'row',flexShrink:0,alignItems:'center',justifyContent:'space-between',gap:8,
    marginTop:8,paddingTop:5,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:theme.line},
  edgeAction:{minWidth:44,minHeight:44,paddingHorizontal:6,alignItems:'center',justifyContent:'center',backgroundColor:'transparent'},
  funds:{flex:1,alignItems:'center',justifyContent:'center'},
  balance:{color:theme.ink,fontSize:12,textAlign:'center'},
  walletText:{color:theme.accent,fontSize:14,fontWeight:'700'},
  sendAction:{backgroundColor:'#A74716',borderRadius:12,paddingHorizontal:12},
  sendText:{color:'#FFF',fontSize:15,fontWeight:'800'},
  shop:{paddingHorizontal:8,paddingVertical:4},shopText:{color:theme.gold,fontSize:12,fontWeight:'700'},
  disabled:{opacity:.48},
});

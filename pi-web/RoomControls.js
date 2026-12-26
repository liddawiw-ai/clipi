import {GiftCreateButton,GiftEditButton,OwnerGiftEditor,OwnerGiftForm,useGiftCatalog} from './GiftCatalog';
import {giftQuantityPresets} from '../room-gift-presentation.mjs';
import {sameGiftEdition,giftEditionMessage} from './gift-edition.mjs';
import {luckGiftOdds} from '../room-video-gifts.mjs';
import {interfaceLocale,ui as appText} from './interface-language.mjs';
import GiftMark from './GiftMark';
import {theme} from './ClipiTheme';
import React, {useEffect, useRef, useState} from 'react';
import {FlatList, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions} from 'react-native';

export function RoomAction({icon, label, active, onPress,children,gold=false,disabled=false}) {
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{selected:!!active,disabled}} disabled={disabled} onPress={onPress}
    style={[s.action,active&&s.active,gold&&s.goldAction,disabled&&s.disabled]}>
    {children||<Text style={[s.glyph,active&&s.activeGlyph]}>{icon}</Text>}
  </TouchableOpacity>;
}

export function RoomOption({title, onPress, disabled}) {
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} style={[s.option,disabled&&s.disabled]} onPress={onPress}>
    <Text style={s.optionText}>{title}</Text>
  </TouchableOpacity>;
}

function useParticipantPortrait(person,own,request) {
  const [photo,setPhoto]=useState(null);
  useEffect(()=>{
    if(person.avatar||own||!request.current)return;
    let active=true;
    request.current('giftRecipient',{recipient:person.uid}).then(data=>{
      if(active && data?.recipient?.uid===person.uid)setPhoto(data.recipient.avatar);
    }).catch(()=>{});
    return ()=>{active=false};
  },[person.uid,person.avatar,own,request]);
  return person.avatar||photo;
}

function ParticipantPortrait({portrait,name,selected=false}){
  return <View style={[s.recipientRing,selected&&s.selectedRecipient]}>
    {portrait?.startsWith('data:image/')?<Image accessible={false} source={{uri:portrait}} style={s.recipientPhoto}/>:
      <Text style={s.recipientInitial}>{portrait||Array.from(name||'👤')[0]}</Text>}
  </View>;
}

export function RoomParticipantButton({person,own,act,onPress,testID}){
  const request=useRef(act);
  request.current=act;
  const portrait=useParticipantPortrait(person,own,request);
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('خيارات المشارك')+' · '+person.name}
    testID={testID} style={s.participant} onPress={()=>onPress({...person,avatar:portrait})}>
    <ParticipantPortrait portrait={portrait} name={person.name}/>
    <Text selectable dataSet={{clipiSelectable:'true'}} numberOfLines={1} style={s.participantName}>{person.name}</Text>
  </TouchableOpacity>;
}

function GiftRecipientChoice({person,selected,own,ineligible,onSelect,request}) {
  const portrait=useParticipantPortrait(person,own,request);
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={ineligible?person.name+' · '+giftEditionMessage(interfaceLocale()):person.name}
    aria-pressed={selected} accessibilityState={{selected,disabled:own||ineligible}} disabled={own||ineligible} onPress={()=>onSelect(person.uid)}
    style={[s.recipientChoice,ineligible&&s.disabled]}>
    <ParticipantPortrait portrait={portrait} name={person.name} selected={selected}/>
    <Text selectable dataSet={{clipiSelectable:'true'}} numberOfLines={1} style={[s.recipientName,selected&&s.chosenName]}>{person.name}</Text>
  </TouchableOpacity>;
}

export function GiftRecipients({people,target,userId,act,onSelect,allowSelf=false}) {
  const request=useRef(act);
  request.current=act;
  return <FlatList horizontal testID="room-gift-recipients" style={s.recipients}
    keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
    data={people} extraData={target} initialNumToRender={6} maxToRenderPerBatch={5} windowSize={3}
    keyExtractor={person=>person.uid} renderItem={({item})=>
      <GiftRecipientChoice person={item} selected={item.uid===target} own={item.uid===userId&&!allowSelf} ineligible={!sameGiftEdition(userId,item.uid)}
        request={request} onSelect={onSelect}/>}/>;
}

// Present the already settled founder-only simulated result. No roll, award,
 // balance change, or odds are performed by this component.
export function LuckGiftTrialResult({receipt,translate}){
  if(!receipt)return null;
  const quantity=receipt.multiplier.toLocaleString(interfaceLocale());
  const award=receipt.award.toLocaleString(interfaceLocale());
  return <View testID="luck-gift-trial-result" pointerEvents="none" accessibilityLiveRegion="polite" style={s.luckResult}>
    <Text style={s.trialTag}>{translate('اختبار المالك برصيد تجريبي')}</Text>
    <Text style={s.trialMultiplier}>{translate('نتيجة تجريبية')} · ×{quantity}</Text>
    <Text style={s.trialReward}>{translate('المكافأة')} {award} 💎 {receipt.award===0?'· '+translate('لا توجد مكافأة'):''}</Text>
    {receipt.details&&<Text style={s.trialTag}>{translate('للمضيف')} {receipt.hostShare.toLocaleString(interfaceLocale())} · {translate('للتطبيق')} {receipt.platformShare.toLocaleString(interfaceLocale())}</Text>}
    <Text style={s.trialTag}>{translate('ليست رصيدًا حقيقيًا')}</Text>
  </View>;
}

export function RoomGiftSheet({visible, recipientPicker, gifts, allLabel, translate, copy, recipient, recipientId, recipientReady, recipientAvatar, balance, moralBalance, onWallet, onShop, onClose, onSend, luckTest, children}) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.overlay}>
      <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={onClose}/>
      {visible&&<GiftPanel recipientPicker={recipientPicker} gifts={gifts} allLabel={allLabel} translate={translate} copy={copy}
        recipient={recipient} recipientId={recipientId} recipientReady={recipientReady} recipientAvatar={recipientAvatar} onWallet={onWallet} onShop={onShop} balance={balance} moralBalance={moralBalance} onClose={onClose} onSend={onSend} luckTest={luckTest}>{children}</GiftPanel>}
    </View>
  </Modal>;
}

function GiftPanel({recipientPicker, gifts:baseGifts, allLabel, translate, copy, recipient, recipientId, recipientReady, recipientAvatar, balance, moralBalance, onWallet, onShop, onClose, onSend, luckTest, children}) {
  const {gifts,owner,refresh}=useGiftCatalog(baseGifts);
  const compact=useWindowDimensions().height<650;
  const [editing,setEditing]=useState(false);
  const [category,setCategory]=useState(allLabel);
  const [selected,setSelected]=useState(null);
  const [quantity,setQuantity]=useState(1);
  const [pending,setPending]=useState(false);
  const [confirmKey,setConfirmKey]=useState(null);
  const [moral,setMoral]=useState(false);
  const sending=useRef(false);
  const categories=[allLabel,...new Set(gifts.map(gift=>gift[4]))];
  const luckSelected=Boolean(luckTest&&(selected?.[4]==='هدايا الحظ'||category==='هدايا الحظ'));
  const luckReady=selected?.[4]==='هدايا الحظ'&&luckTest?.balance>=selected[2]&&luckTest?.fund>=selected[2]*10;

  const available=luckSelected?luckTest.balance:moral?moralBalance:balance;
  const total=selected?selected[2]*quantity:0;
  const validTotal=Number.isSafeInteger(total)&&total>0&&giftQuantityPresets.includes(quantity);
  const insufficient=!luckSelected&&selected&&Number.isSafeInteger(available)&&available<total;
  const canSend=Boolean(selected&&!pending&&(luckSelected?luckReady:recipientReady&&validTotal&&!insufficient));
  const largeGift=!luckSelected&&quantity>1&&(quantity>=16||total>=100000);
  const currentKey=JSON.stringify([selected?.[1],selected?.[2],recipientId??recipient,moral,quantity]);
  const confirming=largeGift&&confirmKey===currentKey;
  useEffect(()=>{setConfirmKey(null)},[currentKey]);
  async function send(confirmed=false){
    if(!canSend||sending.current)return;
    if(largeGift&&!confirmed){setConfirmKey(currentKey);return;}
    if(largeGift&&!confirming)return;
    setConfirmKey(null);
    sending.current=true;
    setPending(true);
    try{await onSend(selected,moral,quantity)}finally{sending.current=false;setPending(false)}
  }
  if(editing==='edit'&&owner)return <View style={s.sheet}><OwnerGiftEditor translate={translate} onCancel={()=>setEditing(false)} onSaved={()=>{refresh();setEditing(false);setSelected(null);setCategory(allLabel);}}/></View>;
  if(editing&&owner)return <View style={s.sheet}>
    <OwnerGiftForm translate={translate} onCancel={()=>setEditing(false)}
      onCreated={()=>{refresh();setEditing(false);setCategory(allLabel);}}/>
  </View>;
  return <View style={[s.sheet,compact&&s.compactSheet]}>
    <View style={s.sheetHeading}>
      {!recipientPicker&&(recipientAvatar?.startsWith('data:image/jpeg;base64,')
        ?<Image accessibilityLabel={recipient} source={{uri:recipientAvatar}} style={{width:44,height:44,borderRadius:22}}/>
        :<Text accessibilityLabel={recipient} style={{fontSize:27}}>{recipientAvatar||'👤'}</Text>)}
      <View style={{flex:1}}>
        <Text accessibilityRole="header" style={s.title}>{appText(copy.title)}</Text>
        <Text numberOfLines={1} style={s.sub}>{recipient}</Text>
      </View>
      <RoomAction icon="×" label={appText(copy.close)} onPress={onClose}/>
    </View>
    {owner&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><GiftCreateButton translate={translate} disabled={pending} onPress={()=>setEditing(true)}/><GiftEditButton translate={translate} disabled={pending} onPress={()=>setEditing('edit')}/></View>}
    {recipientPicker}
    {!luckSelected&&Number.isSafeInteger(moralBalance)&&<TouchableOpacity accessibilityRole="button"
      accessibilityState={{selected:moral,disabled:pending}} disabled={pending}
      onPress={()=>setMoral(value=>!value)} style={[s.tab,moral&&s.active]}>
      <Text style={[s.sub,moral&&s.activeGlyph]}>{translate('رصيد تفاعلي')} · {moralBalance.toLocaleString()} 💎 {moral?' ✓':''}</Text>
    </TouchableOpacity>}
    <ScrollView horizontal style={s.tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabContent}>
      {categories.map(item=><TouchableOpacity key={item} accessibilityRole="tab"
        disabled={pending} accessibilityState={{selected:category===item}} onPress={()=>{
          setCategory(item);
          if(item!==allLabel&&selected?.[4]!==item){setSelected(null);setQuantity(1);}
        }} style={[s.tab,category===item&&s.active]}>
        <Text style={[s.sub,category===item&&s.activeGlyph]}>{translate(item)}</Text>
      </TouchableOpacity>)}
    </ScrollView>
    <ScrollView style={s.catalog} contentContainerStyle={s.grid} keyboardShouldPersistTaps="handled">
      {gifts.filter(gift=>category===allLabel||category===gift[4]).map(gift=>
        <TouchableOpacity key={gift[1]} accessibilityRole="button" accessibilityState={{selected:selected===gift}}
          disabled={pending} onPress={()=>{setSelected(gift);setQuantity(1);setConfirmKey(null);}} style={[s.gift,selected===gift&&s.selectedGift]}>
          {selected===gift&&<Text accessible={false} style={s.check}>✓</Text>}
          <GiftMark gift={gift} size={25}/>
          <Text numberOfLines={2} style={s.giftName}>{(interfaceLocale()==='ar'?gift[7]?.nameAr:gift[7]?.nameEn)||translate(gift[1])}</Text>
          <Text style={s.price}>{gift[2]} 💎</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
    {!luckSelected&&<View testID="gift-quantity-presets" style={s.quantityPanel}>
      <View style={s.quantityHeading}>
        <Text style={s.quantityTitle}>{translate('الكمية')}</Text>
        <Text accessibilityLiveRegion="polite" style={s.quantityTotal}>{selected?translate('الإجمالي')+' '+(validTotal?total.toLocaleString():'—')+' 💎':translate('اختر هدية')}</Text>
      </View>
      <View style={s.quantityPresets}>
        {giftQuantityPresets.map(count=><TouchableOpacity key={count} accessibilityRole="radio" accessibilityLabel={translate('الكمية')+' '+count.toLocaleString()}
          accessibilityState={{selected:quantity===count,disabled:pending||!selected}} disabled={pending||!selected}
          onPress={()=>{setQuantity(count);setConfirmKey(null)}} style={[s.quantityButton,quantity===count&&s.active,pending||!selected?s.disabled:null]}>
          <Text style={[s.quantityText,quantity===count&&s.activeGlyph]}>×{count.toLocaleString()}</Text>
        </TouchableOpacity>)}
      </View>
    </View>}
    {confirming&&<View testID="gift-quantity-confirmation" style={s.quantityConfirm}>
      <Text accessibilityLiveRegion="polite" style={s.quantityTitle}>{translate('تأكيد إرسال الهدايا')} · {recipient}</Text>
      <Text style={s.quantityTotal}>{quantity.toLocaleString()} × {(interfaceLocale()==='ar'?selected?.[7]?.nameAr:selected?.[7]?.nameEn)||translate(selected?.[1]||'')} · {translate('الإجمالي')} {total.toLocaleString()} 💎</Text>
      <View style={s.confirmActions}>
        <TouchableOpacity accessibilityRole="button" onPress={()=>setConfirmKey(null)} style={s.quantityButton}><Text style={s.quantityText}>{translate('إلغاء')}</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" disabled={!canSend} onPress={()=>send(true)} style={[s.quantityButton,s.active,!canSend&&s.disabled]}><Text style={s.activeGlyph}>{translate('تأكيد الإرسال')}</Text></TouchableOpacity>
      </View>
    </View>}
    {luckSelected&&<Text style={s.sub}>
      {translate('اختبار المالك برصيد تجريبي')} · {translate('صندوق الجوائز')} {luckTest.fund.toLocaleString()} 💎
      {'\n'}{luckGiftOdds.map(({multiplier,chance})=>'×'+multiplier+' '+chance+'%').join(' · ')}
      {selected?.[4]==='هدايا الحظ'&&!luckReady&&'\n'+translate('الرصيد أو صندوق التجربة لا يكفي')}
    </Text>}
    {children}
    {insufficient&&<Text accessibilityLiveRegion="polite" style={s.sub}>{translate(moral?"الرصيد التفاعلي غير كافٍ":"رصيد الماس المشترى غير كافٍ")}</Text>}
    <View style={s.footer}>
      {!luckSelected&&<TouchableOpacity accessibilityRole="button" disabled={pending} onPress={onWallet} style={s.edgeAction}>
        <Text style={s.walletText}>{appText(copy.wallet)}</Text>
      </TouchableOpacity>}
      <View style={s.funds}>
        <Text style={s.balance}>{appText(luckSelected?'رصيد التجربة':moral?'رصيد تفاعلي':copy.balance)} · {Number.isSafeInteger(available)?available.toLocaleString():available??'…'} 💎</Text>
        {onShop&&!luckSelected&&<TouchableOpacity accessibilityRole="button" disabled={pending} onPress={onShop} style={s.shop}>
          <Text style={s.shopText}>{appText(copy.shop)}</Text>
        </TouchableOpacity>}
      </View>
      <TouchableOpacity accessibilityRole="button" disabled={!canSend||confirming}
        accessibilityState={{disabled:!canSend||confirming,busy:pending}}
        style={s.edgeAction} onPress={()=>send()}>
        <Text style={[s.sendText,(!canSend||confirming)&&s.inactive]}>{appText(luckSelected?'جرّب الهدية':copy.send)}</Text>
      </TouchableOpacity>
    </View>
  </View>;
}

const s=StyleSheet.create({
  action:{width:36,height:38,borderRadius:19,backgroundColor:'rgba(31,65,61,.65)',borderWidth:1,borderColor:'rgba(200,181,125,.36)',alignItems:'center',justifyContent:'center'},
  goldAction:{backgroundColor:'#dcb66a',borderColor:'#fbe3a1',borderWidth:1},
  glyph:{fontSize:17,fontWeight:'800',color:'#f7e6b6',},
  active:{backgroundColor:'#2c6051',borderColor:'#7fe2b5'},
  activeGlyph:{color:'#c4ffdc',fontWeight:'800'},
  option:{width:'100%',minHeight:44,padding:8,borderRadius:0,backgroundColor:'transparent',justifyContent:"center",borderBottomWidth:1,borderBottomColor:theme.line,alignItems:'stretch',paddingHorizontal:4,paddingVertical:8},
  optionText:{color:theme.ink,fontSize:15,fontWeight:'600',textAlign:'auto'},
  overlay:{flex:1,justifyContent:'flex-end',backgroundColor:theme.scrim},
  sheet:{backgroundColor:theme.paper,borderTopLeftRadius:26,borderTopRightRadius:26,padding:14,maxHeight:'72%',borderWidth:1,borderColor:theme.line},
  sheetHeading:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},
  title:{fontSize:20,fontWeight:'800',color:theme.ink},
  sub:{fontSize:12,color:theme.secondary},
  recipients:{flexGrow:0,flexShrink:0,marginBottom:6},
  participant:{minHeight:44,flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:3,borderRadius:9,backgroundColor:theme.paper},
  participantName:{fontSize:12,flexShrink:1,color:theme.ink},
  recipientChoice:{width:68,alignItems:'center',paddingHorizontal:3,paddingVertical:2},
  recipientRing:{width:36,height:36,borderRadius:18,borderWidth:2,borderColor:'transparent',alignItems:'center',justifyContent:'center',overflow:'hidden'},
  selectedRecipient:{borderColor:theme.accent},recipientPhoto:{width:30,height:30,borderRadius:15},
  recipientInitial:{fontSize:16,color:theme.ink},recipientName:{maxWidth:'100%',fontSize:12,color:theme.ink,textAlign:'center'},
  chosenName:{color:theme.accent,fontWeight:'800'},
  tabs:{flexGrow:0,maxHeight:43,marginBottom:8},
  tabContent:{alignItems:'center',gap:6},
  tab:{backgroundColor:'transparent',paddingVertical:8,paddingHorizontal:11,borderRadius:0,borderBottomWidth:1,borderBottomColor:theme.line},
  catalog:{maxHeight:234,minHeight:48,flexShrink:1},
  compactSheet:{maxHeight:'92%'},
  quantityPanel:{flexShrink:0,marginTop:4,gap:4},
  luckResult:{position:'absolute',top:96,left:'12%',right:'12%',zIndex:90,elevation:8,alignItems:'center',gap:4,padding:10,borderRadius:14,borderWidth:1,borderColor:'#d7b768',backgroundColor:'#132a35f5'},
  trialTag:{color:'#e2e9eb',fontSize:12,textAlign:'center'},trialMultiplier:{color:'#ffdf8b',fontSize:21,fontWeight:'900',textAlign:'center'},trialReward:{color:'#fff',fontSize:16,fontWeight:'800',textAlign:'center'},
  quantityHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:3},
  quantityTitle:{color:theme.ink,fontSize:13,fontWeight:'800'},quantityTotal:{color:theme.ink,fontSize:13,fontWeight:'800'},
  quantityPresets:{flexDirection:'row',flexWrap:'wrap',gap:3},quantityButton:{flexGrow:1,minWidth:37,minHeight:40,paddingHorizontal:4,borderWidth:1,borderColor:theme.line,borderRadius:9,backgroundColor:theme.canvas,justifyContent:'center',alignItems:'center'},
  quantityText:{color:theme.ink,fontSize:13,fontWeight:'800'},quantityConfirm:{position:'absolute',zIndex:4,elevation:4,left:14,right:14,bottom:62,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.accent,borderRadius:10,padding:9,gap:5},confirmActions:{flexDirection:'row',gap:6},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},
  gift:{width:'24%',minHeight:83,marginBottom:5,backgroundColor:theme.canvas,borderWidth:1,borderColor:theme.line,borderRadius:12,padding:4,alignItems:'center'},
  check:{position:'absolute',top:2,right:5,color:theme.accent,fontSize:15,fontWeight:'900'},
  selectedGift:{borderColor:theme.accent,backgroundColor:theme.mint},
  giftIcon:{fontSize:23},
  giftName:{fontSize:12,fontWeight:'700',color:theme.ink,textAlign:'center'},
  price:{fontSize:11,color:theme.secondary,marginTop:3},
  footer:{direction:'ltr',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,
    marginTop:8,paddingTop:5,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:theme.line},
  edgeAction:{minWidth:44,minHeight:44,paddingHorizontal:6,alignItems:'center',justifyContent:'center',backgroundColor:'transparent'},
  funds:{flex:1,alignItems:'center',justifyContent:'center'},
  balance:{color:theme.ink,fontSize:12,textAlign:'center'},
  walletText:{color:theme.accent,fontSize:14,fontWeight:'700'},
  sendText:{color:theme.accent,fontSize:15,fontWeight:'800'},
  inactive:{color:theme.secondary},
  shop:{paddingHorizontal:8,paddingVertical:4},shopText:{color:theme.gold,fontSize:12,fontWeight:'700'},
  disabled:{opacity:.48},
});

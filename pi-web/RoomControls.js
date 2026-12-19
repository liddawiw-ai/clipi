import {GiftCreateButton,OwnerGiftForm,SelectedGiftEditor,useGiftCatalog} from './GiftCatalog';
import {giftQuantities} from '../room-gift-presentation.mjs';
import {luckGiftOdds} from '../room-video-gifts.mjs';
import {ui as appText} from './interface-language.mjs';
import GiftMark from './GiftMark';
import {theme} from './ClipiTheme';
import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {FlatList, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';

export function RoomAction({icon, label, active, onPress,children,testID}) {
  return <TouchableOpacity testID={testID} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={active==null?undefined:{selected:active}} onPress={onPress}
    style={[s.action,active&&s.active]}>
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
    <Text numberOfLines={1} style={s.participantName}>{person.name}</Text>
  </TouchableOpacity>;
}

function GiftRecipientChoice({person,selected,own,onSelect,request}) {
  const portrait=useParticipantPortrait(person,own,request);
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={person.name}
    aria-pressed={selected} accessibilityState={{selected,disabled:own}} disabled={own} onPress={()=>onSelect(person.uid)}
    style={s.recipientChoice}>
    <ParticipantPortrait portrait={portrait} name={person.name} selected={selected}/>
    <Text numberOfLines={1} style={[s.recipientName,selected&&s.chosenName]}>{person.name}</Text>
  </TouchableOpacity>;
}

export function GiftRecipients({people,target,userId,act,onSelect,allowSelf=false}) {
  const request=useRef(act);
  request.current=act;
  return <FlatList horizontal testID="room-gift-recipients" style={s.recipients}
    keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
    data={people} extraData={target} initialNumToRender={6} maxToRenderPerBatch={5} windowSize={3}
    keyExtractor={person=>person.uid} renderItem={({item})=>
      <GiftRecipientChoice person={item} selected={item.uid===target} own={item.uid===userId&&!allowSelf}
        request={request} onSelect={onSelect}/>}/>;
}

export function RoomGiftSheet({visible, recipientPicker, gifts, allLabel, translate, copy, recipient, recipientReady, recipientAvatar, balance, moralBalance, onWallet, onShop, onClose, onSend, luckTest, children}) {
  // Pi Browser embeds this React Native Web screen inside its own WebView.
  // Render the sheet in the room tree rather than relying on a native Modal portal.
  if(!visible||typeof document==='undefined'||!document.body)return null;
  return createPortal(<View pointerEvents="auto" testID="pi-room-gift-overlay" style={s.giftOverlayRoot}>
    <View pointerEvents="auto" style={s.overlay}>
      <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={onClose}/>
      <GiftPanel recipientPicker={recipientPicker} gifts={gifts} allLabel={allLabel} translate={translate} copy={copy}
        recipient={recipient} recipientReady={recipientReady} recipientAvatar={recipientAvatar} onWallet={onWallet} onShop={onShop} balance={balance} moralBalance={moralBalance} onClose={onClose} onSend={onSend} luckTest={luckTest}>{children}</GiftPanel>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="إغلاق صندوق الهدايا والعودة"
        testID="pi-room-gift-emergency-close" onPress={onClose} style={s.modalClose}>
        <Text style={s.modalCloseText}>✕  رجوع</Text>
      </TouchableOpacity>
    </View>
  </View>,document.body);
}

function GiftPanel({recipientPicker, gifts:baseGifts, allLabel, translate, copy, recipient, recipientReady, recipientAvatar, balance, moralBalance, onWallet, onShop, onClose, onSend, luckTest, children}) {
  const {gifts,owner,refresh}=useGiftCatalog(baseGifts);
  const [editing,setEditing]=useState(false);
  const [category,setCategory]=useState(allLabel);
  const [selected,setSelected]=useState(null);
  const [quantity,setQuantity]=useState(1);
  const [pending,setPending]=useState(false);
  const [moral,setMoral]=useState(false);
  const sending=useRef(false);
  const categories=[allLabel,...new Set(gifts.map(gift=>gift[4]))];
  const luckSelected=Boolean(luckTest&&(selected?.[4]==='هدايا الحظ'||category==='هدايا الحظ'));
  const luckReady=selected?.[4]==='هدايا الحظ'&&luckTest?.balance>=selected[2]&&luckTest?.fund>=selected[2]*10;

  const available=luckSelected?luckTest.balance:moral?moralBalance:balance;
  const insufficient=!luckSelected&&selected&&Number.isSafeInteger(available)&&available<selected[2]*quantity;
  const canSend=Boolean(selected && !pending && (luckSelected?luckReady:recipientReady&&(!moral||!insufficient)));
  async function send(){
    if(!canSend||sending.current)return;
    sending.current=true;
    setPending(true);
    try{await onSend(selected,moral,quantity)}finally{sending.current=false;setPending(false)}
  }
  if(editing&&owner){
    const Editor=editing===true?OwnerGiftForm:SelectedGiftEditor;
    return <View style={s.sheet}>
      <Editor id={editing===true?undefined:editing} translate={translate} onCancel={()=>setEditing(false)}
        onCreated={()=>{refresh();setEditing(false);setCategory(allLabel);setSelected(null);}}/>
    </View>;
  }
  return <View style={s.sheet}>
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
    {owner&&<GiftCreateButton translate={translate} disabled={pending} onPress={()=>setEditing(true)}/>}
    {owner&&selected?.[7]&&/^[0-9a-f-]{36}$/.test(selected[3])&&<TouchableOpacity accessibilityRole="button"
      style={s.tab} disabled={pending} onPress={()=>setEditing(selected[3])}>
      <Text style={s.sub}>{translate('تعديل الهدية')}</Text>
    </TouchableOpacity>}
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
          if(item!==allLabel&&selected?.[4]!==item)setSelected(null);
        }} style={[s.tab,category===item&&s.active]}>
        <Text style={[s.sub,category===item&&s.activeGlyph]}>{translate(item)}</Text>
      </TouchableOpacity>)}
    </ScrollView>
    <ScrollView style={s.catalog} contentContainerStyle={s.grid} keyboardShouldPersistTaps="handled">
      {gifts.filter(gift=>category===allLabel||category===gift[4]).map(gift=>
        <TouchableOpacity key={gift[1]} accessibilityRole="button" accessibilityState={{selected:selected===gift}}
          disabled={pending} onPress={()=>{setSelected(gift);setQuantity(1);}} style={[s.gift,selected===gift&&s.selectedGift]}>
          {selected===gift&&<Text accessible={false} style={s.check}>✓</Text>}
          <GiftMark gift={gift} size={25}/>
          <Text numberOfLines={2} style={s.giftName}>{translate(gift[1])}</Text>
          <Text style={s.price}>{gift[2]} 💎</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
    {selected&&!luckSelected&&<View>
      <Text style={s.sub}>{translate('الكمية')} · {translate('الإجمالي')} {(selected[2]*quantity).toLocaleString()} 💎</Text>
      <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
        {giftQuantities.map(count=><TouchableOpacity key={count} accessibilityRole="radio"
          accessibilityState={{selected:quantity===count}} disabled={pending}
          onPress={()=>setQuantity(count)} style={[s.tab,quantity===count&&s.active]}>
          <Text style={[s.sub,quantity===count&&s.activeGlyph]}>{count.toLocaleString()}</Text>
        </TouchableOpacity>)}
      </ScrollView>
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
      <TouchableOpacity accessibilityRole="button" disabled={!canSend}
        accessibilityState={{disabled:!canSend,busy:pending}}
        style={s.edgeAction} onPress={send}>
        <Text style={[s.sendText,!canSend&&s.inactive]}>{appText(luckSelected?'جرّب الهدية':copy.send)}</Text>
      </TouchableOpacity>
    </View>
  </View>;
}

const s=StyleSheet.create({
  action:{width:40,height:42,borderRadius:13,backgroundColor:'transparent',alignItems:'center',justifyContent:'center'},
  glyph:{fontSize:19,fontWeight:'800',color:theme.accent,},
  active:{backgroundColor:'transparent',borderBottomColor:theme.accent},
  activeGlyph:{color:theme.accent,fontWeight:'800'},
  option:{width:'100%',minHeight:44,padding:8,borderRadius:0,backgroundColor:'transparent',justifyContent:"center",borderBottomWidth:1,borderBottomColor:theme.line,alignItems:'stretch',paddingHorizontal:4,paddingVertical:8},
  optionText:{color:theme.ink,fontSize:15,fontWeight:'600',textAlign:'auto'},
  // A body-level fixed layer avoids clipping by the room/WebView layout.
  // Explicit viewport dimensions make the hit target reliable on Pi Browser WebViews.
  giftOverlayRoot:{position:'fixed',top:0,right:0,bottom:0,left:0,width:'100vw',height:'100vh',zIndex:2147483000,elevation:9999,backgroundColor:'transparent'},
  overlay:{position:'absolute',top:0,right:0,bottom:0,left:0,width:'100%',height:'100%',justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,0.58)'},
  modalClose:{position:'absolute',top:12,right:14,minHeight:46,minWidth:92,paddingHorizontal:14,
    borderRadius:24,backgroundColor:'#260C49',borderWidth:1,borderColor:'#FFFFFF',
    alignItems:'center',justifyContent:'center',zIndex:9999,elevation:30},
  modalCloseText:{color:'#FFFFFF',fontSize:15,fontWeight:'900'},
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
  catalog:{maxHeight:234,minHeight:80},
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

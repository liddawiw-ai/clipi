import {GiftCreateButton,OwnerGiftForm,useGiftCatalog} from './GiftCatalog';
import {giftQuantities} from './room-gift-presentation.mjs';
import {luckGiftOdds} from './room-video-gifts.mjs';
import DiamondFundingChoice from './DiamondFundingChoice';
import {ui as appText} from './interface-language.mjs';
import GiftMark from './GiftMark';
import {theme} from './ClipiTheme';
import {SafeAreaView} from 'react-native-safe-area-context';
import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, FlatList, Image, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';

export function RoomAction({icon, label, active, expanded, testID, onPress,children}) {
  return <TouchableOpacity testID={testID} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{selected:active,expanded}} onPress={onPress}
    style={[s.action,active&&s.active]}>
    {children||<Text style={[s.glyph,active&&s.activeGlyph]}>{icon}</Text>}
  </TouchableOpacity>;
}

export function RoomOption({title, onPress, disabled}) {
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} style={[s.option,disabled&&s.disabled]} onPress={onPress}>
    <Text style={s.optionText}>{title}</Text>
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
  const fullPage=inRoom&&Platform.OS==='android';
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(()=>{
    if(!visible||fullPage)return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      close.current();
      return true;
    });
    return ()=>subscription.remove();
  },[visible,fullPage]);
  if(!visible)return null;
  const panel=<GiftPanelBoundary translate={translate}>
    <GiftPanel fullPage={fullPage} recipientPicker={recipientPicker} gifts={gifts} allLabel={allLabel} translate={translate} copy={copy}
      recipient={recipient} recipientReady={recipientReady} recipientAvatar={recipientAvatar} onWallet={onWallet} onShop={onShop}
      balance={balance} feedback={feedback} onClose={onClose} onSend={onSend} luckTest={luckTest} funding={funding}>{children}</GiftPanel>
  </GiftPanelBoundary>;
  const backButton=<TouchableOpacity accessibilityRole="button" accessibilityLabel={translate('إغلاق صندوق الهدايا والعودة')}
    testID="room-gift-emergency-close" onPress={onClose} style={[s.modalClose,fullPage&&s.roomClose]}>
    <Text style={s.modalCloseText}>{translate('رجوع')}  ✕</Text>
  </TouchableOpacity>;
  if(fullPage)return <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={onClose}>
    <SafeAreaView testID="room-gift-page" style={s.roomPage} accessibilityViewIsModal>
      {backButton}
      {panel}
    </SafeAreaView>
  </Modal>;
  return <View style={s.overlay} accessibilityViewIsModal>
    <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={onClose}/>
    {panel}
    {backButton}
  </View>;
}

class GiftPanelBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(error){console.warn('Gift panel could not render',error.name);}
  render(){
    if(!this.state.failed)return this.props.children;
    return <View style={s.sheet}>
      <Text accessibilityRole="alert" style={s.title}>{this.props.translate('تعذّر فتح صندوق الهدايا. أغلقه وحاول مجددًا.')}</Text>
    </View>;
  }
}

function GiftPanel({fullPage, recipientPicker, gifts:baseGifts, allLabel, translate, copy, recipient, recipientReady, recipientAvatar, balance, feedback, onWallet, onShop, onClose, onSend, funding, luckTest, children}) {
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
  const insufficient=!luckSelected&&selected&&Number.isSafeInteger(balance)&&balance<selected[2]*quantity;
  const canSend=Boolean(selected && gifts.includes(selected) && !pending && (!luckSelected||luckReady));
  const status=pending?translate("جارٍ إرسال الهدية"):feedback||
    (!luckSelected&&!recipientReady?translate("اختر مستلمًا للهدية"):insufficient?translate(copy.insufficient||"رصيد الماس المشترى غير كافٍ"):'');
  async function send(){
    if(!canSend||sending.current)return;
    sending.current=true;
    setPending(true);
    try{await onSend(selected,quantity)}finally{sending.current=false;setPending(false)}
  }
  if(editing&&owner)return <View style={[s.sheet,fullPage&&s.roomPanel]}>
    <OwnerGiftForm translate={translate} onCancel={()=>setEditing(false)}
      onCreated={()=>{refresh();setEditing(false);setCategory(allLabel);}}/>
  </View>;
  return <View style={[s.sheet,fullPage&&s.roomPanel]}>
    <View style={s.sheetHeading}>
      {!recipientPicker&&(recipientAvatar?.startsWith('data:image/jpeg;base64,')
        ?<Image accessibilityLabel={recipient} source={{uri:recipientAvatar}} style={{width:44,height:44,borderRadius:22}}/>
        :<Text accessibilityLabel={recipient} style={{fontSize:27}}>{recipientAvatar||'👤'}</Text>)}
      <View style={{flex:1}}>
        <Text accessibilityRole="header" style={s.title}>{appText(copy.title)}</Text>
        <Text numberOfLines={1} style={s.sub}>{recipient}</Text>
      </View>
      {!fullPage&&<RoomAction icon="×" label={appText(copy.close)} onPress={onClose}/>}
    </View>
    {funding&&!luckSelected&&<DiamondFundingChoice {...funding} disabled={pending}/>}
    {owner&&<GiftCreateButton translate={translate} disabled={pending} onPress={()=>setEditing(true)}/>}
    {recipientPicker}
    <ScrollView horizontal style={s.tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabContent}>
      {categories.map(item=><TouchableOpacity key={item} accessibilityRole="tab"
        disabled={pending} accessibilityState={{selected:category===item}} onPress={()=>{
          setCategory(item);
          if(item!==allLabel&&selected?.[4]!==item)setSelected(null);
        }} style={[s.tab,category===item&&s.active]}>
        <Text style={[s.sub,category===item&&s.activeGlyph]}>{translate(item)}</Text>
      </TouchableOpacity>)}
    </ScrollView>
    <FlatList key={fullPage?'room-catalog':'gift-catalog'} testID="room-gift-grid" style={[s.catalog,fullPage&&s.roomCatalog]}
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
  action:{width:40,height:42,borderRadius:13,backgroundColor:'transparent',alignItems:'center',justifyContent:'center'},
  glyph:{fontSize:19,fontWeight:'800',color:theme.accent,},
  active:{backgroundColor:'transparent',borderBottomColor:theme.accent},
  activeGlyph:{color:theme.accent,fontWeight:'800'},
  option:{width:'100%',minHeight:44,padding:8,borderRadius:0,backgroundColor:'transparent',justifyContent:"center",borderBottomWidth:1,borderBottomColor:theme.line,alignItems:'stretch',paddingHorizontal:4,paddingVertical:8},
  optionText:{color:theme.ink,fontSize:15,fontWeight:'600',textAlign:'auto'},
  overlay:{...StyleSheet.absoluteFillObject,zIndex:150,elevation:30,justifyContent:'flex-end',backgroundColor:theme.scrim},
  roomPage:{flex:1,backgroundColor:theme.paper},
  roomClose:{position:'relative',top:0,right:0,alignSelf:'flex-end',marginHorizontal:14,marginVertical:6},
  roomPanel:{flex:1,maxHeight:undefined,borderWidth:0,paddingTop:8,minHeight:0},
  roomCatalog:{flex:1,maxHeight:undefined,minHeight:0},
  gridRow:{justifyContent:'flex-start'},
  modalClose:{position:'absolute',top:12,right:14,minHeight:46,minWidth:92,
    paddingHorizontal:14,borderRadius:24,backgroundColor:'#260C49',borderWidth:1,borderColor:'#FFFFFF',
    alignItems:'center',justifyContent:'center',zIndex:9999,elevation:30},
  modalCloseText:{color:'#FFFFFF',fontSize:15,fontWeight:'900'},
  sheet:{backgroundColor:'#fff',borderTopLeftRadius:26,borderTopRightRadius:26,padding:14,maxHeight:'72%',borderWidth:1,borderColor:theme.line},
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
  catalog:{maxHeight:234,minHeight:80},
  gift:{width:'24%',minHeight:83,marginBottom:5,backgroundColor:theme.canvas,borderWidth:1,borderColor:theme.line,borderRadius:12,padding:4,alignItems:'center'},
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

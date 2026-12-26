import React,{useEffect,useRef,useState} from 'react';
import {Image,Keyboard,Modal,ScrollView,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {chatStickers,chatEmoji,validSticker,stickerLabels} from './chat-stickers.mjs';
import {stickerArt} from './chat-sticker-art.mjs';
import {interfaceLocale} from './interface-language.mjs';
export function StickerImage({id,size=84}){
 if(!validSticker(id))return null;
 return <Image accessible accessibilityLabel={chatStickers[id]} source={{uri:stickerArt[id]}} style={{width:size,height:size,resizeMode:'contain'}}/>;
}
export function StickerDraft({id,onRemove,disabled}){
 if(!validSticker(id))return null;
 const l=stickerLabels(interfaceLocale());
 return <View style={s.draft}><StickerImage id={id} size={47}/><Text style={s.label}>{l[1]}</Text><Pressable accessibilityRole="button" accessibilityLabel={l[3]} onPress={onRemove} disabled={disabled} style={s.close}><Text style={s.label}>×</Text></Pressable></View>;
}
export default function ChatStickerPicker({disabled,onEmoji,onSticker}){
 const [open,setOpen]=useState(false),[tab,setTab]=useState(0);
 const l=stickerLabels(interfaceLocale()),dismiss=()=>setOpen(false),selectionLocked=useRef(false);
 function pick(kind,value){if(disabled||selectionLocked.current)return;selectionLocked.current=true;dismiss();(kind==="emoji"?onEmoji:onSticker)(value)}
 useEffect(()=>{if(disabled)setOpen(false)},[disabled]);
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={l[0]+' / '+l[1]} testID="chat-sticker-picker" disabled={disabled} onPress={()=>{Keyboard.dismiss();selectionLocked.current=false;setTab(0);setOpen(true);}} style={[s.trigger,disabled&&{opacity:.4}]}><Text style={s.triggerText}>☺</Text></Pressable>
  {open&&!disabled&&<Modal visible transparent animationType="fade" onRequestClose={dismiss}>
   <View style={s.shade}><Pressable accessibilityLabel={l[2]} style={StyleSheet.absoluteFill} onPress={dismiss}/><View style={s.panel}>
    <View style={s.tabs}>{[0,1].map(i=><Pressable key={i} accessibilityRole="tab" accessibilityState={{selected:tab===i}} style={[s.tab,tab===i&&s.selected]} onPress={()=>setTab(i)}><Text style={s.label}>{l[i]}</Text></Pressable>)}<Pressable accessibilityRole="button" accessibilityLabel={l[2]} style={s.close} onPress={dismiss}><Text style={s.label}>×</Text></Pressable></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.grid}>{tab===0?chatEmoji.map(emoji=><Pressable accessibilityRole="button" accessibilityLabel={emoji} key={emoji} style={s.emoji} onPress={()=>pick("emoji",emoji)}><Text style={s.emojiText}>{emoji}</Text></Pressable>):Object.keys(chatStickers).map(id=><Pressable accessibilityRole="button" accessibilityLabel={l[1]+' '+chatStickers[id]} key={id} testID={'sticker-'+id} style={s.sticker} onPress={()=>pick("sticker",id)}><StickerImage id={id} size={64}/></Pressable>)}</ScrollView>
   </View></View>
  </Modal>}
 </>;
}
const s=StyleSheet.create({
 trigger:{minWidth:35,minHeight:39,alignItems:'center',justifyContent:'center'},triggerText:{fontSize:25,color:'#ffdb85',fontWeight:'800'},shade:{flex:1,justifyContent:'flex-end',backgroundColor:'#0007'},
 panel:{backgroundColor:'#14283c',borderTopLeftRadius:22,borderTopRightRadius:22,borderColor:'#53718b',borderWidth:1,padding:12,paddingBottom:24,maxHeight:'50%'},
 tabs:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:12},tab:{flex:1,borderRadius:13,padding:11,alignItems:'center',backgroundColor:'#203e52'},selected:{backgroundColor:'#3e657b',borderWidth:1,borderColor:'#ffda88'},
 label:{color:'#fff',fontSize:15,fontWeight:'700'},close:{width:42,height:42,borderRadius:12,backgroundColor:'#30495f',alignItems:'center',justifyContent:'center'},
 grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6},emoji:{width:41,height:41,borderRadius:10,backgroundColor:'#203e52',justifyContent:'center',alignItems:'center'},emojiText:{fontSize:24},
 sticker:{width:79,height:79,borderRadius:13,backgroundColor:'#203e52',alignItems:'center',justifyContent:'center'},draft:{flexDirection:'row',alignItems:'center',gap:8,padding:5,backgroundColor:'#203e52',borderRadius:10,alignSelf:'flex-start'}
});

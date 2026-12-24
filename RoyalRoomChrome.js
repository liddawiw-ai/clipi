import React from 'react';
import {StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {ui as appText,interfaceLocale} from './interface-language.mjs';
import {royalRoom as r} from './royal-room-ui.mjs';

// Native views only: ornament never receives a touch, covers a participant,
// or changes room media. A user's selected background is not replaced.
export function RoyalVoiceBackdrop(){
  return <View accessible={false} pointerEvents="none" style={s.backdrop}>
    <View style={s.royalGlow}/>
    <View style={s.innerGlow}/>
    <View style={[s.arch,{left:'4%',right:'4%',top:'9%',height:'78%',borderColor:'#CDBB8666'}]}/>
    <View style={[s.arch,{left:'8%',right:'8%',top:'13%',height:'70%',borderColor:'#D6C29242'}]}/>
    <View style={[s.arch,{left:'13%',right:'13%',top:'18%',height:'61%',borderColor:'#D4BD7B30'}]}/>
    <View style={[s.diamond,{left:20,top:'24%'}]}/><View style={[s.diamond,{right:20,top:'24%'}]}/>
  </View>;
}
// The existing native video stage still paints beneath these translucent
// bands. No video is cropped or re-encoded, and PK/video visits stay clickable.
export function RoyalVideoShade({split=false}){
  const bands=16;
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFillObject}>
    <View style={[s.topShade,{height:split?'11%':'19%'}]}>
      {Array.from({length:bands},(_,i)=><View key={i} style={{flex:1,backgroundColor:'#071C22',opacity:.60*(1-i/(bands-1))}}/>)}
    </View>
    <View style={[s.bottomShade,{height:split?'30%':'40%'}]}>
      {Array.from({length:bands},(_,i)=><View key={i} style={{flex:1,backgroundColor:'#061A20',opacity:.87*i/(bands-1)}}/>)}
    </View>
  </View>;
}
export function RoyalHeaderRow({audio,closeButton,count,onPeople,onMenu,children,live=true}){
  return <View style={s.line} testID="royal-room-header-line">
    {closeButton}
    <TouchableOpacity testID="royal-room-viewers" accessibilityRole="button" accessibilityLabel={appText(audio?'المشاركون':'المشاهدون')+' · '+(count??'…')}
      onPress={onPeople} disabled={!onPeople} style={s.counter}>
      <Text style={s.counterIcon}>{audio?'♟':'◉'}</Text>
      <Text style={s.counterText} numberOfLines={1}>{count==null?'…':count.toLocaleString(interfaceLocale())}</Text>
    </TouchableOpacity>
    {!audio&&live&&<View testID="royal-room-live" accessibilityLabel={appText('بث مباشر')} style={s.live}>
      <Text style={s.liveText}>LIVE</Text>
    </View>}
    <View style={s.identity}>{children}</View>
    {!!onMenu&&<TouchableOpacity testID="royal-room-overflow" accessibilityRole="button" accessibilityLabel={appText('إعدادات الغرفة')} onPress={onMenu} style={s.menu}>
      <Text style={s.menuGlyph}>⋮</Text>
    </TouchableOpacity>}
  </View>;
}
const s=StyleSheet.create({
  backdrop:{...StyleSheet.absoluteFillObject,overflow:'hidden',backgroundColor:r.canvas},
  royalGlow:{position:'absolute',width:'108%',height:'66%',left:'-4%',top:'1%',borderRadius:240,backgroundColor:'#39644B55'},
  innerGlow:{position:'absolute',left:'15%',right:'15%',top:'9%',height:'43%',borderRadius:170,backgroundColor:'#D8BF7412'},
  arch:{position:'absolute',borderWidth:1.2,borderBottomWidth:0,borderTopLeftRadius:210,borderTopRightRadius:210},
  diamond:{position:'absolute',width:24,height:24,transform:[{rotate:'45deg'}],borderWidth:1,borderColor:'#D4BD7B40'},
  topShade:{position:'absolute',left:0,right:0,top:0},
  bottomShade:{position:'absolute',left:0,right:0,bottom:0},
  line:{direction:'ltr',flexDirection:'row',alignItems:'flex-start',gap:5,width:'100%',minHeight:44},
  identity:{flex:1,minWidth:0,alignItems:'flex-end',justifyContent:'center'},
  counter:{marginTop:3,height:35,minWidth:49,maxWidth:88,paddingHorizontal:8,borderRadius:18,backgroundColor:'#112E32D9',borderWidth:1,borderColor:r.outline,
    flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},
  menu:{marginTop:3,height:35,width:35,flexShrink:0,borderRadius:18,backgroundColor:'#112E32D9',borderWidth:1,borderColor:r.outline,
    alignItems:'center',justifyContent:'center'},
  menuGlyph:{fontSize:24,fontWeight:'800',color:r.gold,lineHeight:27},
  counterIcon:{fontSize:15,color:r.gold,fontWeight:'700'},
  counterText:{color:r.white,fontSize:12,fontWeight:'800',flexShrink:1},
  live:{marginTop:7,paddingHorizontal:8,paddingVertical:5,borderRadius:7,backgroundColor:r.live},
  liveText:{fontSize:11,fontWeight:'900',letterSpacing:.5,color:'#FFF'}
});

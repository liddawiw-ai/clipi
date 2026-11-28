import {ui,isRTL} from './interface-language.mjs';
import React from 'react';
import {StyleSheet,Text,View} from 'react-native';

export function RoomTermsNotice({onRead,obscured,onImage=false}){
  if(obscured)return null;
  const ink=onImage?s.onImage:s.onLight;
  return <View testID="room-guidelines" style={s.notice}>
    <Text style={[s.ink,ink,isRTL()?s.ar:s.en]}>{ui("احترم المشاركين وخصوصيتهم. شارك فقط ما تملك إذنًا ببثّه. تُرسل الهدايا من الماس المشترى.")}</Text>
    <View style={[s.links,{justifyContent:isRTL()?'flex-end':'flex-start'}]}>
      <Text accessibilityRole="link" style={[s.ink,ink,s.link]} onPress={()=>onRead('terms')}>{ui('شروط الخدمة')}</Text>
      <Text accessibilityRole="link" style={[s.ink,ink,s.link]} onPress={()=>onRead('privacy')}>{ui('سياسة الخصوصية')}</Text>
    </View>
  </View>;
}
const s=StyleSheet.create({
  notice:{flexShrink:0,paddingHorizontal:12,paddingVertical:4,backgroundColor:'transparent'},
  links:{flexDirection:'row',flexWrap:'wrap',gap:12,paddingTop:2},
  ink:{fontSize:11,lineHeight:15,fontWeight:'600'},
  onLight:{color:'#15352e',textShadowColor:'rgba(255,255,255,.95)',textShadowOffset:{width:0,height:1},textShadowRadius:3},
  onImage:{color:'#fff',textShadowColor:'#000',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  link:{fontWeight:'800',textDecorationLine:'underline'},
  ar:{textAlign:'right',writingDirection:'rtl'},en:{textAlign:'left',writingDirection:'ltr'}
});

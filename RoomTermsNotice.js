import React from 'react';
import {Animated,StyleSheet,Text,View} from 'react-native';

export const liveCameraRule={
  en:'Nudity, smoking, and anyone under 18 appearing on camera are prohibited in live video.',
  ar:'يُمنع التعري والتدخين وظهور أي شخص دون 18 عامًا أمام الكاميرا في بث الفيديو المباشر.',
};

export function RoomTermsNotice({video,onRead,obscured,onLayout,shift,top}){
  if(obscured)return null;
  return <Animated.View pointerEvents="box-none" testID="room-guidelines" onLayout={onLayout}
    style={[styles.position,top!=null&&{top},shift!=null&&{transform:[{translateY:shift}]}]}>
    <View pointerEvents="box-none" style={styles.notice}>
      <Text accessibilityRole="link" accessibilityLanguage="en" onPress={()=>onRead('terms')} style={styles.heading}>Terms of Service</Text>
      <View pointerEvents="none"><Text accessibilityLanguage="en" style={styles.english}>{video?liveCameraRule.en:'Respect participants and share only what you have permission to broadcast.'}</Text></View>
      <Text accessibilityRole="link" accessibilityLanguage="en" onPress={()=>onRead('privacy')} style={styles.heading}>Privacy Policy</Text>
      <View pointerEvents="none"><Text accessibilityLanguage="en" style={styles.english}>LiveKit carries the audio and video you choose to share. Clipi processes room activity and chat.</Text></View>
      <Text accessibilityRole="link" accessibilityLanguage="ar" onPress={()=>onRead('terms')} style={[styles.heading,styles.arabicHeading]}>شروط الخدمة</Text>
      <View pointerEvents="none"><Text accessibilityLanguage="ar" style={styles.arabic}>{video?liveCameraRule.ar:'احترم المشاركين وشارك فقط ما تملك إذنًا ببثّه.'}</Text></View>
      <Text accessibilityRole="link" accessibilityLanguage="ar" onPress={()=>onRead('privacy')} style={[styles.heading,styles.rtl]}>سياسة الخصوصية</Text>
      <View pointerEvents="none"><Text accessibilityLanguage="ar" style={styles.arabic}>ينقل LiveKit الصوت والفيديو اللذين تختار مشاركتهما. ويعالج كليبي نشاط الغرف ورسائل الدردشة.</Text></View>
    </View>
  </Animated.View>;
}

const language={color:'#fff',fontSize:13,lineHeight:18,fontWeight:'700',textAlign:'center',
  textShadowColor:'#12100e',textShadowOffset:{width:0,height:1},textShadowRadius:3};
const styles=StyleSheet.create({
  position:{position:'absolute',top:'52%',left:12,right:12,alignItems:'center',zIndex:3},
  notice:{width:'100%',maxWidth:440,paddingHorizontal:10,paddingVertical:6,alignItems:'center'},
  heading:{...language,color:'#ffe6a3',fontSize:14,fontWeight:'800',textDecorationLine:'underline'},
  english:{...language,writingDirection:'ltr'},
  arabic:{...language,writingDirection:'rtl'},
  rtl:{writingDirection:'rtl'},
  arabicHeading:{writingDirection:'rtl',marginTop:5},
});

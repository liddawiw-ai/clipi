import React from 'react';
import {StyleSheet,Text,View} from 'react-native';

export function RoomTermsNotice({onRead,obscured}){
  if(obscured)return null;
  return <View pointerEvents="box-none" testID="room-guidelines" style={styles.position}>
    <View pointerEvents="box-none" style={styles.notice}>
      <Text style={styles.english}>
        <Text accessibilityRole="link" onPress={()=>onRead('terms')} style={styles.heading}>Terms of Service</Text>
        {'\n'}Respect participants and share only what you have permission to broadcast.
        {'\n'}<Text accessibilityRole="link" onPress={()=>onRead('privacy')} style={styles.heading}>Privacy Policy</Text>
        {'\n'}LiveKit carries the audio and video you choose to share. Clipi processes room activity and chat.
      </Text>
      <Text style={styles.arabic}>
        <Text accessibilityRole="link" onPress={()=>onRead('terms')} style={styles.heading}>شروط الخدمة</Text>
        {'\n'}احترم المشاركين وشارك فقط ما تملك إذنًا ببثّه.
        {'\n'}<Text accessibilityRole="link" onPress={()=>onRead('privacy')} style={styles.heading}>سياسة الخصوصية</Text>
        {'\n'}ينقل LiveKit الصوت والفيديو اللذين تختار مشاركتهما. ويعالج كليبي نشاط الغرف ورسائل الدردشة.
      </Text>
    </View>
  </View>;
}

const language={color:'#fff',fontSize:13,lineHeight:18,fontWeight:'600',textAlign:'center'};
const styles=StyleSheet.create({
  position:{position:'absolute',top:'52%',left:12,right:12,alignItems:'center',zIndex:3},
  notice:{width:'100%',maxWidth:440,paddingHorizontal:10,paddingVertical:6,borderRadius:8,backgroundColor:'rgba(0,0,0,0.72)'},
  heading:{fontSize:14,fontWeight:'800',textDecorationLine:'underline'},
  english:{...language,writingDirection:'ltr'},
  arabic:{...language,writingDirection:'rtl',marginTop:5},
});

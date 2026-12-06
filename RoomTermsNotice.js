import React from 'react';
import {StyleSheet,Text,TouchableOpacity,View} from 'react-native';

export function RoomTermsNotice({onRead}){
  return <View pointerEvents="box-none" style={styles.position}>
    <TouchableOpacity testID="room-guidelines" accessibilityRole="link"
      accessibilityLabel="Terms of Service · شروط الخدمة" onPress={()=>onRead('terms')} style={styles.link}>
      <Text style={[styles.text,styles.english]}>Terms of Service</Text>
      <Text style={[styles.text,styles.arabic]}>شروط الخدمة</Text>
    </TouchableOpacity>
  </View>;
}

const styles=StyleSheet.create({
  position:{position:'absolute',top:'54%',left:0,right:0,alignItems:'center'},
  link:{minHeight:44,justifyContent:'center',paddingHorizontal:14,paddingVertical:4},
  text:{color:'#fff',fontSize:16,fontWeight:'800',textAlign:'center',textDecorationLine:'underline',
    textShadowColor:'#000',textShadowOffset:{width:0,height:1},textShadowRadius:5},
  english:{writingDirection:'ltr'},
  arabic:{writingDirection:'rtl'},
});

import React from 'react';
import {Text,TouchableOpacity,View} from 'react-native';
import {ui} from './interface-language.mjs';

export default function PkAutoSearch({searching,busy,pending,onStart,onStop}){
  const label=ui(searching?'إيقاف البحث':'بحث تلقائي عن منافس');
  return <View style={{marginVertical:5}}>
    {searching&&!pending&&<Text accessibilityLiveRegion="polite" style={{color:'#173e38'}}>{ui('جارٍ البحث عن مضيف متاح…')}</Text>}
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} disabled={busy}
      onPress={searching?onStop:onStart} style={{alignSelf:'stretch',padding:11,borderRadius:10,backgroundColor:searching?'#694244':'#155f57'}}>
      <Text style={{color:'#fff',fontWeight:'700',textAlign:'center'}}>{label}</Text>
    </TouchableOpacity>
  </View>;
}

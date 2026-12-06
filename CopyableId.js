import React from 'react';
import {Alert,Clipboard,Platform,Text,ToastAndroid} from 'react-native';
import {ui} from './interface-language.mjs';

export default function CopyableId({id,children,style}){
  const value=typeof id==='string'||Number.isSafeInteger(id)?String(id).trim():'';
  if(!value)return <Text style={style}>{children}</Text>;

  function copy(){
    try{
      Clipboard.setString(value);
      if(Platform.OS==='android'){
        // Android 13 and later show the system clipboard preview.
        if(Number(Platform.Version)<33)ToastAndroid.show(ui('تم نسخ المعرّف'),ToastAndroid.SHORT);
      }else Alert.alert(ui('تم نسخ المعرّف'));
    }catch{
      Alert.alert(ui('تعذّر نسخ المعرّف'));
    }
  }

  return <Text style={style} onLongPress={copy} accessibilityHint={ui('اضغط مطولًا لنسخ المعرّف')}
    accessibilityActions={[{name:'copy',label:ui('نسخ المعرّف')}]}
    onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='copy')copy();}}>
    {children??value}
  </Text>;
}

import React from 'react';
import {Alert,Clipboard,Platform,StyleSheet,ToastAndroid,View} from 'react-native';
import {Pressable,Text,useControlSurface} from './ControlSurface';
import {ui} from './interface-language.mjs';

export default function CopyableId({id,children,style,showCopyButton=false}){
  const insideControl=useControlSurface();
  const value=typeof id==='string'||Number.isSafeInteger(id)?String(id).trim():'';
  if(!value||insideControl)return <Text selectable={false} style={style}>{children??value}</Text>;

  async function copy(){
    try{
      await Clipboard.setString(value);
      if(Platform.OS==='android'){
        // Android 13 and later show the system clipboard preview.
        if(Number(Platform.Version)<33)ToastAndroid.show(ui('تم نسخ المعرّف'),ToastAndroid.SHORT);
      }else Alert.alert(ui('تم نسخ المعرّف'));
    }catch{
      Alert.alert(ui('تعذّر نسخ المعرّف'));
    }
  }

  const label=<Text style={style} onLongPress={copy} accessibilityHint={ui('اضغط مطولًا لنسخ المعرّف')}
    accessibilityActions={[{name:'copy',label:ui('نسخ المعرّف')}]}
    onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='copy')copy();}}>
    {children??value}
  </Text>;
  if(!showCopyButton)return label;

  return <View style={styles.row}>
    {label}
    <Pressable accessibilityRole="button" accessibilityLabel={ui('نسخ معرّف الحساب')} onPress={copy} style={styles.button}>
      <Text style={[style,styles.buttonLabel]}>{ui('نسخ المعرّف')}</Text>
    </Pressable>
  </View>;
}

const styles=StyleSheet.create({
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:8},
  button:{minHeight:44,justifyContent:'center',paddingHorizontal:6},
  buttonLabel:{marginTop:0,textDecorationLine:'underline'}
});

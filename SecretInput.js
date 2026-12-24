import React,{useEffect,useState} from 'react';
import {AppState,StyleSheet,TextInput,View} from 'react-native';
import {Pressable} from './ControlSurface';
import {theme} from './ClipiTheme';
import {isRTL,ui} from './interface-language.mjs';

export default function SecretInput({style,value,onBlur,editable,...props}){
  const [visible,setVisible]=useState(false);
  const rtl=isRTL();
  useEffect(()=>{
    if(!value)setVisible(false);
  },[value]);
  useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>{
      if(state!=='active')setVisible(false);
    });
    return ()=>subscription.remove();
  },[]);
  return <View style={styles.field}>
    <TextInput {...props} value={value} editable={editable} secureTextEntry={!visible}
      onBlur={event=>{setVisible(false);onBlur?.(event);}}
      style={[style,styles.input,rtl?styles.padLeft:styles.padRight]}/>
    <Pressable accessibilityRole="button" accessibilityLabel={ui(visible?'إخفاء الرمز السري':'إظهار الرمز السري')}
      accessibilityState={{selected:visible,disabled:editable===false}} disabled={editable===false}
      style={[styles.toggle,rtl?styles.left:styles.right]} onPress={()=>setVisible(value=>!value)}>
      <View style={styles.eye}><View style={styles.pupil}/></View>
      {!visible&&<View style={styles.slash}/>}
    </Pressable>
  </View>;
}

const styles=StyleSheet.create({
  field:{position:'relative',alignSelf:'stretch'},input:{width:'100%'},
  padLeft:{paddingLeft:48},padRight:{paddingRight:48},left:{left:0},right:{right:0},
  toggle:{position:'absolute',top:0,bottom:0,width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  eye:{width:16,height:16,borderWidth:1.7,borderColor:theme.ink,borderTopLeftRadius:12,borderBottomRightRadius:12,
    transform:[{rotate:'45deg'}],alignItems:'center',justifyContent:'center'},
  pupil:{width:5,height:5,borderRadius:3,backgroundColor:theme.ink},
  slash:{position:'absolute',width:23,height:2,backgroundColor:theme.ink,transform:[{rotate:'-42deg'}]},
});

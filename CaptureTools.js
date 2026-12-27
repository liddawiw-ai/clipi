import React from 'react';
import {Image,Keyboard,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {ui} from './interface-language.mjs';
import symbols from './camera-symbols.json';
import {PhotoCaptionControls} from './PhotoCaption';

export function CameraTool({icon,label,onPress,disabled=false,selected=false,caption=false}){
  return <Pressable accessibilityRole="button" accessibilityLabel={ui(label)} accessibilityState={{disabled,selected}}
    disabled={disabled} onPress={onPress} style={[s.hit,caption&&s.captionHit,disabled&&s.disabled]}>
    <View style={[s.disc,selected&&s.selected]}>{symbols[icon]
      ?<Image accessible={false} source={{uri:symbols[icon]}} style={s.icon}/>
      :<Text accessible={false} style={icon==='T'?s.type:s.glyph}>{icon}</Text>}</View>
    {caption&&<Text accessible={false} style={s.caption}>{ui(label)}</Text>}
  </Pressable>;
}

export function CameraTextEditor({value,onChange,onDone,label,photoCaption,onCaptionChange}){
  function done(){Keyboard.dismiss();onDone();}
  const input=<TextInput autoFocus multiline maxLength={160} value={value} onChangeText={onChange}
    accessibilityLabel={ui(label)} placeholder={ui('اكتب هنا')} placeholderTextColor="#e4e4e4" style={photoCaption?s.photoInput:s.input}/>;
  return <View style={s.sheet} accessibilityViewIsModal>
    <Pressable accessibilityRole="button" accessibilityLabel={ui('رجوع')} style={StyleSheet.absoluteFillObject} onPress={done}/>
    {photoCaption?<ScrollView style={s.photoSheet} contentContainerStyle={s.photoContent} keyboardShouldPersistTaps="handled">
      {input}
      <PhotoCaptionControls caption={photoCaption} onChange={onCaptionChange}/>
      <View style={s.photoDone}><Text style={s.dragHint}>{ui('اسحب النص على الصورة بعد الضغط على تم')}</Text>
        <CameraTool icon="✓" label="تم" onPress={done}/></View>
    </ScrollView>:input}
    {!photoCaption&&<View style={s.done}><CameraTool icon="✓" label="تم" onPress={done}/></View>}
  </View>;
}
const s=StyleSheet.create({
  hit:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  captionHit:{width:78,height:54},caption:{maxWidth:78,color:'#fff',fontSize:10,fontWeight:'700',textAlign:'center',textShadowColor:'#111',textShadowRadius:4},
  disc:{width:32,height:32,alignItems:'center',justifyContent:'center',borderRadius:16,backgroundColor:'rgba(12,14,16,.64)'},
  selected:{backgroundColor:'#84344c',borderWidth:1,borderColor:'white'},disabled:{opacity:.5},
  icon:{width:22,height:22},type:{fontSize:23,lineHeight:27,fontWeight:'700',color:'#fff'},glyph:{fontSize:22,lineHeight:26,color:'#fff'},
  sheet:{...StyleSheet.absoluteFillObject,zIndex:5,backgroundColor:'rgba(9,10,12,.7)',alignItems:'center',justifyContent:'center',paddingHorizontal:24},
  input:{width:'100%',maxWidth:520,maxHeight:'65%',minHeight:65,fontSize:22,color:'#fff',fontWeight:'700',textAlign:'center',padding:10},
  photoSheet:{flexGrow:0,width:'100%',maxWidth:520,maxHeight:'82%',backgroundColor:'#202828',borderRadius:12},
  photoContent:{padding:12,gap:8},
  photoInput:{minHeight:54,maxHeight:120,fontSize:20,color:'#fff',padding:8,backgroundColor:'#303939',borderRadius:8,textAlign:'center'},
  photoDone:{flexDirection:'row',alignItems:'center',gap:8},
  dragHint:{flex:1,color:'#dde5e2',fontSize:13},
  done:{position:'absolute',right:12,top:16}
});

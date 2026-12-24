import React,{useState} from 'react';
import {Text,TouchableOpacity,View} from 'react-native';
import {ui} from './interface-language.mjs';
import {copyRoomInvitation} from './room-invitations.mjs';

export default function CopyableId({value,textStyle}){
  const [result,setResult]=useState(null);
  async function copy(){
    const input=document.createElement('input');
    input.value=String(value);
    input.readOnly=true;
    input.style.cssText='position:fixed;left:-9999px;top:0';
    const focused=document.activeElement;
    document.body.appendChild(input);
    try{
      const copied=await copyRoomInvitation(navigator,document,input,input.value);
      setResult(copied?'تم نسخ المعرف':'اضغط مطولًا على الرقم لنسخه');
    }finally{
      if(document.activeElement===input)focused?.focus();
      input.remove();
    }
  }
  return <View>
    <Text style={textStyle}>ID · {value==null?'…':<Text selectable dataSet={{clipiSelectable:'true'}}>{String(value)}</Text>}</Text>
    {value!=null&&<TouchableOpacity accessibilityRole="button" onPress={copy} style={{minHeight:36,justifyContent:'center'}}>
      <Text style={textStyle}>{ui('نسخ المعرف')}</Text>
    </TouchableOpacity>}
    {result&&<Text accessibilityLiveRegion="polite" style={textStyle}>{ui(result)}</Text>}
  </View>;
}

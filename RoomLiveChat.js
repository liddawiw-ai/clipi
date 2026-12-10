import React,{useEffect,useRef,useState} from 'react';
import {ScrollView,StyleSheet,Text,TouchableOpacity,View} from 'react-native';
import {theme} from './ClipiTheme';
import {ui as appText} from './interface-language.mjs';
import {roomChatLayout} from './room-chat-layout.mjs';

export default function RoomLiveChat({messages,roomHeight,bottom,visible,obscured,compact,narrow,onModerate}) {
  const [contentHeight,setContentHeight]=useState(0);
  const scroll=useRef(null);
  const {chatHeight}=roomChatLayout(roomHeight,bottom,0,0,compact?48:Infinity);
  const shown=visible&&!obscured&&chatHeight>0;

  const latest=messages.at(-1)?.key;
  useEffect(()=>{
    if(!shown)return;
    const frame=requestAnimationFrame(()=>scroll.current?.scrollToEnd({animated:!!latest}));
    return ()=>cancelAnimationFrame(frame);
  },[latest,shown,contentHeight]);

  return <>
    {shown&&<View pointerEvents="box-none" style={[styles.viewport,{top:bottom-chatHeight,height:chatHeight},narrow&&styles.narrow]}>
      <ScrollView ref={scroll} style={{height:Math.min(chatHeight,contentHeight||1)}}
        contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
        onContentSizeChange={(_,height)=>setContentHeight(height)}>
        <Text style={styles.hint}>{appText('اضغط مطولًا للإبلاغ أو الحظر أو حذف رسالتك، ويستطيع المضيف حذف رسائل الغرفة.')}</Text>
        {messages.map(({key,message})=><View key={key} style={styles.row}>
          <TouchableOpacity onLongPress={()=>onModerate(message)} style={styles.bubble}>
            <Text style={styles.message}><Text style={styles.author}>{message.userName||appText('مستخدم')}: </Text>{message.text}</Text>
          </TouchableOpacity>
        </View>)}
      </ScrollView>
    </View>}
  </>;
}

const styles=StyleSheet.create({
  viewport:{position:'absolute',start:9,end:9,overflow:'hidden',justifyContent:'flex-end',zIndex:4},
  narrow:{end:'33%'},content:{padding:7},row:{paddingTop:4},
  bubble:{backgroundColor:theme.glass,borderRadius:10,padding:8,alignSelf:'flex-start'},
  message:{color:theme.ink,fontWeight:'700'},author:{color:theme.gold},
  hint:{color:theme.secondary,fontSize:10,textAlign:'center',fontWeight:'600'},
});

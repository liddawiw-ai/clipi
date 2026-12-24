import React,{useEffect,useRef,useState} from 'react';
import {ScrollView,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {ui as appText} from './interface-language.mjs';
import {roomChatLayout} from './room-chat-layout.mjs';
import {ProtectedChatPhoto} from './ChatPhoto';
import {isChatPhotoId} from './chat-photo.mjs';

export default function RoomLiveChat({messages,roomHeight,bottom,visible,obscured,compact,narrow,onModerate,requestPhoto,photoScope}) {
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
        {messages.map(({key,message,text},index)=><View key={key} style={styles.row}>
          {message?
          <View style={styles.bubble}>
            <TouchableOpacity onLongPress={()=>onModerate(message)}>
              <Text style={styles.message}><Text style={styles.author}>{message.userName||appText('مستخدم')}: </Text>{message.text}</Text>
            </TouchableOpacity>
            {!message.legacy&&isChatPhotoId(message.photoId)&&<ProtectedChatPhoto compact photoId={message.photoId} scopeKey={photoScope}
              autoLoad={index>=messages.length-8} requestPhoto={requestPhoto} onLongPress={()=>onModerate(message)}/>}
          </View>:
          <Text accessibilityLiveRegion="polite" style={[styles.message,styles.gift]}>🎁 {text}</Text>}
        </View>)}
      </ScrollView>
    </View>}
  </>;
}

const styles=StyleSheet.create({
  viewport:{position:'absolute',start:9,end:9,overflow:'hidden',justifyContent:'flex-end',zIndex:4},
  narrow:{end:'33%'},content:{padding:7},row:{paddingTop:4},
  bubble:{alignSelf:'flex-start'},
  message:{color:'#fff',fontSize:15,lineHeight:22,fontWeight:'700',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  author:{color:'#c3ffe4',fontWeight:'800'},gift:{color:'#ffe27d',fontWeight:'900'},
  hint:{color:'#fff',fontSize:11,textAlign:'center',fontWeight:'600',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:4},
});

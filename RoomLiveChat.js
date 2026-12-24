import {StickerImage} from './ChatStickers';
import {stickerCaption,validSticker} from './chat-stickers.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {Image,ScrollView,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {ui as appText,isRTL} from './interface-language.mjs';
import {roomChatLayout} from './room-chat-layout.mjs';
import {ProtectedChatPhoto} from './ChatPhoto';
import {isChatPhotoId} from './chat-photo.mjs';
import {royalRoom as r} from './royal-room-ui.mjs';

function ChatAvatar({message,people}){
  const avatar=people.find(person=>person.uid===message.userUid)?.avatar||message.avatar||message.userAvatar;
  return <View accessible={false} style={styles.avatar}>
    {typeof avatar==='string'&&avatar.startsWith('data:image/')?<Image source={{uri:avatar}} style={styles.avatarPhoto}/>:
      <Text style={styles.avatarLetter}>{Array.from(message.userName||'👤')[0]}</Text>}
  </View>;
}
export default function RoomLiveChat({messages,roomHeight,bottom,visible,obscured,compact,narrow,onModerate,requestPhoto,photoScope,audio=false,stageBottom=0,people=[]}) {
  const [contentHeight,setContentHeight]=useState(0);
  const scroll=useRef(null);
  const layout=roomChatLayout(roomHeight,bottom,0,0,compact?48:Infinity);
  // Always obey the old half-screen cap; voice comments must also stay
  // below the actual measured microphone stage, not cover the nine seats.
  const chatHeight=audio?Math.min(layout.chatHeight,Math.max(0,bottom-stageBottom)):layout.chatHeight;
  const shown=visible&&!obscured&&chatHeight>0&&(!audio||stageBottom>0);
  const rtl=isRTL();
  const latest=messages.at(-1)?.key;
  useEffect(()=>{
    if(!shown)return;
    const frame=requestAnimationFrame(()=>scroll.current?.scrollToEnd({animated:!!latest}));
    return ()=>cancelAnimationFrame(frame);
  },[latest,shown,contentHeight]);

  return <>
    {shown&&<View pointerEvents="box-none" style={[styles.viewport,{top:bottom-chatHeight,height:chatHeight},narrow&&styles.narrow]}>
      <ScrollView ref={scroll} style={[{height:Math.min(chatHeight,contentHeight||1)},audio&&styles.voicePanel]}
        contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
        onContentSizeChange={(_,height)=>setContentHeight(height)}>
        <Text style={styles.hint}>{appText('اضغط مطولًا للإبلاغ أو الحظر أو حذف رسالتك، ويستطيع المضيف حذف رسائل الغرفة.')}</Text>
        {messages.map(({key,message,text},index)=><View key={key} style={[styles.row,audio&&styles.voiceRow]}>
          {message?
          <View style={[styles.bubble,rtl&&styles.rtl]}>
            <ChatAvatar message={message} people={people}/>
            <View style={[styles.messageBody,rtl&&styles.alignEnd]}>
              <TouchableOpacity onLongPress={()=>onModerate(message)}>
                <Text style={[styles.message,{textAlign:rtl?'right':'left'}]}><Text style={styles.author}>{message.userName||appText('مستخدم')}: </Text>{stickerCaption(message.text,message.stickerId)}</Text>
                {validSticker(message.stickerId)&&<StickerImage id={message.stickerId} size={64}/>}
              </TouchableOpacity>
              {!message.legacy&&isChatPhotoId(message.photoId)&&<ProtectedChatPhoto compact photoId={message.photoId} scopeKey={photoScope}
                autoLoad={index>=messages.length-8} requestPhoto={requestPhoto} onLongPress={()=>onModerate(message)}/>}
            </View>
          </View>:
          <Text accessibilityLiveRegion="polite" style={[styles.message,styles.gift,{textAlign:rtl?'right':'left'}]}>🎁 {text}</Text>}
        </View>)}
      </ScrollView>
    </View>}
  </>;
}

const styles=StyleSheet.create({
  viewport:{position:'absolute',start:9,end:9,overflow:'hidden',justifyContent:'flex-end',zIndex:4},
  narrow:{end:'33%'},content:{padding:7,gap:4},row:{paddingTop:2},voiceRow:{paddingHorizontal:2},
  voicePanel:{borderColor:r.outline,borderWidth:1,borderRadius:15,backgroundColor:'#163537B8'},
  bubble:{direction:'ltr',flexDirection:'row',gap:7,alignItems:'flex-start'},rtl:{flexDirection:'row-reverse'},
  messageBody:{flex:1,minWidth:0,alignItems:'flex-start'},alignEnd:{alignItems:'flex-end'},
  avatar:{width:28,height:28,borderRadius:14,backgroundColor:'#31514D',borderWidth:1,borderColor:r.outline,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  avatarPhoto:{width:'100%',height:'100%'},avatarLetter:{color:r.gold,fontSize:13,fontWeight:'800'},
  message:{color:'#FFF',fontSize:13,lineHeight:20,fontWeight:'600',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  author:{color:r.mint,fontWeight:'900'},gift:{color:r.gold,fontWeight:'900'},
  hint:{color:r.muted,fontSize:10,textAlign:'center',fontWeight:'500',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:3},
});

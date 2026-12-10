import React,{useEffect,useRef,useState} from 'react';
import {Animated,ScrollView,StyleSheet,Text,TouchableOpacity,View} from 'react-native';
import {theme} from './ClipiTheme';
import {ui as appText} from './interface-language.mjs';
import {RoomTermsNotice} from './RoomTermsNotice';
import {roomChatLayout} from './room-chat-layout.mjs';

export default function RoomLiveChat({video,messages,roomHeight,bottom,visible,obscured,compact,narrow,onRead,onModerate,noticeObscured=false,minimumNoticeTop=0}) {
  const [noticeHeight,setNoticeHeight]=useState(0);
  const [contentHeight,setContentHeight]=useState(0);
  const [commentHeight,setCommentHeight]=useState(0);
  const [dismissed,setDismissed]=useState(false);
  const measured=useRef(new Set());
  const scroll=useRef(null);
  const lift=useRef(new Animated.Value(0)).current;
  const currentLift=useRef(0);
  const {chatHeight,noticeTop,lift:target,noticeGone}=roomChatLayout(
    roomHeight,bottom,noticeHeight,commentHeight,compact?48:Infinity,{video,minimumNoticeTop});
  const shown=visible&&!obscured&&chatHeight>0;
  const protectPk=minimumNoticeTop>0;
  const hideNotice=obscured||noticeObscured||
    (protectPk&&bottom>0&&(noticeTop>=bottom||noticeHeight>bottom-noticeTop||(shown&&target>0)));

  function measureRow(id,height){
    if(dismissed||height<=0||measured.current.has(id))return;
    measured.current.add(id);
    setCommentHeight(total=>total+height);
  }

  useEffect(()=>{
    if(!shown||compact||dismissed||noticeObscured||protectPk||target<=currentLift.current)return;
    currentLift.current=target;
    Animated.timing(lift,{toValue:-target,duration:220,useNativeDriver:true})
      .start(({finished})=>{if(finished&&noticeGone)setDismissed(true);});
  },[compact,dismissed,lift,noticeGone,noticeObscured,protectPk,shown,target]);
  useEffect(()=>()=>lift.stopAnimation(),[lift]);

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
        {messages.map(({key,message})=><View key={key} onLayout={e=>measureRow(key,e.nativeEvent.layout.height)} style={styles.row}>
          <TouchableOpacity onLongPress={()=>onModerate(message)} style={styles.bubble}>
            <Text style={styles.message}><Text style={styles.author}>{message.userName||appText('مستخدم')}: </Text>{message.text}</Text>
          </TouchableOpacity>
        </View>)}
      </ScrollView>
    </View>}
    {!dismissed&&<RoomTermsNotice video={video} onRead={onRead} obscured={hideNotice} top={roomHeight>0?noticeTop:undefined}
      onLayout={e=>setNoticeHeight(e.nativeEvent.layout.height)} shift={protectPk?undefined:lift}/>}
  </>;
}

const styles=StyleSheet.create({
  viewport:{position:'absolute',start:9,end:9,overflow:'hidden',justifyContent:'flex-end',zIndex:4},
  narrow:{end:'33%'},content:{padding:7},row:{paddingTop:4},
  bubble:{backgroundColor:theme.glass,borderRadius:10,padding:8,alignSelf:'flex-start'},
  message:{color:theme.ink,fontWeight:'700'},author:{color:theme.gold},
  hint:{color:theme.secondary,fontSize:10,textAlign:'center',fontWeight:'600'},
});

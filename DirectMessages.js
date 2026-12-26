import ChatStickerPicker,{StickerImage,StickerDraft} from './ChatStickers';
import {quickChatPayload,stickerCaption,validSticker} from './chat-stickers.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {AppState,FlatList,StyleSheet,TextInput,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {randomUUID} from 'expo-crypto';
import {theme} from './ClipiTheme';
import {chooseChatPhoto} from './photo';
import {ChatPhotoDraft,ProtectedChatPhoto} from './ChatPhoto';
import {chatDraftValid,isChatPhotoId,sameChatDraft} from './chat-photo.mjs';
import {interfaceLocale,ui,uiError} from './interface-language.mjs';

const nameOf=person=>person?.name||ui('مستخدم كليبي');
const timeOf=value=>new Date(value).toLocaleTimeString(interfaceLocale(),{hour:'numeric',minute:'2-digit'});

export default function DirectMessages({uid,peer,request,blocked,onSelect}){
  const [rows,setRows]=useState([]),[next,setNext]=useState(null),[loading,setLoading]=useState(true);
  const [canSend,setCanSend]=useState(false),[text,setText]=useState(''),[sending,setSending]=useState(false);
  const [error,setError]=useState('');
  const [stickerId,setStickerId]=useState(null);
  const [photo,setPhoto]=useState(null),[choosing,setChoosing]=useState(false);
  const chooserLock=useRef(false);
  const view=useRef(null),alive=useRef(false),reading=useRef(false),outgoing=useRef(null),sendLock=useRef(false);
  const blockedPeer=!!peer&&blocked.includes(peer.uid);
  const blockedRef=useRef(blockedPeer);blockedRef.current=blockedPeer;
  const latestRead=useRef(null),nearEnd=useRef(true);
  const olderThreads=useRef([]),paged=useRef(false);
  latestRead.current=read;

  useEffect(()=>{
    alive.current=true;
    let stopped=false,timer;
    async function refresh(){
      if(AppState.currentState!=='background')await latestRead.current();
      if(!stopped)timer=setTimeout(refresh,5000);
    }
    if(blockedPeer){
      setRows([]);setNext(null);setCanSend(false);setPhoto(null);setStickerId(null);setLoading(false);
    }else void refresh();
    return ()=>{alive.current=false;stopped=true;clearTimeout(timer);};
  },[blockedPeer]);

  async function read(before){
    if(reading.current||blockedPeer)return;
    reading.current=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const result=await request('/account-number',peer?{op:'dmThread',peer:peer.uid,before}:{op:'dmInbox',before},controller.signal);
      if(!alive.current||blockedRef.current)return;
      if(peer){
        if(!Array.isArray(result.messages))throw Error();
        setCanSend(true);
        if(before)paged.current=true;
        if(before||!paged.current)setNext(result.next);
        setRows(old=>[...new Map([...old,...result.messages].map(item=>[item.id,item])).values()].sort((a,b)=>a.id-b.id));
      }else{
        if(!Array.isArray(result.threads))throw Error();
        const fresh=result.threads;
        if(before){paged.current=true;olderThreads.current=[...olderThreads.current,...fresh];}
        else olderThreads.current=olderThreads.current.filter(item=>result.next&&item.lastId<result.next);
        setRows([...new Map([...olderThreads.current,...fresh].map(item=>[item.uid,item])).values()].sort((a,b)=>b.lastId-a.lastId));
        if(before||!paged.current)setNext(result.next);
      }
      setError('');
    }catch(e){
      if(!alive.current||blockedRef.current)return;
      if(peer&&e.status===403){paged.current=false;setCanSend(false);setRows([]);setNext(null);setPhoto(null);setStickerId(null);}
      setError(uiError(e,'تعذّر تحميل الرسائل'));
    }finally{clearTimeout(timeout);reading.current=false;if(alive.current)setLoading(false);}
  }

  async function pickPhoto(){
    if(!peer||!canSend||blockedPeer||sendLock.current||chooserLock.current)return;
    chooserLock.current=true;setChoosing(true);setError('');
    try{
      const selected=await chooseChatPhoto();
      if(selected&&alive.current&&!blockedRef.current){setPhoto(selected);outgoing.current=null;}
    }catch(e){if(alive.current)setError(uiError(e,'تعذّرت معالجة الصورة. اختر صورة أخرى.'));}
    finally{chooserLock.current=false;if(alive.current)setChoosing(false);}
  }

  async function send(_event,quick=null){
    const direct=!!quick,body=direct?quick.text:text.trim(),sendPhoto=direct?null:photo,sendSticker=direct?quick.stickerId:stickerId;
    if(!peer||!canSend||blockedPeer||!chatDraftValid(body,sendPhoto,1000,sendSticker)||sendLock.current||chooserLock.current)return;
    sendLock.current=true;setSending(true);setError('');
    const nonce=!direct&&sameChatDraft(outgoing.current,body,sendPhoto,sendSticker)?outgoing.current.nonce:randomUUID();
    if(!direct)outgoing.current={body,photo,stickerId,nonce};
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),sendPhoto?30000:12000);
    try{
      const {message}=await request('/account-number',{op:'dmSend',peer:peer.uid,body,nonce,...(sendPhoto?{photo:sendPhoto}:{}),...(sendSticker?{stickerId:sendSticker}:{})},controller.signal);
      if(!alive.current||blockedRef.current)return;
      nearEnd.current=true;
      setRows(old=>[...new Map([...old,message].map(item=>[item.id,item])).values()].sort((a,b)=>a.id-b.id));
      if(!direct){setText('');setPhoto(null);setStickerId(null);outgoing.current=null;}
    }catch(e){
      if(!alive.current||blockedRef.current)return;
      if(e.status===403){paged.current=false;setCanSend(false);setRows([]);setNext(null);setPhoto(null);setStickerId(null);}
      setError(uiError(e,'تعذّر إرسال الرسالة'));
    }finally{clearTimeout(timeout);sendLock.current=false;if(alive.current)setSending(false);}
  }

  if(blockedPeer)return <Text style={s.notice}>{ui('المحادثة متاحة بين الأصدقاء')}</Text>;
  const more=next?<Action label={ui(peer?'رسائل أقدم':'عرض المزيد')} onPress={()=>{if(peer)nearEnd.current=false;void read(next);}}/>:null;
  return <View style={s.page}>
    {!!error&&<View style={s.feedback}><Text accessibilityRole="alert" style={s.notice}>{error}</Text>
      <Action label={ui('إعادة المحاولة')} onPress={()=>read()}/></View>}
    <FlatList ref={view} data={peer?rows:rows.filter(item=>!blocked.includes(item.uid))}
      keyExtractor={item=>String(peer?item.id:item.uid)} keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.list} ListHeaderComponent={peer?more:null} ListFooterComponent={peer?null:more}
      scrollEventThrottle={32} onScroll={({nativeEvent:e})=>{nearEnd.current=e.contentSize.height-e.contentOffset.y-e.layoutMeasurement.height<100;}}
      onContentSizeChange={()=>{if(peer&&nearEnd.current)view.current?.scrollToEnd({animated:false});}}
      ListEmptyComponent={!error?<Text style={s.notice}>{ui(loading?'جارٍ التحميل':peer?'ابدأ المحادثة برسالة':'ما عندك رسائل بعد')}</Text>:null}
      renderItem={({item})=>peer?
        <View style={[s.bubble,item.sender===uid?s.mine:s.theirs]}>
          {isChatPhotoId(item.photoId)&&<ProtectedChatPhoto photoId={item.photoId} scopeKey={uid+'|'+peer.uid}
            requestPhoto={(photoId,signal)=>request('/account-number',{op:'dmPhoto',peer:peer.uid,photoId},signal)}/>}
          {validSticker(item.stickerId)&&<StickerImage id={item.stickerId}/>}
          {!!stickerCaption(item.body,item.stickerId)&&<Text selectable style={s.message}>{stickerCaption(item.body,item.stickerId)}</Text>}<Text selectable={false} style={s.time}>{timeOf(item.created)}</Text>
        </View>:
        <TouchableOpacity accessibilityRole="button" onPress={()=>onSelect(item)} style={s.thread}>
          <View style={{flex:1}}><Text selectable={false} style={s.name} numberOfLines={1}>{nameOf(item)}</Text><Text selectable={false} style={s.message} numberOfLines={1}>{item.body||(item.photoId?ui('صورة مرفقة'):'')}</Text></View>
          {item.unread?<Text accessibilityLabel={ui('رسالة غير مقروءة')} style={s.unread}>●</Text>:null}
          <Text style={s.time}>{timeOf(item.created)}</Text>
        </TouchableOpacity>}/>
    {peer&&canSend&&<View>
      <StickerDraft id={stickerId} disabled={sending||choosing} onRemove={()=>{setStickerId(null);outgoing.current=null}}/>
      <ChatPhotoDraft photo={photo} disabled={sending||choosing} onRemove={()=>{setPhoto(null);outgoing.current=null;}}/>
      <View style={s.composer}>
      <ChatStickerPicker disabled={sending||choosing} onEmoji={emoji=>{const quick=quickChatPayload('emoji',emoji);if(quick)void send(null,quick)}} onSticker={id=>{const quick=quickChatPayload('sticker',id);if(quick)void send(null,quick)}}/>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('إرفاق صورة')} onPress={pickPhoto} disabled={sending||choosing} style={[s.action,(sending||choosing)&&{opacity:.5}]}><Text selectable={false} style={s.actionText}>{choosing?'…':'▧'}</Text></TouchableOpacity>
      <TextInput accessibilityLabel={ui('اكتب رسالة')} placeholder={ui('اكتب رسالة')} placeholderTextColor={theme.secondary}
        multiline maxLength={1000} style={s.input} value={text} editable={!sending&&!choosing}
        onChangeText={value=>{setText(value);outgoing.current=null;}}/>
      <Action label={ui('إرسال')} onPress={send} disabled={sending||choosing||!chatDraftValid(text,photo,1000,stickerId)}/>
      </View></View>}
  </View>;
}

function Action({label,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.action,disabled&&{opacity:.5}]}>
    <Text selectable={false} style={s.actionText}>{label}</Text>
  </TouchableOpacity>;
}

const s=StyleSheet.create({
  page:{flex:1},list:{paddingHorizontal:14,paddingBottom:12,gap:8},feedback:{paddingHorizontal:14},
  thread:{flexDirection:'row',gap:10,alignItems:'center',borderRadius:12,backgroundColor:theme.paper,padding:12},
  bubble:{maxWidth:'85%',padding:10,borderRadius:12},mine:{alignSelf:'flex-end',backgroundColor:theme.mint},theirs:{alignSelf:'flex-start',backgroundColor:theme.paper},
  name:{fontWeight:'800',color:theme.ink,textAlign:'auto'},message:{color:theme.ink,textAlign:'auto'},
  time:{fontSize:12,color:theme.secondary},unread:{color:theme.accent},notice:{color:theme.secondary,textAlign:'center',padding:12},
  composer:{flexDirection:'row',alignItems:'flex-end',padding:10,gap:8,borderTopWidth:1,borderColor:theme.line},
  input:{flex:1,maxHeight:110,minHeight:42,borderRadius:12,paddingHorizontal:12,paddingVertical:6,backgroundColor:theme.paper,color:theme.ink,textAlign:'auto'},
  action:{minHeight:42,justifyContent:'center',alignItems:'center',paddingHorizontal:12,borderRadius:10,backgroundColor:theme.mint},
  actionText:{color:theme.ink,fontWeight:'700'}
});

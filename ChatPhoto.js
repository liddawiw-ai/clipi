import React,{useEffect,useRef,useState} from 'react';
import {Modal,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {Image} from 'expo-image';
import {theme} from './ClipiTheme';
import {ui} from './interface-language.mjs';
import {isChatPhoto,isChatPhotoId} from './chat-photo.mjs';

// Private photos remain data URLs in component memory, never persistent local
// files or a public URL. Fetch only while the authenticated message is visible.
export function ProtectedChatPhoto({photoId,scopeKey,requestPhoto,autoLoad=true,compact=false,onLongPress}){
  const loadRef=useRef(requestPhoto);
  loadRef.current=requestPhoto;
  const [source,setSource]=useState(null),[attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false),
    [loading,setLoading]=useState(false),[expanded,setExpanded]=useState(false);
  const [wanted,setWanted]=useState(autoLoad);
  const [loadedKey,setLoadedKey]=useState(null);
  const key=scopeKey+':'+photoId;
  useEffect(()=>{setSource(null);setLoadedKey(null);setAttempt(0);setFailed(false);setExpanded(false);setWanted(autoLoad);},[key]);
  useEffect(()=>{if(autoLoad)setWanted(true);},[autoLoad]);
  useEffect(()=>{
    if(!isChatPhotoId(photoId)||!wanted&&!attempt)return;
    const controller=new AbortController();
    let active=true;
    setLoading(true);setFailed(false);
    Promise.resolve().then(()=>loadRef.current(photoId,controller.signal)).then(result=>{
      if(!active)return;
      if(!isChatPhoto(result?.photo))throw Error('Invalid chat photo');
      setSource(result.photo);setLoadedKey(key);
    }).catch(()=>{if(active)setFailed(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;controller.abort();};
  },[key,attempt,wanted]);
  if(!isChatPhotoId(photoId))return null;
  const available=loadedKey===key&&source;
  const label=ui('صورة مرفقة');
  return <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={available?label:ui('تحميل الصورة')}
      onPress={()=>available?setExpanded(true):!loading&&(setAttempt(n=>n+1))} onLongPress={onLongPress}
      disabled={!available&&loading&&!onLongPress}
      style={[s.photo,compact&&s.compact]}>
      {available?<Image accessible accessibilityLabel={label} source={{uri:available}} cachePolicy="none" contentFit="contain"
        style={s.image} onError={()=>{setSource(null);setLoadedKey(null);setFailed(true);}}/>:
        <Text selectable={false} style={s.label}>{loading?ui('جارٍ تحميل الصورة…'):failed?ui('أعد محاولة تحميل الصورة'):ui('تحميل الصورة')}</Text>}
    </TouchableOpacity>
    {expanded&&available&&<Modal transparent visible onRequestClose={()=>setExpanded(false)}>
      <View style={s.modal}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('إغلاق')} onPress={()=>setExpanded(false)} style={s.close}>
          <Text selectable={false} style={s.closeText}>×</Text>
        </TouchableOpacity>
        <Image accessible accessibilityLabel={label} cachePolicy="none" source={{uri:available}} style={s.full} contentFit="contain"/>
      </View>
    </Modal>}
  </>;
}
export function ChatPhotoDraft({photo,disabled,onRemove}){
  if(!isChatPhoto(photo))return null;
  return <View style={s.draft}>
    <Image accessible accessibilityLabel={ui('صورة مرفقة')} source={{uri:photo}} cachePolicy="none" style={s.preview} contentFit="contain"/>
    <Text selectable={false} style={s.draftLabel}>{ui('صورة مرفقة')}</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('حذف المرفق')} disabled={disabled}
      onPress={onRemove} style={[s.remove,disabled&&{opacity:.45}]}><Text selectable={false} style={s.label}>×</Text></TouchableOpacity>
  </View>;
}
const s=StyleSheet.create({
  photo:{width:210,height:148,marginVertical:4,borderRadius:10,overflow:'hidden',backgroundColor:'#263b39',alignItems:'center',justifyContent:'center'},
  compact:{width:132,height:94},
  image:{width:'100%',height:'100%'},
  label:{color:'#fff',fontSize:13,padding:6,textAlign:'center',fontWeight:'700'},
  modal:{flex:1,backgroundColor:'#000',padding:12,justifyContent:'center'},
  full:{width:'100%',height:'86%'},
  close:{position:'absolute',top:38,end:12,width:48,height:48,zIndex:2,alignItems:'center',justifyContent:'center',backgroundColor:'#303030',borderRadius:24},
  closeText:{fontSize:32,color:'#fff'},
  draft:{alignSelf:'stretch',flexDirection:'row',alignItems:'center',gap:8,padding:5,marginHorizontal:10,borderRadius:8,backgroundColor:theme.paper},
  preview:{width:54,height:54,borderRadius:6,backgroundColor:theme.line},
  draftLabel:{flex:1,color:theme.ink},
  remove:{width:40,height:40,alignItems:'center',justifyContent:'center',backgroundColor:'#263b39',borderRadius:10}
});

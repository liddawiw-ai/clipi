import React,{useEffect,useRef,useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {getDocumentAsync} from 'expo-document-picker';
import * as FS from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {useVideoPlayer} from 'expo-video';
import {ui,uiError} from './interface-language.mjs';
import {theme} from './ClipiTheme';

const starters=[
  {id:'olive',title:'وتر الزيتون'},
  {id:'morning',title:'خطوة الصباح'},
  {id:'amber',title:'ضوء العنبر'}
];
export function musicSource(endpoint,id){
  if(starters.some(track=>track.id===id))return endpoint+'/clipi-music/'+id+'.wav';
  if(typeof id!=='string')return null;
  const device=id.startsWith('device:');
  const track=device?id.slice(7):id;
  if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(track))
    return endpoint+(device?'/android-music/audio/':'/music-library/audio/')+track;
  return null;
}
function Button({label,onPress,selected,disabled}){
  return <Pressable accessibilityRole="button" accessibilityState={{selected:!!selected}} onPress={onPress} disabled={disabled}
    style={[s.button,selected&&s.selected]}>
    <Text style={s.text}>{label}</Text>
  </Pressable>;
}
export function MusicPicker({request,selection,onSelect,onClose,getToken,endpoint}){
  const [tracks,setTracks]=useState(starters),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const picking=useRef(false);
  async function pickDevice(){
    if(picking.current)return;
    picking.current=true;setBusy(true);setError('');
    try{
      const result=await getDocumentAsync({type:'audio/*',copyToCacheDirectory:true});
      if(result.canceled)return;
      const asset=result.assets[0];
      const size=asset.size??(await FS.getInfoAsync(asset.uri)).size;
      if(!size||size>12*1024*1024)throw Error(ui('اختر ملفًا صوتيًا حتى ١٢ ميغابايت'));
      const id='device:'+randomUUID();
      const token=await getToken();
      if(!token)throw Error(ui('انتهت جلسة الدخول'));
      const upload=await FS.uploadAsync(musicSource(endpoint,id),asset.uri,{
        httpMethod:'PUT',uploadType:FS.FileSystemUploadType.BINARY_CONTENT,headers:{Authorization:'Bearer '+token}
      });
      if(upload.status!==200)throw Error(JSON.parse(upload.body||'{}').error||ui('تعذّر تشغيل الموسيقى'));
      await onSelect(id,asset.uri,asset.name);
    }catch(cause){setError(uiError(cause));}
    finally{picking.current=false;setBusy(false);}
  }
  useEffect(()=>{
    let live=true;
    request('/account-number',{op:'musicList'}).then(result=>{
      if(live&&Array.isArray(result.tracks))setTracks([...starters,...result.tracks]);
    }).catch(cause=>{if(live)setError(uiError(cause));});
    return ()=>{live=false;};
  },[request]);
  return <Modal transparent onRequestClose={()=>{if(!picking.current)onClose();}} animationType="fade">
    <View style={s.backdrop}>
      <View style={s.panel}>
        <Text accessibilityRole="header" style={s.text}>{ui('مكتبة الأغاني')}</Text>
        <ScrollView style={s.list}>
          <Button disabled={busy} label={ui('إيقاف الموسيقى')} onPress={()=>onSelect(null)}/>
          {!!getToken&&<Button disabled={busy} label={ui(busy?'جارٍ رفع الموسيقى…':'اختيار موسيقى من الهاتف')} onPress={pickDevice}/>}
          {tracks.map(track=><Button disabled={busy} key={track.id} label={ui(track.title)} selected={selection===track.id}
            onPress={()=>onSelect(track.id)}/>)}
        </ScrollView>
        {!!error&&<Text accessibilityLiveRegion="polite" style={s.text}>{error}</Text>}
        <Button disabled={busy} label={ui('إغلاق')} onPress={onClose}/>
      </View>
    </View>
  </Modal>;
}
export function MusicPlayback({source,startedAt,active,volume=.35,video}){
  if(!source||!active)return null;
  return <Soundtrack key={source+'|'+(startedAt??'clip')} {...{source,startedAt,volume,video}}/>;
}
function Soundtrack({source,startedAt,volume,video}){
  const player=useVideoPlayer(source,hook=>{
    hook.volume=volume;
    hook.audioMixingMode='mixWithOthers';
    hook.loop=true;
  });
  useEffect(()=>{
    function sync(){
      if(!player.duration)return;
      const elapsed=startedAt?Math.max(0,Date.now()/1000-startedAt):(video?.current?.currentTime||0);
      const target=elapsed%player.duration;
      if(Math.abs(player.currentTime-target)>1)player.currentTime=target;
      if(!player.playing)player.play();
    }
    const listener=player.addListener('statusChange',({status})=>{if(status==='readyToPlay')sync();});
    sync();
    const timer=(startedAt||video)?setInterval(sync,1800):null;
    return ()=>{if(timer)clearInterval(timer);listener.remove();};
  },[player,startedAt,video]);
  return null;
}
const s=StyleSheet.create({
  backdrop:{flex:1,backgroundColor:'#0008',padding:18,justifyContent:'center'},
  panel:{backgroundColor:theme.paper,borderRadius:16,padding:14,gap:8,maxHeight:'82%'},
  list:{flexGrow:0},button:{minHeight:44,padding:10,justifyContent:'center',borderBottomWidth:1,borderColor:theme.line},
  selected:{backgroundColor:theme.mint},text:{color:theme.ink,fontWeight:'700'}
});

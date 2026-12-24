import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Modal,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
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
export function MusicPicker({request,selection,onSelect,onClose,getToken,endpoint,editor=false}){
  const [tracks,setTracks]=useState(starters),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [owner,setOwner]=useState(false),[storage,setStorage]=useState(false);
  const [adding,setAdding]=useState(false),[publicFile,setPublicFile]=useState(null),[title,setTitle]=useState('');
  const [query,setQuery]=useState(''),[preview,setPreview]=useState(null),[candidate,setCandidate]=useState(selection);
  const picking=useRef(false);
  async function selectAudio(){
    const result=await getDocumentAsync({type:'audio/*',copyToCacheDirectory:true});
    if(result.canceled)return null;
    const asset=result.assets[0];
    const size=asset.size??(await FS.getInfoAsync(asset.uri)).size;
    if(!size||size>12*1024*1024)throw Error(ui('اختر ملفًا صوتيًا حتى ١٢ ميغابايت'));
    return asset;
  }
  async function uploadAudio(url,asset,headers={}){
    const token=await getToken();
    if(!token)throw Error(ui('انتهت جلسة الدخول'));
    const upload=await FS.uploadAsync(url,asset.uri,{httpMethod:'PUT',
      uploadType:FS.FileSystemUploadType.BINARY_CONTENT,
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream',...headers}});
    let data;
    try{data=JSON.parse(upload.body||'{}')}catch{data={};}
    if(upload.status<200||upload.status>=300)throw Error(data.error||ui('تعذّر حفظ المقطع الصوتي الآن'));
    return data;
  }
  async function whileBusy(action){
    if(picking.current)return;
    picking.current=true;setBusy(true);setError('');
    try{await action();}
    catch(cause){setError(uiError(cause));}
    finally{picking.current=false;setBusy(false);}
  }
  function pickDevice(){
    setPreview(null);
    return whileBusy(async()=>{
      const asset=await selectAudio();
      if(!asset)return;
      const id='device:'+randomUUID();
      await uploadAudio(musicSource(endpoint,id),asset);
      await onSelect(id,asset.uri,asset.name);
    });
  }
  function choosePublicFile(){
    return whileBusy(async()=>{
      const asset=await selectAudio();
      if(!asset)return;
      setPublicFile(asset);
      setTitle(previous=>previous||asset.name.replace(/\.[^.]+$/,'').slice(0,80));
    });
  }
  function addToLibrary(){
    const name=title.trim();
    if(!owner||!storage||!getToken||!publicFile||!name)return;
    return whileBusy(async()=>{
      const id=randomUUID();
      const result=await uploadAudio(endpoint+'/mobile-community/music-library/audio/'+id,publicFile,
        {'X-Music-Title':encodeURIComponent(name)});
      if(result.id!==id)throw Error(ui('تعذّر حفظ المقطع الصوتي الآن'));
      setTracks(current=>[{id,title:name},...current]);
      setAdding(false);setTitle('');setPublicFile(null);
    });
  }
  useEffect(()=>{
    let live=true;
    request('/account-number',{op:'musicList'}).then(result=>{
      if(!live)return;
      if(Array.isArray(result.tracks))setTracks([...result.tracks,...starters]);
      setOwner(result.owner===true);setStorage(result.storage===true);
    }).catch(cause=>{if(live)setError(uiError(cause));});
    return ()=>{live=false;};
  },[request]);
  const matching=editor?tracks.filter(track=>[track.title,ui(track.title)].some(name=>name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))):tracks;
  return <Modal transparent onRequestClose={()=>{if(!picking.current)onClose();}} animationType="fade">
    <View style={[s.backdrop,editor&&s.editorBackdrop]}>
      <View style={[s.panel,editor&&s.editorPanel]}>
        <Text accessibilityRole="header" style={s.text}>{ui('مكتبة الأغاني')}</Text>
        {editor&&<TextInput placeholderTextColor={theme.secondary} style={s.input} placeholder={ui('ابحث عن صوت')} accessibilityLabel={ui('ابحث عن صوت')} value={query} onChangeText={setQuery}/>}
        {preview&&<MusicPlayback source={musicSource(endpoint,preview)} active/>}
        <ScrollView style={s.list} keyboardShouldPersistTaps="handled">
          <Button disabled={busy} label={ui('إيقاف الموسيقى')} onPress={()=>onSelect(null)}/>
          {!!getToken&&<Button disabled={busy} label={ui(busy?'جارٍ رفع الموسيقى…':'اختيار موسيقى من الهاتف')} onPress={pickDevice}/>}
          {owner&&!!getToken&&<View style={s.owner}>
            <Button disabled={busy||!storage} label={ui('إضافة أغنية للمكتبة')} onPress={()=>setAdding(value=>!value)}/>
            {!storage&&<Text style={s.text}>{ui('التخزين غير متاح')}</Text>}
            {adding&&<>
              <TextInput placeholderTextColor={theme.secondary} value={title} onChangeText={setTitle} editable={!busy} maxLength={80} style={s.input}
                placeholder={ui('اسم الأغنية')} accessibilityLabel={ui('اسم الأغنية')}/>
              <Button disabled={busy} label={publicFile?.name||ui('اختر ملفًا صوتيًا')} onPress={choosePublicFile}/>
              <Button disabled={busy||!publicFile||!title.trim()} label={ui('حفظ في مكتبة كليبي')} onPress={addToLibrary}/>
            </>}
          </View>}
          {matching.map(track=><View key={track.id} style={s.trackRow}>
            {editor&&<Pressable accessibilityRole="button" accessibilityLabel={ui(preview===track.id?'إيقاف المعاينة':'معاينة الصوت')+' · '+ui(track.title)}
              disabled={busy} onPress={()=>{setCandidate(track.id);setPreview(preview===track.id?null:track.id);}} style={s.preview}>
              <Text style={s.text}>{preview===track.id?'Ⅱ':'▶'}</Text>
            </Pressable>}
            <View style={s.trackTitle}><Button disabled={busy} label={ui(track.title)} selected={(editor?candidate:selection)===track.id}
              onPress={()=>{if(editor){setPreview(null);setCandidate(track.id);}else onSelect(track.id);}}/></View>
          </View>)}
          {editor&&!matching.length&&<Text style={s.text}>{ui('لا توجد أصوات مطابقة')}</Text>}
        </ScrollView>
        {!!error&&<Text accessibilityLiveRegion="polite" style={s.text}>{error}</Text>}
        {editor&&<Button disabled={busy||!candidate} label={ui('إضافة أغنية')} selected onPress={()=>{setPreview(null);void whileBusy(()=>onSelect(candidate));}}/>}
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
  // Clear the native subscription before useVideoPlayer releases this soundtrack.
  useLayoutEffect(()=>{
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
  editorBackdrop:{justifyContent:'flex-end',padding:0},editorPanel:{borderBottomLeftRadius:0,borderBottomRightRadius:0,padding:18},
  trackRow:{flexDirection:'row',alignItems:'center',gap:7},trackTitle:{flex:1},preview:{width:44,height:44,backgroundColor:theme.mint,borderRadius:12,alignItems:'center',justifyContent:'center'},
  list:{flexGrow:0},button:{minHeight:44,padding:10,justifyContent:'center',borderBottomWidth:1,borderColor:theme.line},
  owner:{marginVertical:6,paddingHorizontal:8,borderWidth:1,borderColor:theme.line,borderRadius:10},
  input:{color:theme.ink,minHeight:44,padding:8,borderBottomWidth:1,borderColor:theme.line},
  selected:{backgroundColor:theme.mint},text:{color:theme.ink,fontWeight:'700'}
});

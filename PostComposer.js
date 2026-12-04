import {useShortCaption} from './useShortCaption';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,BackHandler,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import CaptureStudio from './CaptureStudio';
import AndroidCameraEffects,{cameraEffectsAvailable} from './AndroidCameraEffects';
import {CameraTool,CameraTextEditor} from './CaptureTools';
import {Album,Overlay} from './Album';
import {Player,releaseDraft,uploadFile} from './ShortMedia';
import {editPhoto,trimVideo,releaseEditedVideo} from './ShortEdits';
import {useShortPlayback} from './useShortPlayback';
import {readShortDraft,saveShortDraft,clearShortDraft,keepShortDraftSoundtrack} from './ShortDraft';
import {shortProfile} from './photo';
import {ui,uiError} from './interface-language.mjs';
import {PolicyModal} from './PolicySheet';
import {MusicPicker,MusicPlayback,musicSource} from './AndroidMusic';
import {requireOptionalNativeModule} from 'expo-modules-core';
import * as FS from 'expo-file-system';

const albumExporter=Platform.OS==='android'?requireOptionalNativeModule('ClipiVideoExport'):null;

function Action({label,onPress,disabled,primary}){
  return <Pressable accessibilityRole="button" accessibilityLabel={ui(label)} disabled={disabled} onPress={onPress}
    style={[s.action,primary&&s.primary,disabled&&{opacity:.45}]}><Text style={s.label}>{ui(label)}</Text></Pressable>;
}
export default function PostComposer({endpoint,request,getToken,onDone,onClose,viewer}){
  const [draft,setDraft]=useState(null),[studio,setStudio]=useState(true),[ready,setReady]=useState(false);
  const [title,setTitle]=useState(''),[overlay,setOverlay]=useState(''),[notes,setNotes]=useState([]),[index,setIndex]=useState(0);
  const [cues,setCues]=useState([]),[cue,setCue]=useState(null),[accepted,setAccepted]=useState(false),[muted,setMuted]=useState(true);
  const [effects,setEffects]=useState(null);
  const [writing,setWriting]=useState(false),[crop,setCrop]=useState(false),[trim,setTrim]=useState(null);
  const [music,setMusic]=useState(null),[musicFile,setMusicFile]=useState(null),[musicOpen,setMusicOpen]=useState(false),[musicMuted,setMusicMuted]=useState(false);
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[policy,setPolicy]=useState(null);
  const uid=viewer?.uid,life=useRef(true),job=useRef(null),cached=useRef(null),lock=useRef(false),player=useRef(null);
  const studioBack=useRef(null);
  const musicPreview=musicFile||musicSource(endpoint,music);
  const photos=draft?.photos,editable=!busy&&!job.current,playback=useShortPlayback(draft?.uri,!!draft?.uri&&!studio&&!cue&&!policy&&!writing&&!trim&&!musicOpen&&!effects);
  const timedText=useShortCaption(player,cues,!!draft?.uri&&!studio);
  useEffect(()=>()=>{if(draft?.uri){releaseDraft(draft);releaseEditedVideo(draft.uri);}},[draft]);
  useEffect(()=>{
    let current=true;life.current=true;
    if(uid)readShortDraft(uid).then(saved=>{
      if(!current){if(saved?.draft?.uri)releaseDraft(saved.draft);return;}
      if(saved){setDraft(saved.draft);cached.current=saved.draft;job.current=saved.job||null;
        setTitle(saved.title||'');setOverlay(saved.overlay||'');setNotes(saved.notes||[]);setCues(saved.cues||[]);setCue(saved.cue||null);setAccepted(!!saved.accepted);setMusic(saved.music??null);setMusicFile(saved.musicFile);}
    }).catch(()=>{if(current)setNotice(ui('تعذّرت قراءة المسودة المحلية'));}).finally(()=>{if(current)setReady(true);});
    else setReady(true);
    return ()=>{current=false;life.current=false;};
  },[uid]);
  function selectMedia(media,initialText=''){
    setWriting(false);setCrop(false);setTrim(null);
    job.current=null;cached.current=null;setDraft(media);setStudio(false);setTitle('');setOverlay(media.photos?'':initialText);setNotes(media.photos?.map((_,i)=>i===0?initialText:'')||[]);
    setMusic(null);setMusicFile(null);setMusicMuted(false);setIndex(0);setCues([]);setCue(null);setAccepted(false);setNotice('');
  }
  function changeText(value){
    if(photos)setNotes(prev=>prev.map((note,i)=>i===index?value:note));
    else setOverlay(value);
  }
  function changeOrder(step){
    if(!editable)return;
    const next=index+step,images=photos.slice(),text=notes.slice();
    [images[index],images[next]]=[images[next],images[index]];[text[index],text[next]]=[text[next],text[index]];
    cached.current=null;setDraft({photos:images});setNotes(text);setIndex(next);
  }
  function removePhoto(){
    if(!editable||photos.length<=1)return;
    cached.current=null;setDraft({photos:photos.filter((_,i)=>i!==index)});setNotes(notes.filter((_,i)=>i!==index));setIndex(Math.min(index,photos.length-2));
  }
  function editSelectedPhoto(edit){
    if(!editable)return;
    void perform(async()=>{
      const image=await editPhoto(photos[index],edit);
      if(!life.current)return;
      cached.current=null;
      setDraft({photos:photos.map((photo,i)=>i===index?image:photo)});
      setCrop(false);
    },'تعذّر تعديل الصورة');
  }
  function openTrim(){
    const duration=player.current?.duration;
    if(!Number.isFinite(duration)||duration<.2){
      setNotice(ui('انتظر حتى تفتح معاينة الفيديو'));
      return;
    }
    setNotice('');
    setTrim({start:'0',end:String(Math.floor(duration*1000)/1000),duration});
  }
  function applyTrim(){
    if(!editable||!trim)return;
    const start=readSeconds(trim.start),end=readSeconds(trim.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>trim.duration||end-start<.2){
      setNotice(ui('أدخل بداية ونهاية صالحتين بالثواني'));
      return;
    }
    void perform(async()=>{
      const edited=await trimVideo(draft.uri,start,end);
      if(!life.current){releaseEditedVideo(edited.uri);return;}
      cached.current=null;
      setDraft({uri:edited.uri});
      setCues(previous=>previous.filter(c=>c.at>=edited.start&&c.at<edited.end)
        .map(c=>({...c,at:Math.round((c.at-edited.start)*1000)/1000})));
      setTrim(null);
      setNotice(ui('تم قص الفيديو'));
    },'تعذّر قص الفيديو');
  }
  function withCue(){
    if(!cue?.text.trim())return cues;
    return [...cues.filter(c=>c.at!==cue.at),{at:cue.at,text:cue.text.trim()}].sort((a,b)=>a.at-b.at);
  }
  async function save(attempted,finalCues=cues){
    cached.current=await saveShortDraft(uid,cached.current||draft,{title,cues:finalCues,cue:attempted?null:cue,overlay,notes,music,musicFile,accepted,job:job.current,attempted});
  }
  async function perform(action,errorLabel='تعذّر نشر المنشور. أعد المحاولة.'){
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice('');
    try{await action();}catch(e){if(life.current)setNotice(uiError(e,errorLabel));}
    finally{lock.current=false;if(life.current)setBusy(false);}
  }
  function publish(){
    if(!accepted||!draft)return;
    void perform(async()=>{
      const finalCues=withCue();
      setCue(null);setCues(finalCues);
      await save(true,finalCues);
      const token=await getToken();
      const encodedAlbum=photos&&albumExporter;
      const soundtrack=musicPreview;
      let rendered;
      try{
        if(encodedAlbum)rendered=await albumExporter.exportAlbum(photos,notes,soundtrack);
        if(!job.current)job.current=(await request('/account-number',{
          op:'shortPrepare',title,cues:finalCues,overlay,photos:photos&&!encodedAlbum?notes:null,
          music:encodedAlbum?null:music,profile:await shortProfile(viewer)
        })).id;
        await save(true,finalCues);
        const url=endpoint+'/shorts/media/'+job.current;
        if(photos&&!encodedAlbum){
          const response=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,
            'Content-Type':'application/json'},body:JSON.stringify(photos)});
          if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'تعذّر رفع الصور');
        }else await uploadFile(url,rendered?{uri:rendered}:cached.current||draft,token);
      }finally{
        if(rendered)await FS.deleteAsync(rendered.slice(0,rendered.lastIndexOf('/')),{idempotent:true}).catch(()=>{});
      }
      await clearShortDraft(uid);if(life.current)onDone(job.current);
    });
  }
  useEffect(()=>{
    const back=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(!lock.current){
        if(effects)setEffects(null);
        else if(writing)setWriting(false);
        else if(trim){setTrim(null);setNotice('');}
        else if(crop)setCrop(false);
        else if(policy)setPolicy(null);
        else if(studio)studioBack.current?.();
        else setStudio(true);
      }
      return true;
    });
    return ()=>back.remove();
  },[writing,policy,studio,trim,crop,effects]);
  if(!ready)return <View style={s.screen}><ActivityIndicator color="#fff"/></View>;
  if(effects)return <AndroidCameraEffects media={effects.kind} uri={effects.uri} photo={effects.photo} soundtrack={effects.soundtrack}
    onClose={()=>setEffects(null)}
    onResult={result=>{
      setEffects(null);
      if(!effects.kind){selectMedia(result,effects.text);return;}
      cached.current=null;
      if(effects.soundtrack){setMusic(null);setMusicFile(null);setMusicMuted(false);setMuted(false);}
      setDraft(effects.kind==='photo'
        ? {photos:photos.map((photo,i)=>i===effects.index?result.photos[0]:photo)}
        : result);
    }}/>;
  if(studio||!draft)return <CaptureStudio backAction={studioBack} onMedia={selectMedia} hasDraft={!!draft}
    onRestore={()=>setStudio(false)} onClose={onClose}
    onEffects={cameraEffectsAvailable?text=>setEffects({text}):undefined}/>;
  return <View style={s.screen}>
    <View style={s.preview}>{photos?<Album count={photos.length} uri={'data:image/jpeg;base64,'+photos[index]} notes={notes} index={index} setIndex={setIndex} onDismiss={editable&&!crop?()=>setStudio(true):undefined}/>:
      <><Player playback={playback} source={draft.uri} muted={muted} fit="contain" playerRef={player} onMuteRequired={setMuted}/><Overlay text={overlay}/><Overlay text={cue?.text||timedText} timed/>
        <View style={s.audio}><Action label={muted?'تشغيل الصوت':'كتم الصوت'} onPress={()=>setMuted(!muted)}/></View></>}
      <View style={s.typeTool}><CameraTool icon="T" label="الكتابة على الشاشة" onPress={()=>setWriting(true)} disabled={!editable||!!trim}/></View>
    </View>
    <MusicPlayback source={musicPreview} active={!busy&&!musicOpen&&!writing&&!policy&&!musicMuted&&!trim}
      video={photos?null:player}/>
    {musicOpen&&<MusicPicker request={request} endpoint={endpoint} getToken={getToken} selection={music} onClose={()=>setMusicOpen(false)}
      onSelect={async(id,uri,name)=>{
        const file=uri?await keepShortDraftSoundtrack(uid,uri,name):null;
        setMusic(id);setMusicFile(file);setMusicMuted(false);setMusicOpen(false);
      }}/>}
    <ScrollView style={s.panel} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      {trim?<View style={s.content}>
        <Text style={s.label}>{ui('قد تبدأ النتيجة عند أول إطار قابل للقص بعد الوقت المحدد.')}</Text>
        <View style={s.row}>{[['start','البداية بالثواني'],['end','النهاية بالثواني']].map(([key,label])=><View key={key} style={s.trimField}>
          <Text style={s.label}>{ui(label)}</Text>
          <TextInput accessibilityLabel={ui(label)} style={s.field} value={trim[key]} keyboardType="decimal-pad" maxLength={10}
            editable={editable} onChangeText={value=>setTrim(previous=>({...previous,[key]:value}))}/>
          <Action label="عرض الموضع" disabled={!editable} onPress={()=>{
            const time=readSeconds(trim[key]);
            if(Number.isFinite(time)&&time>=0&&time<=trim.duration&&player.current)player.current.currentTime=time;
          }}/>
        </View>)}</View>
        {!!notice&&<Text accessibilityLiveRegion="polite" style={s.label}>{notice}</Text>}
        <View style={s.row}>
          <Action primary label={busy?'جارٍ قص الفيديو…':'تطبيق القص'} disabled={!editable} onPress={applyTrim}/>
          <Action label="إلغاء" disabled={busy} onPress={()=>{setTrim(null);setNotice('');}}/>
        </View>
      </View>:<>
      <View style={s.row}>
        <Action label="مكتبة الأغاني" disabled={!editable} onPress={()=>setMusicOpen(true)}/>
        {cameraEffectsAvailable&&<Action label="فلاتر الكاميرا" disabled={!editable||!!cue} onPress={()=>{
          setCrop(false);
          setEffects(photos?{kind:'photo',photo:photos[index],index}:{kind:'video',uri:draft.uri});
        }}/>}
        {!!musicPreview&&<Action label={musicMuted?'تشغيل الموسيقى':'كتم الموسيقى'} onPress={()=>setMusicMuted(value=>!value)}/>}
        {!photos&&!!musicPreview&&cameraEffectsAvailable&&<Action label="قص ومزج الموسيقى" disabled={!editable||!!cue}
          onPress={()=>setEffects({kind:'video',uri:draft.uri,soundtrack:musicPreview})}/>}
        {photos?<><Action label="قص الصورة" disabled={!editable} onPress={()=>setCrop(value=>!value)}/>
          <Action label="تدوير الصورة" disabled={!editable} onPress={()=>editSelectedPhoto('rotate')}/></>:
          <Action label="قص الفيديو" disabled={!editable||!!cue||Platform.OS!=='android'} onPress={openTrim}/>}
      </View>
      {crop&&<View style={s.row}>
        <Action label="مربّع 1:1" disabled={!editable} onPress={()=>editSelectedPhoto(1)}/>
        <Action label="عمودي 4:5" disabled={!editable} onPress={()=>editSelectedPhoto(4/5)}/>
        <Action label="ملء الشاشة 9:16" disabled={!editable} onPress={()=>editSelectedPhoto(9/16)}/>
        <Action label="إلغاء" disabled={busy} onPress={()=>setCrop(false)}/>
      </View>}

      {photos&&photos.length>1&&<View style={s.row}><Action label="تقديم الصورة" disabled={!editable||index===0} onPress={()=>changeOrder(-1)}/>
        <Action label="تأخير الصورة" disabled={!editable||index===photos.length-1} onPress={()=>changeOrder(1)}/><Action label="إزالة الصورة" disabled={!editable} onPress={removePhoto}/></View>}
      {!photos&&<Action label="إضافة نص متزامن" disabled={!editable||!!cue||cues.length>=80} onPress={()=>{setCue({at:Math.round((player.current?.currentTime||0)*10)/10,text:''});}}/>}
      {cue&&<><TextInput accessibilityLabel={ui('نص اللقطة')} value={cue.text} style={s.field} maxLength={160} onChangeText={text=>setCue({...cue,text})}/>
        <Action label="تثبيت النص عند هذه اللقطة" disabled={!editable||!cue.text.trim()||cues.length>=80} onPress={()=>{setCues(withCue());setCue(null);}}/><Action label="إلغاء" onPress={()=>setCue(null)}/></>}
      {cues.map(c=><Action key={c.at} label={ui('حذف')+' · '+c.at+'s · '+c.text} disabled={!editable} onPress={()=>setCues(v=>v.filter(x=>x.at!==c.at))}/>)}
      <TextInput accessibilityLabel={ui('وصف المنشور')} placeholder={ui('وصف المنشور')} maxLength={100} editable={editable} value={title} style={s.field} placeholderTextColor="#a4afa9" onChangeText={setTitle}/>
      <View style={s.row}><Action label="شروط الخدمة" onPress={()=>setPolicy('terms')}/><Action label="سياسة الخصوصية" onPress={()=>setPolicy('privacy')}/></View>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted}} disabled={busy} onPress={()=>setAccepted(!accepted)} style={s.action}><Text style={s.label}>{accepted?'☑ ':'☐ '}{ui('أوافق على نشر المنشور ومشاركته وتنزيله')}</Text></Pressable>
      {!!notice&&<Text accessibilityLiveRegion="polite" style={s.label}>{notice}</Text>}
      <Action primary label={busy?'جارٍ الحفظ…':job.current?'إعادة المحاولة':'نشر'} disabled={busy||!accepted} onPress={publish}/>
      <View style={s.row}><Action label="حفظ المسودة" disabled={busy} onPress={()=>perform(async()=>{await save(false);if(life.current)setNotice(ui('تم حفظ المسودة على هذا الجهاز'));})}/>
        <Action label="حذف المسودة" disabled={busy} onPress={()=>perform(async()=>{await clearShortDraft(uid);if(life.current){job.current=null;cached.current=null;setDraft(null);setStudio(true);}})}/>
        <Action label="رجوع للكاميرا" disabled={busy} onPress={()=>{setCrop(false);setStudio(true);}}/></View>
      </>}
    </ScrollView>{writing&&<CameraTextEditor label={photos?'النص على الصورة':'النص على الفيديو'}
      value={photos?(notes[index]||''):overlay} onChange={changeText} onDone={()=>setWriting(false)}/>}
    {policy&&<PolicyModal page={policy} endpoint={endpoint} onClose={()=>setPolicy(null)}/>}</View>;

}
function readSeconds(value){
  const number=value.trim().replace(/[٠-٩]/g,digit=>String(digit.charCodeAt(0)-1632))
    .replace(/[۰-۹]/g,digit=>String(digit.charCodeAt(0)-1776)).replace(/[٫,]/,'.');
  return /^\d+(\.\d+)?$/.test(number)?Number(number):NaN;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#141a1b'},preview:{flex:1,minHeight:115,backgroundColor:'#080a0b',overflow:'hidden'},
  panel:{flexGrow:0,maxHeight:'53%',backgroundColor:'#202828'},content:{padding:14,gap:7},label:{color:'#fff',fontSize:15,fontWeight:'600'},
  typeTool:{position:'absolute',top:5,right:6},audio:{position:'absolute',top:6,left:8},field:{backgroundColor:'#293333',color:'white',paddingHorizontal:12,paddingVertical:9,borderRadius:9,fontSize:16,minHeight:44},
  row:{flexDirection:'row',flexWrap:'wrap',gap:5},action:{backgroundColor:'#35403f',minHeight:42,paddingHorizontal:12,paddingVertical:8,borderRadius:9,alignItems:'center',justifyContent:'center'},
  trimField:{flex:1,minWidth:115,gap:5},
  primary:{backgroundColor:'#ad355d'}});

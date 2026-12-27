import {useShortCaption} from './useShortCaption';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,BackHandler,Platform,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import CaptureStudio from './CaptureStudio';
import AdvancedShortEditor from './AdvancedShortEditor';
import AndroidTrimTimeline from './AndroidTrimTimeline';
import AndroidCameraEffects,{cameraEffectsAvailable} from './AndroidCameraEffects';
import {CameraTool,CameraTextEditor} from './CaptureTools';
import {Album,Overlay} from './Album';
import {defaultPhotoCaption} from './PhotoCaption';
import {Player,releaseDraft,uploadFile} from './ShortMedia';
import {applyDraftDownloadPolicy} from './short-download-policy.mjs';
import {readStreamProgress,streamTerminal} from './short-upload-progress.mjs';
import {editPhoto,trimVideo,releaseEditedVideo} from './ShortEdits';
import {prepareDraftPhoto} from './ShortPhotos';
import {photoUploadMode} from './photo-upload.mjs';
import {useShortPlayback} from './useShortPlayback';
import {readShortDraft,saveShortDraft,clearShortDraft,keepShortDraftSoundtrack} from './ShortDraft';
import {shortProfile} from './photo';
import {ui,uiError} from './interface-language.mjs';
import {PolicyModal} from './PolicySheet';
import {MusicPicker,MusicPlayback,musicSource} from './AndroidMusic';
import {requireOptionalNativeModule} from 'expo-modules-core';
import * as FS from 'expo-file-system';

const albumExporter=Platform.OS==='android'?requireOptionalNativeModule('ClipiVideoExport'):null;
const styledPhotoAvailable=typeof albumExporter?.renderStyledPhoto==='function';
const styledAlbumAvailable=styledPhotoAvailable||typeof albumExporter?.exportStyledAlbum==='function';

function Progress({label,percent,terminal=false}){
  const measured=Number.isFinite(percent);
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={measured?{min:0,max:100,now:percent}:undefined} style={{gap:5}}>
    <Text accessibilityLiveRegion="polite" style={s.label}>{label}{measured?' · '+percent+'%':''}</Text>
    {measured?<View style={{height:8,backgroundColor:'#35403f',borderRadius:4,overflow:'hidden'}}><View style={{height:8,width:percent+'%',backgroundColor:'#77e6d0'}}/></View>:!terminal?<ActivityIndicator color="#77e6d0"/>:null}
  </View>;
}
function Action({label,onPress,disabled,primary}){
  return <Pressable accessibilityRole="button" accessibilityLabel={ui(label)} disabled={disabled} onPress={onPress}
    style={[s.action,primary&&s.primary,disabled&&{opacity:.45}]}><Text style={[s.label,primary&&s.primaryLabel]}>{ui(label)}</Text></Pressable>;
}
export default function PostComposer({endpoint,request,getToken,onDone,onClose,viewer}){
  const [draft,setDraft]=useState(null),[studio,setStudio]=useState(true),[ready,setReady]=useState(false);
  const [title,setTitle]=useState(''),[overlay,setOverlay]=useState(''),[notes,setNotes]=useState([]),[index,setIndex]=useState(0);
  const [photoCaptions,setPhotoCaptions]=useState([]);
  const [cues,setCues]=useState([]),[cue,setCue]=useState(null),[accepted,setAccepted]=useState(false),[muted,setMuted]=useState(true);
  const [effects,setEffects]=useState(null),[advanced,setAdvanced]=useState(null);
  const [allowDownload,setAllowDownload]=useState(false);
  const [posting,setPosting]=useState(false),[trimPreview,setTrimPreview]=useState(false);
  const [writing,setWriting]=useState(false),[crop,setCrop]=useState(false),[trim,setTrim]=useState(null);
  const [music,setMusic]=useState(null),[musicFile,setMusicFile]=useState(null),[musicOpen,setMusicOpen]=useState(false),[musicMuted,setMusicMuted]=useState(false);
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[policy,setPolicy]=useState(null);
  const [transfer,setTransfer]=useState(null),[publishedClip,setPublishedClip]=useState(null),[streamProgress,setStreamProgress]=useState(null);
  const uid=viewer?.uid,currentUid=useRef(uid);currentUid.current=uid;
  const life=useRef(true),job=useRef(null),cached=useRef(null),lock=useRef(false),player=useRef(null);
  const studioBack=useRef(null),savedPhotoMode=useRef(null);
  const publishedMusic=musicSource(endpoint,music);
  const musicPreview=musicFile||publishedMusic;
  const photos=draft?.photos,editable=!busy&&!job.current,playback=useShortPlayback(draft?.uri,!!draft?.uri&&!advanced&&!studio&&!cue&&!policy&&!writing&&(!trim||trimPreview)&&!musicOpen&&!effects);
  const photoCaption=photos&&styledAlbumAvailable?(photoCaptions[index]||defaultPhotoCaption):null;
  const timedText=useShortCaption(player,cues,!!draft?.uri&&!studio);
  useEffect(()=>()=>{if(draft?.uri){releaseDraft(draft);releaseEditedVideo(draft.uri);}},[draft]);
  useEffect(()=>{
    let current=true;life.current=true;
    if(uid)readShortDraft(uid).then(saved=>{
      if(!current){if(saved?.draft?.uri)releaseDraft(saved.draft);return;}
      if(saved){setDraft(saved.draft);cached.current=saved.draft;job.current=saved.job||null;setPosting(!!saved.job);
        savedPhotoMode.current=saved.photoMode??null;
        setAllowDownload(false);setTitle(saved.title||'');setOverlay(saved.overlay||'');setNotes(saved.draft.photos?.map((_,i)=>saved.notes?.[i]||'')||[]);
        setPhotoCaptions(saved.draft.photos?.map((_,i)=>saved.photoCaptions?.[i]||defaultPhotoCaption)||[]);
        setCues(saved.cues||[]);setCue(saved.cue||null);setAccepted(!!saved.accepted);setMusic(saved.music??null);setMusicFile(saved.musicFile);}
    }).catch(()=>{if(current)setNotice(ui('تعذّرت قراءة المسودة المحلية'));}).finally(()=>{if(current)setReady(true);});
    else setReady(true);
    return ()=>{current=false;life.current=false;};
  },[uid]);
  function selectMedia(media,initialText=''){
    setWriting(false);setCrop(false);setTrimPreview(false);setPosting(false);setTransfer(null);setPublishedClip(null);setStreamProgress(null);
    const duration=media.duration;
    setTrim(Platform.OS==='android'&&duration>=.2?{start:0,end:Math.min(180,duration),duration}:null);
    job.current=null;savedPhotoMode.current=null;cached.current=null;setDraft(media);setStudio(false);setTitle('');setOverlay(media.photos?'':initialText);setNotes(media.photos?.map((_,i)=>i===0?initialText:'')||[]);
    setPhotoCaptions(media.photos?.map(()=>defaultPhotoCaption)||[]);
    setAllowDownload(false);setMusic(null);setMusicFile(null);setMusicMuted(false);setIndex(0);setCues([]);setCue(null);setAccepted(false);setNotice('');
  }
  function changeText(value){
    if(photos)setNotes(prev=>prev.map((note,i)=>i===index?value:note));
    else setOverlay(value);
  }
  function changePhotoCaption(patch){
    setPhotoCaptions(previous=>previous.map((caption,i)=>i===index?{...caption,...patch}:caption));
  }
  function changeOrder(step){
    if(!editable)return;
    const next=index+step,images=photos.slice(),text=notes.slice(),captions=photoCaptions.slice();
    [images[index],images[next]]=[images[next],images[index]];[text[index],text[next]]=[text[next],text[index]];
    [captions[index],captions[next]]=[captions[next],captions[index]];
    cached.current=null;setDraft({photos:images});setNotes(text);setPhotoCaptions(captions);setIndex(next);
  }
  function removePhoto(){
    if(!editable||photos.length<=1)return;
    cached.current=null;setDraft({photos:photos.filter((_,i)=>i!==index)});setNotes(notes.filter((_,i)=>i!==index));
    setPhotoCaptions(photoCaptions.filter((_,i)=>i!==index));setIndex(Math.min(index,photos.length-2));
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
    const duration=draft.duration||player.current?.duration;
    if(!Number.isFinite(duration)||duration<.2){
      setNotice(ui('انتظر حتى تفتح معاينة الفيديو'));
      return;
    }
    setNotice('');
    setTrimPreview(false);setTrim({start:0,end:Math.min(180,duration),duration});
  }
  function applyTrim(){
    if(!editable||!trim)return;
    const {start,end}=trim;
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>trim.duration||end-start<.2||end-start>180){
      setNotice(ui('أدخل بداية ونهاية صالحتين بالثواني'));
      return;
    }
    setTrimPreview(false);
    void perform(async()=>{
      const edited=await trimVideo(draft.uri,start,end);
      if(!life.current){releaseEditedVideo(edited.uri);return;}
      cached.current=null;
      setDraft({uri:edited.uri,duration:edited.end-edited.start});
      setCues(previous=>previous.filter(c=>c.at>=edited.start&&c.at<edited.end)
        .map(c=>({...c,at:Math.round((c.at-edited.start)*1000)/1000})));
      setTrim(null);
      setNotice(ui('تم قص الفيديو'));
    },'تعذّر قص الفيديو');
  }
  function changeTrim(edge,value){
    if(!trim)return;
    const next=edge==='start'?Math.max(0,Math.min(trim.end-.2,value)):Math.min(trim.duration,Math.max(trim.start+.2,value));
    setTrimPreview(false);
    setTrim(previous=>({...previous,[edge]:next}));
    if(player.current){player.current.pause();player.current.currentTime=next;}
  }
  useEffect(()=>{
    const video=player.current;
    if(!trimPreview||!trim||!video)return;
    const timer=setInterval(()=>{
      if(video.currentTime>=trim.end||video.currentTime<trim.start-.15){video.pause();setTrimPreview(false);}
    },100);
    return ()=>clearInterval(timer);
  },[trim,trimPreview]);
  function closeTrim(){setTrimPreview(false);setTrim(null);}
  function withCue(){
    if(!cue?.text.trim())return cues;
    return [...cues.filter(c=>c.at!==cue.at),{at:cue.at,text:cue.text.trim()}].sort((a,b)=>a.at-b.at);
  }
  async function save(attempted,finalCues=cues){
    cached.current=await saveShortDraft(uid,cached.current||draft,{title,allowDownload,cues:finalCues,cue:attempted?null:cue,overlay,notes,photoCaptions,music,musicFile,accepted,job:job.current,photoMode:savedPhotoMode.current,attempted});
  }
  async function perform(action,errorLabel='تعذّر نشر المنشور. أعد المحاولة.'){
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice('');
    try{await action();}catch(e){if(life.current)setNotice(uiError(e,errorLabel));}
    finally{lock.current=false;if(life.current)setBusy(false);}
  }
  function publish(){
    if(lock.current||!draft||publishedClip)return;
    if(!accepted){setNotice(ui('وافق على شروط النشر لتتمكن من نشر الفيديو.'));return;}
    const duration=draft.duration||player.current?.duration||0;
    if(!photos&&draft.quickTime&&!job.current&&duration>0&&duration<=180){
      void perform(async()=>{
        const prepared=await trimVideo(draft.uri,0,duration);
        if(!life.current){releaseEditedVideo(prepared.uri);return;}
        cached.current=null;
        setDraft({uri:prepared.uri,duration:prepared.end-prepared.start});
        setCues(previous=>previous.filter(c=>c.at>=prepared.start&&c.at<prepared.end)
          .map(c=>({...c,at:Math.round((c.at-prepared.start)*1000)/1000})));
        setNotice(ui('الفيديو جاهز. اضغط «نشر الفيديو».'));
      },'تعذّر تجهيز الفيديو للنشر.');
      return;
    }
    if(!photos&&duration>180){setPosting(false);openTrim();setNotice(ui('اختر جزءًا مدته ثلاث دقائق أو أقل.'));return;}
    setTransfer(!photos?{phase:'preparing',percent:null}:null);
    void perform(async()=>{
      const finalCues=withCue();
      setCue(null);setCues(finalCues);
      cached.current=cached.current||draft;
      await save(true,finalCues).catch(()=>{});
      const soundtrack=musicPreview;
      const captions=photos?.map((_,i)=>notes[i]||'');
      const photoMode=photos?photoUploadMode({hasJob:!!job.current,savedMode:savedPhotoMode.current,
        hasExporter:!!albumExporter,canRenderCaptions:styledPhotoAvailable,notes:captions,soundtrack,localSoundtrack:publishedMusic?null:musicFile}):null;
      let rendered;
      try{
        let images;
        if(photos){
          const normalized=[];
          for(const [i,photo] of photos.entries()){
            const image=await prepareDraftPhoto(photo);
            if(photoMode==='styled-images'&&captions[i].trim()){
              try{
                normalized.push(await albumExporter.renderStyledPhoto(image,JSON.stringify({
                  ...defaultPhotoCaption,...photoCaptions[i],text:captions[i]
                })));
              }catch{throw Error('تعذّر تجهيز النص على الصورة');}
            }else normalized.push(image);
          }
          images=normalized;
        }
        if(photoMode==='video'){
          setNotice(ui('جارٍ تجهيز الصور للنشر…'));
          try{
            rendered=styledAlbumAvailable
              ?await albumExporter.exportStyledAlbum(images,captions.map((text,i)=>JSON.stringify({...defaultPhotoCaption,...photoCaptions[i],text})),soundtrack)
              :await albumExporter.exportAlbum(images,captions,soundtrack);
          }catch{throw Error('تعذّر تجهيز الصور للنشر');}
        }
        if(!job.current){
          job.current=(await request('/account-number',{
            op:'shortPrepare',title,cues:finalCues,overlay,photos:photoMode==='styled-images'?captions.map(()=>''):photoMode==='images'?captions:null,
            music:photoMode==='video'?null:music,...(!photos?{allowDownload:allowDownload===true}:{}),profile:await shortProfile(viewer)
          })).id;
          savedPhotoMode.current=photoMode;
        }
        await save(true,finalCues).catch(()=>{});
        if(!photos){
          if(currentUid.current!==uid)throw Error('Account changed');
          const policyResult=await applyDraftDownloadPolicy(request,job.current,allowDownload);
          if(policyResult.alreadyPublished){
            // A lost prior upload receipt may leave a local job. Do not
            // update the policy of a post that is already public.
            await clearShortDraft(uid).catch(()=>{});
            if(life.current&&currentUid.current===uid){setAllowDownload(false);setTransfer(null);setStreamProgress(null);setPublishedClip({id:job.current,uid});}
            return;
          }
        }
        if(life.current)setNotice(ui(photos?'جارٍ رفع الصور…':'جارٍ رفع الفيديو…'));
        if(currentUid.current!==uid)throw Error('Account changed');
        const token=await getToken();
        if(currentUid.current!==uid)throw Error('Account changed');
        const url=endpoint+'/shorts/media/'+job.current;
        if(photos&&photoMode!=='video'){
          const response=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,
            'Content-Type':'application/json'},body:JSON.stringify(images)});
          if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'تعذّر رفع الصور');
        }else {
          if(!photos&&life.current&&currentUid.current===uid)setTransfer({phase:'uploading',percent:null});
          const receipt=await uploadFile(url,rendered?{uri:rendered}:cached.current||draft,token,({percent,complete})=>{
            if(!photos&&life.current&&currentUid.current===uid)setTransfer({phase:complete?'publishing':'uploading',percent});
          });
          if(receipt!==job.current)throw Error('تعذّر تأكيد نشر الفيديو');
        }
      }finally{
        if(rendered)await FS.deleteAsync(rendered.slice(0,rendered.lastIndexOf('/')),{idempotent:true}).catch(()=>{});
      }
      await clearShortDraft(uid).catch(()=>{});
      if(life.current&&currentUid.current===uid){
        setAllowDownload(false);
        if(photos)onDone(job.current);
        else{setTransfer(null);setStreamProgress(null);setPublishedClip({id:job.current,uid});}
      }
    },photos?'تعذّر رفع الصور. أعد المحاولة.':undefined);
  }
  useEffect(()=>{
    if(!publishedClip||publishedClip.uid!==uid)return;
    let alive=true,timer;
    async function poll(){
      let state;
      try{state=await readStreamProgress(request,publishedClip.id);}catch{}
      if(!alive||currentUid.current!==uid)return;
      setStreamProgress(state||null);
      if(!streamTerminal(state))timer=setTimeout(poll,5000);
    }
    void poll();
    return ()=>{alive=false;clearTimeout(timer);};
  },[publishedClip,uid,request]);
  useEffect(()=>{
    if(advanced)return;
    const back=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(!lock.current){
        if(publishedClip?.uid===uid&&publishedClip?.id){onDone(publishedClip.id);return true;}
        if(effects)setEffects(null);
        else if(writing)setWriting(false);
        else if(trim){closeTrim();setNotice('');}
        else if(crop)setCrop(false);
        else if(policy)setPolicy(null);
        else if(posting&&!job.current)setPosting(false);
        else if(studio)studioBack.current?.();
        else setStudio(true);
      }
      return true;
    });
    return ()=>back.remove();
  },[writing,policy,studio,trim,crop,effects,posting,publishedClip,uid,onDone,advanced]);
  if(!ready)return <View style={s.screen}><ActivityIndicator color="#fff"/></View>;
  if(advanced)return <AdvancedShortEditor uid={uid} endpoint={endpoint} request={request} getToken={getToken} viewer={viewer} initialMedia={advanced.media} initialTitle={title} initialOverlay={advanced.media?overlay:""} initialCues={advanced.media?cues:[]} onExit={()=>setAdvanced(null)} onPublished={onDone}/>;
  if(publishedClip?.uid===uid&&publishedClip?.id)return <View style={[s.screen,s.content,{justifyContent:'center'}]}>
    <Text accessibilityLiveRegion="polite" style={s.heading}>{ui('تم نشر الفيديو')} ✓</Text>
    <Progress label={ui('اكتمل النشر')} percent={100}/>
    <Progress label={ui(({queued:'بانتظار تحسين جودة الفيديو',processing:'جارٍ تحسين جودة الفيديو',ready:'اكتمل تحسين جودة الفيديو',error:'تعذّر تحسين الجودة، والفيديو منشور',unavailable:'تحسين الجودة غير متاح، والفيديو منشور'})[streamProgress?.phase]||'جارٍ التحقق من حالة تحسين الجودة')} percent={streamProgress?.percent??null} terminal={streamTerminal(streamProgress)}/>
    <Text style={s.label}>{ui('يمكنك العودة الآن ومشاهدة الفيديو المنشور.')}</Text>
    <Action primary label="تم" onPress={()=>onDone(publishedClip.id)}/>
  </View>;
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
    onRestore={()=>{setAllowDownload(false);setStudio(false);}} onClose={onClose} onAdvancedEditor={()=>setAdvanced({})}
    onEffects={cameraEffectsAvailable?text=>setEffects({text}):undefined}/>;
  return <View style={s.screen}>
    <View style={s.header}>
      <Action label="رجوع" disabled={busy} onPress={()=>posting&&!job.current?setPosting(false):setStudio(true)}/>
      <Text style={s.heading}>{ui(posting?'تفاصيل النشر':'تعديل الفيديو')}</Text>
      {!posting&&<Action primary label="التالي" disabled={busy} onPress={()=>{
        if(trim&&(trim.start!==0||trim.end!==Math.min(180,trim.duration))){
          setNotice(ui('طبّق القص لحفظ التحديد أو أغلق أدوات القص لنشر الفيديو كاملاً.'));return;
        }
        if(!photos&&(draft.duration||player.current?.duration)>180){
          openTrim();setNotice(ui('اختر جزءًا مدته ثلاث دقائق أو أقل.'));return;
        }
        closeTrim();setPosting(true);setNotice('');
      }}/>}
    </View>
      {!photos&&!posting&&!job.current&&<Action primary label="محرر الفيديو المتقدم" disabled={busy} onPress={()=>setAdvanced({media:draft})}/>}
    <View style={[s.preview,posting&&s.postPreview]}>{photos?<Album count={photos.length} uri={'data:image/jpeg;base64,'+photos[index]} notes={notes} index={index} setIndex={setIndex}
      photoCaption={photoCaption} onCaptionMove={editable&&photoCaption&&!posting&&!writing?changePhotoCaption:undefined}
      onDismiss={editable&&!crop?()=>setStudio(true):undefined}/>:
      <><Player playback={playback} source={draft.uri} muted={muted} fit="contain" playerRef={player} onMuteRequired={setMuted}/><Overlay text={overlay}/><Overlay text={cue?.text||timedText} timed/>
        <View style={s.audio}><Action label={muted?'تشغيل الصوت':'كتم الصوت'} onPress={()=>setMuted(!muted)}/></View></>}
      {!posting&&<View style={s.typeTool}><CameraTool icon="T" label="الكتابة على الشاشة" onPress={()=>setWriting(true)} disabled={!editable||!!trim}/></View>}
      {!posting&&!trim&&<View style={s.musicTool}><Action label={music?'تعديل الأغنية':'إضافة أغنية'} disabled={!editable} onPress={()=>setMusicOpen(true)}/></View>}
      {trim&&<AndroidTrimTimeline uri={draft.uri} range={trim} busy={busy} onChange={changeTrim} onApply={applyTrim} onClose={closeTrim}
        onPreview={()=>{if(player.current){player.current.currentTime=trim.start;setTrimPreview(true);}}}/>}
    </View>
    <MusicPlayback source={musicPreview} active={!busy&&!musicOpen&&!writing&&!policy&&!musicMuted&&!trim}
      video={photos?null:player}/>
    {musicOpen&&<MusicPicker editor request={request} endpoint={endpoint} getToken={getToken} selection={music} onClose={()=>setMusicOpen(false)}
      onSelect={async(id,uri,name)=>{
        const file=uri?await keepShortDraftSoundtrack(uid,uri,name):null;
        setMusic(id);setMusicFile(file);setMusicMuted(false);setMusicOpen(false);
      }}/>}
    <ScrollView style={s.panel} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      {!posting&&!trim&&<>
      <View style={s.row}>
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
      {cue&&<><TextInput placeholder={ui('نص اللقطة')} placeholderTextColor="#b9c5bf" accessibilityLabel={ui('نص اللقطة')} value={cue.text} style={s.field} maxLength={160} onChangeText={text=>setCue({...cue,text})}/>
        <Action label="تثبيت النص عند هذه اللقطة" disabled={!editable||!cue.text.trim()||cues.length>=80} onPress={()=>{setCues(withCue());setCue(null);}}/><Action label="إلغاء" onPress={()=>setCue(null)}/></>}
      {cues.map(c=><Action key={c.at} label={ui('حذف')+' · '+c.at+'s · '+c.text} disabled={!editable} onPress={()=>setCues(v=>v.filter(x=>x.at!==c.at))}/>)}
      </>}
      {posting&&<>
      <TextInput accessibilityLabel={ui('وصف المنشور')} placeholder={ui('وصف المنشور')} maxLength={100} editable={editable} value={title} style={s.field} placeholderTextColor="#a4afa9" onChangeText={setTitle}/>
      <View style={s.row}><Action label="شروط الخدمة" onPress={()=>setPolicy('terms')}/><Action label="سياسة الخصوصية" onPress={()=>setPolicy('privacy')}/></View>
      {!photos&&<Pressable accessibilityRole="switch" accessibilityLabel={ui('السماح بتنزيل الفيديو')} accessibilityState={{checked:allowDownload,disabled:busy}} disabled={busy} onPress={()=>setAllowDownload(v=>!v)} style={s.action}><Text style={s.label}>{allowDownload?'● ':'○ '}{ui('السماح بتنزيل الفيديو')} · {ui(allowDownload?'مفعّل':'معطّل')}</Text></Pressable>}
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted}} disabled={busy} onPress={()=>setAccepted(!accepted)} style={s.action}><Text style={s.label}>{accepted?'☑ ':'☐ '}{ui(photos?'أوافق على نشر المنشور ومشاركته وتنزيله':'أوافق على نشر المنشور ومشاركته')}</Text></Pressable>
      {!!notice&&<Text accessibilityLiveRegion="polite" style={s.label}>{notice}</Text>}
      {busy&&transfer&&<Progress label={ui(transfer.phase==='publishing'?'جارٍ تأكيد نشر الفيديو…':transfer.phase==='preparing'?'جارٍ تجهيز الفيديو للنشر…':'جارٍ رفع الفيديو…')} percent={transfer.percent}/>}
      <Action primary label={busy?'جارٍ الحفظ…':job.current?'إعادة المحاولة':photos?'نشر':'نشر الفيديو'} disabled={busy} onPress={publish}/>
      <View style={s.row}><Action label="حفظ المسودة" disabled={busy} onPress={()=>perform(async()=>{await save(false);if(life.current)setNotice(ui('تم حفظ المسودة على هذا الجهاز'));})}/>
        <Action label="حذف المسودة" disabled={busy} onPress={()=>perform(async()=>{await clearShortDraft(uid);if(life.current){job.current=null;cached.current=null;setAllowDownload(false);setDraft(null);setStudio(true);}})}/>
        <Action label="رجوع للكاميرا" disabled={busy} onPress={()=>{setCrop(false);setStudio(true);}}/></View>
      </>}
      {!posting&&!!notice&&<Text accessibilityLiveRegion="polite" style={s.label}>{notice}</Text>}
    </ScrollView>{writing&&<CameraTextEditor label={photos?'النص على الصورة':'النص على الفيديو'}
      value={photos?(notes[index]||''):overlay} onChange={changeText} onDone={()=>setWriting(false)}
      photoCaption={photoCaption} onCaptionChange={changePhotoCaption}/>}
    {policy&&<PolicyModal page={policy} endpoint={endpoint} onClose={()=>setPolicy(null)}/>}</View>;

}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#101722'},preview:{flex:1,minHeight:115,backgroundColor:'#080a0b',overflow:'hidden'},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,padding:10},heading:{color:'white',fontSize:17,fontWeight:'800'},postPreview:{maxHeight:'40%'},musicTool:{position:'absolute',top:7,alignSelf:'center'},
  panel:{flexGrow:0,maxHeight:'53%',backgroundColor:'#172331'},content:{padding:14,gap:7},label:{color:'#fff',fontSize:15,fontWeight:'600'},
  typeTool:{position:'absolute',top:5,right:6},audio:{position:'absolute',top:6,left:8},field:{backgroundColor:'#293333',color:'white',paddingHorizontal:12,paddingVertical:9,borderRadius:9,fontSize:16,minHeight:44},
  row:{flexDirection:'row',flexWrap:'wrap',gap:5},action:{backgroundColor:'#35403f',minHeight:42,paddingHorizontal:12,paddingVertical:8,borderRadius:9,alignItems:'center',justifyContent:'center'},
  primary:{backgroundColor:'#77e6d0'},primaryLabel:{color:'#102a2a'}});

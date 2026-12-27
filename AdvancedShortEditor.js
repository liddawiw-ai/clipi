import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,BackHandler,Image,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {useVideoPlayer,VideoView} from 'expo-video';
import {randomUUID} from 'expo-crypto';
import {Pressable,Text} from './ControlSurface';
import {ui,uiError} from './interface-language.mjs';
import {shortProfile} from './photo';
import {useShortCaption} from './useShortCaption';
import {PolicyModal} from './PolicySheet';
import {initialEditor,addEditorSource,removeEditorSource,defaultSegment,editorLength,splitEditorSegment,reorderEditorSegment,outputTimeForSource,sourceAtOutputTime,validateEditorDraft,editorPreviewPaths,EDIT_SPEEDS,EDIT_FILTERS,EDIT_EFFECTS} from './short-editor-model.mjs';
import {uploadEditorDraft,editorStatus,publishEditor,listEditorJobs,editPublishedSource} from './short-editor-client.mjs';
import {keepEditorSource,pickEditorVideos,pickEditorAudio,readEditorDraft,saveEditorDraft,clearEditorDraft,makeEditorPart,removeEditorPart,putEditorPart,downloadEditorPreview,releaseEditorPreview,keepPublishedEditorSource,replacementDraftKey} from './ShortEditorFiles';

const colorOptions=['#FFFFFF','#FFD54A','#FF4D6D','#68E6C1','#6DB6FF','#000000'];
const fonts=['sans','serif','bold'],stickers=['star','heart','sparkle','crown'],sounds=['whoosh','chime','impact'];
const names={sans:'خط عادي',serif:'خط كلاسيكي',bold:'خط عريض',normal:'طبيعي',cinematic:'سينمائي',warm:'دافئ',cool:'بارد',mono:'أبيض وأسود',vivid:'ألوان زاهية',none:'بدون تأثير',vignette:'تعتيم الحواف',fade:'تلاشي',star:'نجمة',heart:'قلب',sparkle:'بريق',crown:'تاج',whoosh:'اندفاع',chime:'رنين',impact:'صدمة'};
const label=value=>ui(names[value]||String(value));
const fix=value=>Math.round(value*1000)/1000;
function Btn({text,onPress,disabled=false,selected=false}){return <Pressable accessibilityRole="button" accessibilityLabel={ui(text)} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress}
  style={[s.button,selected&&s.selected,disabled&&s.disabled]}><Text style={[s.buttonText,selected&&{color:'#0b2926'}]}>{ui(text)}</Text></Pressable>;}
function Choice({title,options,value,onChange,disabled}){return <View style={s.group}><Text style={s.label}>{ui(title)}</Text><View style={s.row}>{options.map(option=><Btn key={String(option)} text={label(option)} selected={value===option} disabled={disabled} onPress={()=>onChange(option)}/>)}</View></View>;}
function Field({title,value,onChange,maxLength=160,disabled=false}){return <View style={s.group}><Text style={s.label}>{ui(title)}</Text><TextInput accessibilityLabel={ui(title)} editable={!disabled} value={value} maxLength={maxLength} onChangeText={onChange} style={s.input} textAlign="auto" /></View>;}
function NumberField({title,value,onChange,min=0,max=180,step=.1,disabled=false}){
  const [text,setText]=useState(String(fix(value)));
  useEffect(()=>setText(String(fix(value))),[value]);
  function commit(raw){const n=Number(raw.replace(',','.'));if(raw.trim()&&Number.isFinite(n)){const next=fix(Math.max(min,Math.min(max,n)));onChange(next);setText(String(next));}else setText(String(fix(value)));}
  return <View style={s.number}><Text style={s.label}>{ui(title)}</Text><View style={s.row}><Btn text="−" disabled={disabled} onPress={()=>commit(String(value-step))}/><TextInput accessibilityLabel={ui(title)} editable={!disabled} keyboardType="decimal-pad" value={text} onChangeText={setText} onEndEditing={()=>commit(text)} style={[s.input,{minWidth:75,textAlign:'center',direction:'ltr'}]}/><Btn text="+" disabled={disabled} onPress={()=>commit(String(value+step))}/></View></View>;
}
function Position({value,onChange,sticker=false,disabled}){
  function place(event){if(disabled)return;const {locationX,locationY}=event.nativeEvent;onChange({x:fix(Math.max(0,Math.min(1,locationX/116))),y:fix(Math.max(0,Math.min(1,locationY/206)))});}
  return <View style={{gap:6}}><View accessibilityLabel={ui('اضغط لتحديد موضع العنصر')} style={s.positionBoard} onStartShouldSetResponder={()=>!disabled} onResponderRelease={place}>
    <View pointerEvents="none" style={[s.positionDot,{left:value.x*116-8,top:value.y*206-8}]}><Text style={{color:'#fff'}}>{sticker?'★':'T'}</Text></View>
  </View><View style={s.row}>
  <NumberField title="الموضع الأفقي" value={value.x} min={0} max={1} step={.05} onChange={x=>onChange({x})} disabled={disabled}/>
  <NumberField title="الموضع الرأسي" value={value.y} min={0} max={1} step={.05} onChange={y=>onChange({y})} disabled={disabled}/>
  <NumberField title="الحجم" value={value.size} min={sticker ? .05 : .025} max={sticker ? .4 : .18} step={.01} onChange={size=>onChange({size})} disabled={disabled}/>
</View></View>;}
function PlayerPreview({uri,initialTime=0,readFrame,sourceOnly=false,playing=true,legacy}){
  const player=useVideoPlayer(uri,p=>{p.loop=false;p.muted=false;});
  const captionRef=useRef(player);captionRef.current=player;const caption=useShortCaption(captionRef,legacy?.cues,!!legacy);
  useEffect(()=>{
    function seek(){if(player.duration>0)player.currentTime=Math.min(player.duration,Math.max(0,initialTime));}
    const listener=player.addListener('statusChange',({status})=>{if(status==='readyToPlay')seek();});seek();
    return ()=>listener.remove();
  },[player,initialTime]);
  useEffect(()=>()=>{player.pause();},[player]);
  return <View style={s.preview}>
    <Text style={s.note}>{ui(sourceOnly?'معاينة المقطع الأصلي (قبل المعالجة)':'المعاينة النهائية المطابقة للنشر')}</Text>
    <View style={{width:"100%",height:250}}><VideoView player={player} style={s.video} surfaceType="textureView" contentFit="contain" nativeControls/>{!!legacy?.overlay&&<View pointerEvents="none" style={{position:"absolute",top:"40%",left:"8%",right:"8%",alignItems:"center"}}><Text style={{color:"white",backgroundColor:"rgba(0,0,0,.55)",fontWeight:"700",fontSize:16,textAlign:"center",padding:4}}>{legacy.overlay}</Text></View>}{!!caption&&<View pointerEvents="none" style={{position:"absolute",bottom:"10%",left:"8%",right:"8%",alignItems:"center"}}><Text style={{color:"white",backgroundColor:"rgba(0,0,0,.7)",paddingHorizontal:6}}>{caption}</Text></View>}</View>
    {readFrame&&<Btn text="اختيار الإطار الحالي للغلاف" onPress={()=>readFrame(player.currentTime)}/>}
  </View>;
}
const stateText={uploading:'جارٍ رفع ملفات التحرير…',queued:'بانتظار المعالجة',preparing:'جارٍ تجهيز الفيديو للنشر…',encoding:'جارٍ معالجة الفيديو',publishing:'جارٍ تجهيز المعاينة النهائية',preview:'المعاينة النهائية جاهزة',failed:'تعذّرت معالجة الفيديو',ready:'تم نشر الفيديو'};
export default function AdvancedShortEditor({uid,endpoint,request,getToken,viewer,initialMedia,initialTitle='',initialOverlay='',initialCues=[],existingClip=null,onExit,onPublished}){
  const draftKey=replacementDraftKey(uid,existingClip);
  const [draft,setDraft]=useState(initialEditor),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [stage,setStage]=useState(null),[preview,setPreview]=useState(null),[tab,setTab]=useState('clips'),[selected,setSelected]=useState(0),[overlayIndex,setOverlayIndex]=useState(0),[audioIndex,setAudioIndex]=useState(0);
  const [recovery,setRecovery]=useState(null),[recoveryJobs,setRecoveryJobs]=useState(null),[recoveryAccepted,setRecoveryAccepted]=useState(false),[recoveryAllow,setRecoveryAllow]=useState(false);
  const [publishedId,setPublishedId]=useState(null),[accepted,setAccepted]=useState(false),[audioRights,setAudioRights]=useState(false),[policy,setPolicy]=useState(null),[resumeFresh,setResumeFresh]=useState(false),[splitAt,setSplitAt]=useState(null);
  const current=useRef(draft),alive=useRef(true),lock=useRef(false),previewRef=useRef(null),latestRequest=useRef(request);current.current=draft;latestRequest.current=request;
  const m=draft.manifest,length=editorLength(m.segments),segment=m.segments[selected],overlay=m.overlays[overlayIndex],audio=m.audio[audioIndex];
  const activeJob=draft.job||recovery,locked=busy||!!activeJob;
  const edit=update=>{if(!lock.current&&!current.current.job&&!recovery){const next=update(current.current);current.current=next;setDraft(next);}};
  const replaceMan=patch=>edit(d=>({...d,manifest:{...d.manifest,...patch}}));
  const replaceSegment=patch=>replaceMan({segments:m.segments.map((s,i)=>i===selected?{...s,...patch}:s)});
  const replaceOverlay=patch=>replaceMan({overlays:m.overlays.map((o,i)=>i===overlayIndex?{...o,...patch}:o)});
  const replaceAudio=patch=>replaceMan({audio:m.audio.map((a,i)=>i===audioIndex?{...a,...patch}:a)});
  const replaceCover=patch=>replaceMan({cover:{...m.cover,...patch}});
  async function persist(next){await saveEditorDraft(draftKey,next);if(alive.current){current.current=next;setDraft(next);}}
  async function work(fn){if(lock.current)return;lock.current=true;setBusy(true);setNotice('');try{await fn();}catch(error){if(alive.current)setNotice(uiError(error,'تعذّرت عملية تحرير الفيديو'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
  async function removePreview(){const old=previewRef.current;previewRef.current=null;if(alive.current)setPreview(null);await releaseEditorPreview(old);}
  useEffect(()=>{
    alive.current=true;
    (async()=>{try{
      const restored=await readEditorDraft(draftKey);
      if(restored&&(restored.replace?.clip||null)===(existingClip||null)){if(alive.current){const fresh=existingClip?restored:{...restored,allowDownload:false};current.current=fresh;setDraft(fresh);setAccepted(restored.accepted===true);setAudioRights(restored.audioRights===true);}}
      else if(existingClip){
        const info=await editPublishedSource(latestRequest.current,existingClip);
        const source=await keepPublishedEditorSource(draftKey,existingClip,info,endpoint,getToken);
        if(!alive.current){await removeEditorPart(source.uri);return;}
        // Legacy display overlays/captions remain server metadata; never burn them twice.
        const next=addEditorSource({...initialEditor(),title:info.title,allowDownload:info.allowDownload,replace:{clip:existingClip,revision:info.revision,legacy:{overlay:info.overlay||'',cues:Array.isArray(info.cues)?info.cues:[]}}},source);await persist(next);
      }
      else if(initialMedia?.uri){
        const source=await keepEditorSource(uid,initialMedia.uri,'video',initialMedia.duration);
        let next=addEditorSource({...initialEditor(),title:initialTitle,allowDownload:false},source);
        const total=editorLength(next.manifest.segments),style={kind:'text',font:'sans',color:'#FFFFFF',x:.5,y:.5,size:.075};
        const previous=typeof initialOverlay==='string'&&initialOverlay.trim()?[{...style,text:initialOverlay,start:0,end:total}]:[];
        for(let i=0;i<initialCues.length&&previous.length<20;i++){const cue=initialCues[i],start=Math.max(0,cue.at),end=Math.min(total,initialCues[i+1]?.at??total);
          if(typeof cue.text==='string'&&cue.text.trim()&&Number.isFinite(start)&&end-start>=.04)previous.push({...style,text:cue.text,start,end,y:.8});}
        next={...next,manifest:{...next.manifest,overlays:previous}};await persist(next);
      }
    }catch(error){if(alive.current)setNotice(uiError(error,'تعذّرت قراءة المسودة المحلية'));}finally{if(alive.current)setReady(true);}})();
    return ()=>{alive.current=false;void releaseEditorPreview(previewRef.current);};
  },[uid,existingClip]);
  useEffect(()=>{
    const back=BackHandler.addEventListener('hardwareBackPress',()=>{if(!lock.current){if(publishedId){onPublished(publishedId);return true;}void work(async()=>{if(!existingClip||current.current.replace?.clip===existingClip)await persist({...current.current,accepted,audioRights});onExit();});}return true;});
    return ()=>back.remove();
  },[accepted,audioRights,onExit,publishedId,onPublished]);
  useEffect(()=>{
    if(!ready||!activeJob||busy)return;
    let active=true,timer;
    async function refresh(){
      try{
        const result=await editorStatus(latestRequest.current,activeJob.id);
        if(!active||!alive.current)return;
        if((result.replaceClip||null)!==(activeJob.replaceClip||draft.replace?.clip||null))throw Error('Invalid editor replacement status');
        setStage(result);setResumeFresh(false);
        if(result.state==='preview_ready'&&!previewRef.current){
          const paths=editorPreviewPaths(activeJob.id,result);
          if(!paths)throw Error('Invalid preview path');
          const output=await downloadEditorPreview(endpoint,getToken,paths);
          if(!active||!alive.current){await releaseEditorPreview(output);return;}
          previewRef.current=output;setPreview(output);
        }
        if(result.state==='ready'){if(!recovery)await clearEditorDraft(draftKey);if(active&&alive.current)setPublishedId(result.replaceClip||result.id);return;}
        if(result.state!=='processing')return;
      }catch(error){
        if(!active||!alive.current)return;
        if(error?.status===404||error?.code==='PI_SHORT_UPLOAD_EXPIRED'){setResumeFresh(true);return;}
        setNotice(uiError(error,'تعذّر جلب حالة التحرير'));
      }
      if(active)timer=setTimeout(refresh,5000);
    }
    void refresh();return()=>{active=false;clearTimeout(timer);};
  },[ready,activeJob?.id,busy,endpoint,recovery]);
  async function addVideos(){
    await work(async()=>{
      let next=current.current;for(const media of await pickEditorVideos()){
        if(next.sources.length>=8)break;
        const source=await keepEditorSource(draftKey,media.uri,'video',media.duration);
        try{next=addEditorSource(next,source);}catch(error){await removeEditorPart(source.uri);throw error;}
        await persist(next);
      }
      if(alive.current)setSelected(Math.max(0,next.manifest.segments.length-1));
    });
  }
  async function addAudio(){
    if(!audioRights){setNotice(ui('أقر بأن لدي حق استخدام الصوت'));return;}
    await work(async()=>{
      const media=await pickEditorAudio();if(!media)return;
      let next=current.current;if(next.sources.length>=8)throw Error('Video editor source limit reached');
      const source=await keepEditorSource(draftKey,media.uri,'audio');
      try{next=addEditorSource(next,source);}catch(error){await removeEditorPart(source.uri);throw error;}
      const total=editorLength(next.manifest.segments);
      if(total>.04&&next.manifest.audio.length<8)next={...next,manifest:{...next.manifest,audio:[...next.manifest.audio,{kind:'source',source:next.sources.length-1,at:0,in:0,out:Math.min(source.duration,total),volume:1}]}};
      await persist({...next,audioRights:true});setAudioIndex(Math.max(0,next.manifest.audio.length-1));
    });
  }
  async function removeSource(index){await work(async()=>{const old=current.current,source=old.sources[index],next=removeEditorSource(old,index);if(next===old)return;await persist(next);await removeEditorPart(source.uri).catch(()=>{});setSelected(0);setAudioIndex(0);});}
  function addSegment(source){const item=draft.sources[source],remaining=180-length;if(!item||item.kind!=='video'||m.segments.length>=12||remaining<.05)return;
    replaceMan({segments:[...m.segments,defaultSegment(source,Math.min(item.duration,remaining))]});setSelected(m.segments.length);}
  function addOverlay(kind){if(m.overlays.length>=20||length<=.05)return;
    const base={kind,start:0,end:Math.min(length,3),x:.5,y:.5};
    replaceMan({overlays:[...m.overlays,kind==='text'?{...base,text:'',font:'sans',size:.075,color:'#FFFFFF'}:{...base,sticker:'star',size:.15}]});setOverlayIndex(m.overlays.length);}
  function appendSound(effect){if(m.audio.length>=8||length<=.05)return;replaceMan({audio:[...m.audio,{kind:'sfx',effect,at:0,volume:1}]});setAudioIndex(m.audio.length);}
  async function render(){
    if(!accepted){setNotice(ui('وافق على شروط النشر لتتمكن من نشر الفيديو.'));return;}
    await work(async()=>{
      let next=current.current;if(existingClip&&next.replace?.clip!==existingClip)throw Error('Could not load video edit source');validateEditorDraft(next);
      if(!next.job){next={...next,accepted,audioRights,job:{id:randomUUID(),parts:[]}};await persist(next);}
      const id=next.job.id;setStage({state:'uploading',phase:'uploading',percent:null});await removePreview();
      await uploadEditorDraft({draft:next,request,id,profile:await shortProfile(viewer),
        makePart:ranges=>makeEditorPart(next.sources,ranges),uploadPart:(file,job,part,onBytes)=>putEditorPart(endpoint,getToken,file,job,part,onBytes),removePart:removeEditorPart,
        saveReceipt:async parts=>{next={...next,job:{id,parts}};await persist(next);},onProgress:percent=>alive.current&&setStage({state:'uploading',phase:'uploading',percent}),isCurrent:()=>alive.current});
      if(alive.current)setStage({state:'processing',phase:'queued',percent:null});
    });
  }
  async function revise(){
    await work(async()=>{
      const id=activeJob?.id;
      if(id&&!resumeFresh){const result=await request('/account-number',{op:'shortEditCancel',id});if(result?.cancelled!==true)throw Error('Could not cancel editor preview');}
      await removePreview();setStage(null);setResumeFresh(false);if(recovery){setRecovery(null);setRecoveryJobs(null);setRecoveryAccepted(false);setRecoveryAllow(false);}else await persist({...current.current,job:null,...(!existingClip?{allowDownload:false}:{})});
    });
  }
  async function retry(){
    await work(async()=>{const id=activeJob.id;await request('/account-number',{op:'shortEditRetry',id});setStage({state:'processing',phase:'queued',percent:null});});
  }
  async function publish(){
    if(!preview||stage?.state!=='preview_ready'||!(recovery?recoveryAccepted:accepted))return;
    await work(async()=>{const result=await publishEditor(request,activeJob.id,recovery?.replaceClip||draft.replace?.clip||null,recovery?recoveryAllow:draft.allowDownload);if(!recovery)await clearEditorDraft(draftKey);await removePreview();if(alive.current){setPublishedId(result.clip.id);setStage({state:'ready',phase:'ready',percent:100});}});
  }
  async function loadRecoveryJobs(){await work(async()=>setRecoveryJobs((await listEditorJobs(request)).filter(item=>(item.replaceClip||null)===(existingClip||null))));}
  async function openRecovery(item){if(lock.current||current.current.job)return;let legacy=current.current.replace?.legacy;if(existingClip&&!legacy){try{const info=await editPublishedSource(latestRequest.current,existingClip);legacy={overlay:info.overlay||'',cues:Array.isArray(info.cues)?info.cues:[]};}catch{legacy=null;}}if(!alive.current)return;setRecovery({id:item.id,replaceClip:item.replaceClip||null,legacy});setRecoveryAccepted(false);setRecoveryAllow(false);setStage(item);setPreview(null);setNotice('');}
  async function closeRecovery(){await work(async()=>{await removePreview();setRecovery(null);setRecoveryAccepted(false);setRecoveryAllow(false);setStage(null);setResumeFresh(false);});}
  async function saveAndExit(){await work(async()=>{if(!existingClip||current.current.replace?.clip===existingClip)await persist({...current.current,accepted,audioRights});onExit();});}
  async function discardReplacement(){await work(async()=>{
    if(activeJob){try{const result=await request('/account-number',{op:'shortEditCancel',id:activeJob.id});if(result?.cancelled!==true)throw Error('Could not cancel editor preview');}catch(error){if(error?.status!==404&&error?.code!=='PI_SHORT_UPLOAD_EXPIRED')throw error;}}
    await clearEditorDraft(draftKey);await removePreview();onExit();
  });}
  function chooseCoverFrame(sourceTime){const output=outputTimeForSource(m.segments,selected,sourceTime);replaceCover({time:fix(Math.max(0,Math.min(Math.max(0,length-.002),output)))});}
  const coverMapping=sourceAtOutputTime(m.segments,m.cover.time);
  const visibleSegment=tab==='cover'?m.segments[coverMapping?.index]:segment;
  const showSource=visibleSegment&&draft.sources[visibleSegment.source];
  if(!ready)return <View style={s.screen}><ActivityIndicator color="#77e6d0"/></View>;
  if(publishedId)return <View style={[s.screen,s.content,{justifyContent:'center'}]}><Text accessibilityLiveRegion="polite" style={s.heading}>{ui(existingClip?'تم تحديث الفيديو':'تم نشر الفيديو')} ✓ 100%</Text><View style={s.track}><View style={[s.bar,{width:'100%'}]}/></View><Btn text="تم" selected onPress={()=>onPublished(publishedId)}/></View>;
  return <View style={s.screen}>
    <View style={s.header}><Btn text="حفظ المسودة والرجوع" disabled={busy} onPress={saveAndExit}/><Text style={s.heading}>{ui(existingClip?'تعديل الفيديو':'محرر الفيديو المتقدم')}</Text></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      {existingClip&&<><Text style={s.note}>{ui('تعديل المنشور الحالي؛ يبقى الفيديو الأصلي متاحًا حتى اعتماد التعديل. النصوص والصوت المدمجان في الملف لا يمكن فصلهما إلى طبقات أصلية.')}</Text><Btn text="إلغاء التعديل والإبقاء على الفيديو" disabled={busy} onPress={discardReplacement}/></>}
      <Text style={s.note}>{ui('مدة الفيديو النهائية')} · {fix(length)} s / 180 s</Text>
      {!!activeJob&&<>
        <Text accessibilityLiveRegion="polite" style={s.heading}>{ui(stateText[stage?.phase]||'جارٍ التحقق من حالة التحرير')}</Text>
        {Number.isFinite(stage?.percent)?<><Text accessibilityLabel={ui('نسبة التقدم')} style={s.label}>{stage.percent}%</Text><View style={s.track}><View style={[s.bar,{width:stage.percent+'%'}]}/></View></>:stage?.state==='processing'||busy?<ActivityIndicator color="#77e6d0"/>:null}
        {Number.isInteger(stage?.queuePosition)&&<Text style={s.label}>{ui('ترتيب الانتظار')} · {stage.queuePosition}</Text>}
        {!!preview&&<><PlayerPreview key={preview.video} uri={preview.video} legacy={recovery?.legacy||draft.replace?.legacy}/><Text style={s.label}>{ui('الغلاف النهائي')}</Text><Image source={{uri:preview.poster}} style={s.cover} resizeMode="contain"/></>}
        {recovery&&<><Text style={s.note}>{ui('مهمة تحرير محفوظة على الخادم')}</Text><Btn text="العودة إلى المسودة المحلية" disabled={busy} onPress={closeRecovery}/></>}
        {stage?.state==='preview_ready'&&!!preview&&recovery&&<View style={s.row}><Btn text="شروط الخدمة" onPress={()=>setPolicy('terms')}/><Btn text="سياسة الخصوصية" onPress={()=>setPolicy('privacy')}/></View>}
        {stage?.state==='preview_ready'&&!!preview&&recovery&&<Pressable accessibilityRole="checkbox" accessibilityState={{checked:recoveryAccepted}} onPress={()=>setRecoveryAccepted(v=>!v)} style={s.button}><Text style={s.buttonText}>{recoveryAccepted?'☑ ':'☐ '}{ui('أوافق على نشر المنشور ومشاركته')}</Text></Pressable>}
        {stage?.state==='preview_ready'&&!!preview&&!existingClip&&<Pressable accessibilityRole="switch" accessibilityLabel={ui('السماح بتنزيل الفيديو')} accessibilityState={{checked:recovery?recoveryAllow:draft.allowDownload,disabled:busy}} disabled={busy} onPress={()=>{if(recovery)setRecoveryAllow(v=>!v);else{const next={...current.current,allowDownload:!current.current.allowDownload};current.current=next;setDraft(next);}}} style={s.button}><Text style={s.buttonText}>{ui('السماح بتنزيل الفيديو')} · {ui((recovery?recoveryAllow:draft.allowDownload)?'مفعّل':'معطّل')}</Text></Pressable>}
        {stage?.state==='preview_ready'&&!!preview&&<Btn text={existingClip?"اعتماد التعديل":"نشر الفيديو النهائي"} disabled={busy||!(recovery?recoveryAccepted:accepted)} selected onPress={publish}/>}
        {stage?.state==='uploading'&&!busy&&!recovery&&<Btn text="استئناف رفع ملفات التحرير" onPress={render}/>}
        {stage?.state==='uploading'&&recovery&&<Text style={s.note}>{ui('ملفات المصدر المحلية غير متاحة لهذه المهمة؛ يمكنك إلغاؤها وإعادة اختيار الملفات.')}</Text>}
        {stage?.state==='failed'&&stage.canRetry&&<Btn text="إعادة معالجة الفيديو" disabled={busy} onPress={retry}/>}
        {(resumeFresh||stage?.canCancel===true||stage?.phase==='queued'||['uploading','failed','preview_ready'].includes(stage?.state))&&<Btn text={recovery?"إلغاء مهمة التحرير السابقة":"العودة للتحرير"} disabled={busy} onPress={revise}/>}
        <Text style={s.note}>{ui('لا يُنشر الفيديو قبل مراجعة المعاينة والموافقة على نشره.')}</Text>
      </>}
      {!activeJob&&<>
      <Btn text="استعادة مهام التحرير السابقة" disabled={busy} onPress={loadRecoveryJobs}/>
      {recoveryJobs&&<View style={s.card}>{recoveryJobs.length===0?<Text style={s.note}>{ui('لا توجد مهام تحرير سابقة')}</Text>:recoveryJobs.map(item=><Btn key={item.id} text={(item.title||ui('فيديو'))+' · '+ui(stateText[item.phase]||'جارٍ التحقق من حالة التحرير')} disabled={busy} onPress={()=>openRecovery(item)}/>)}</View>}
      <View style={s.row}><Btn text="إضافة مقاطع فيديو" disabled={locked||!!existingClip&&!draft.replace} onPress={addVideos}/><Btn text="حفظ المسودة" disabled={locked} onPress={()=>work(()=>persist({...current.current,accepted,audioRights}))}/></View>
      <View style={s.row}>{[['clips','المقاطع'],['text','النصوص والملصقات'],['audio','الصوت'],['cover','الغلاف']].map(([id,name])=><Btn key={id} text={name} selected={tab===id} disabled={locked} onPress={()=>setTab(id)}/>)}</View>
      {showSource&&<PlayerPreview key={showSource.uri+':'+tab+':'+(tab==='cover'?coverMapping?.index:selected)} uri={showSource.uri} sourceOnly initialTime={tab==='cover'?(coverMapping?.sourceTime||0):visibleSegment.in}
        readFrame={tab==='cover'?time=>replaceCover({time:fix(Math.max(0,Math.min(Math.max(0,length-.002),outputTimeForSource(m.segments,coverMapping.index,time))))}):chooseCoverFrame}/>}
      {tab==='clips'&&<>
        <Text style={s.label}>{ui('مصادر الفيديو')}</Text>
        <View style={s.row}>{draft.sources.map((source,index)=>source.kind==='video'&&<View key={source.uri} style={s.card}><Btn text={ui('إضافة جزء من المقطع')+' '+(index+1)} disabled={locked} onPress={()=>addSegment(index)}/><Btn text={ui('إزالة المصدر')+' '+(index+1)} disabled={locked} onPress={()=>removeSource(index)}/></View>)}</View>
        <Text style={s.label}>{ui('ترتيب المقاطع')}</Text>
        <View style={s.row}>{m.segments.map((clip,index)=><Btn key={index} text={(index+1)+' · '+fix((clip.out-clip.in)/clip.speed)+' s'} selected={index===selected} disabled={locked} onPress={()=>{setSelected(index);setSplitAt(null);}}/>)}</View>
        {segment&&<View style={s.card}>
          <View style={s.row}><Btn text="تقديم المقطع" disabled={locked||selected===0} onPress={()=>{replaceMan({segments:reorderEditorSegment(m.segments,selected,-1)});setSelected(selected-1);}}/><Btn text="تأخير المقطع" disabled={locked||selected===m.segments.length-1} onPress={()=>{replaceMan({segments:reorderEditorSegment(m.segments,selected,1)});setSelected(selected+1);}}/><Btn text="إزالة المقطع" disabled={locked} onPress={()=>{replaceMan({segments:m.segments.filter((_,i)=>i!==selected)});setSelected(Math.max(0,selected-1));}}/></View>
          <View style={s.row}><NumberField title="بداية القص (ثانية)" value={segment.in} max={segment.out-.05} onChange={value=>replaceSegment({in:value})}/><NumberField title="نهاية القص (ثانية)" value={segment.out} min={segment.in+.05} max={draft.sources[segment.source].duration} onChange={out=>replaceSegment({out})}/></View>
          <NumberField title="موضع التقسيم (ثانية)" value={splitAt??(segment.in+segment.out)/2} min={segment.in+.05} max={Math.max(segment.in+.05,segment.out-.05)} onChange={setSplitAt}/>
          <Btn text="تقسيم المقطع" disabled={locked||m.segments.length>=12||segment.out-segment.in<=.1} onPress={()=>{try{replaceMan({segments:splitEditorSegment(m.segments,selected,splitAt??(segment.in+segment.out)/2)});setSplitAt(null);}catch(e){setNotice(uiError(e,'تعذّر تقسيم المقطع'));}}}/>
          <Choice title="السرعة" options={EDIT_SPEEDS} value={segment.speed} onChange={speed=>replaceSegment({speed})}/>
          <NumberField title="مستوى صوت المقطع" value={segment.volume} max={1} step={.1} onChange={volume=>replaceSegment({volume})}/>
          <Btn text={segment.volume===0?'تشغيل الصوت':'كتم الصوت'} onPress={()=>replaceSegment({volume:segment.volume===0?1:0})}/>
          <Choice title="فلاتر الألوان" options={EDIT_FILTERS} value={segment.filter} onChange={filter=>replaceSegment({filter})}/>
          <Choice title="المؤثرات" options={EDIT_EFFECTS} value={segment.effect} onChange={effect=>replaceSegment({effect})}/>
        </View>}
      </>}
      {tab==='text'&&<>
        <View style={s.row}><Btn text="إضافة نص" onPress={()=>addOverlay('text')}/><Btn text="إضافة ملصق" onPress={()=>addOverlay('sticker')}/></View>
        <View style={s.row}>{m.overlays.map((o,i)=><Btn key={i} text={(i+1)+' '+ui(o.kind==='text'?'نص':'ملصق')} selected={overlayIndex===i} onPress={()=>setOverlayIndex(i)}/>)}</View>
        {overlay&&<View style={s.card}>
          {overlay.kind==='text'?<><Field title="النص" value={overlay.text} onChange={text=>replaceOverlay({text})}/><Choice title="نوع الخط" options={fonts} value={overlay.font} onChange={font=>replaceOverlay({font})}/><Choice title="لون النص" options={colorOptions} value={overlay.color} onChange={color=>replaceOverlay({color})}/></>:<Choice title="الملصق" options={stickers} value={overlay.sticker} onChange={sticker=>replaceOverlay({sticker})}/>}
          <Position value={overlay} sticker={overlay.kind==='sticker'} onChange={replaceOverlay}/>
          <View style={s.row}><NumberField title="وقت الظهور (ثانية)" value={overlay.start} max={Math.max(0,overlay.end-.04)} onChange={start=>replaceOverlay({start})}/><NumberField title="وقت الاختفاء (ثانية)" value={overlay.end} min={overlay.start+.04} max={Math.max(overlay.start+.04,length)} onChange={end=>replaceOverlay({end})}/></View>
          <Btn text="إزالة العنصر" onPress={()=>{replaceMan({overlays:m.overlays.filter((_,i)=>i!==overlayIndex)});setOverlayIndex(Math.max(0,overlayIndex-1));}}/>
        </View>}
      </>}
      {tab==='audio'&&<>
        <Text style={s.label}>{ui('المؤثرات الصوتية الأصلية')}</Text><View style={s.row}>{sounds.map(effect=><Btn key={effect} text={label(effect)} onPress={()=>appendSound(effect)}/>)}</View>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:audioRights}} onPress={()=>setAudioRights(v=>!v)} style={s.button}><Text style={s.buttonText}>{audioRights?'☑ ':'☐ '}{ui('أقر بأن لدي حق استخدام الصوت')}</Text></Pressable>
        <Btn text="إضافة صوت من الجهاز" disabled={!audioRights||locked} onPress={addAudio}/><View style={s.row}>{draft.sources.map((source,index)=>source.kind==='audio'&&<Btn key={source.uri} text={ui('إزالة مصدر الصوت')+' '+(index+1)} disabled={locked} onPress={()=>removeSource(index)}/>)}</View>
        <View style={s.row}>{m.audio.map((a,i)=><Btn key={i} text={(i+1)+' '+(a.kind==='sfx'?label(a.effect):ui('صوت الجهاز'))} selected={audioIndex===i} onPress={()=>setAudioIndex(i)}/>)}</View>
        {audio&&<View style={s.card}>
          <NumberField title="وقت بدء الصوت (ثانية)" value={audio.at} max={Math.max(0,length-.04)} onChange={at=>replaceAudio({at})}/>
          <NumberField title="مستوى الصوت" value={audio.volume} max={1} step={.1} onChange={volume=>replaceAudio({volume})}/>
          <Btn text={audio.volume===0?'تشغيل الصوت':'كتم الصوت'} onPress={()=>replaceAudio({volume:audio.volume===0?1:0})}/>
          {audio.kind==='source'&&<View style={s.row}><NumberField title="بداية الصوت (ثانية)" value={audio.in} max={audio.out-.04} onChange={value=>replaceAudio({in:value})}/><NumberField title="نهاية الصوت (ثانية)" value={audio.out} min={audio.in+.04} max={draft.sources[audio.source].duration} onChange={out=>replaceAudio({out})}/></View>}
          <Btn text="إزالة الصوت" onPress={()=>{replaceMan({audio:m.audio.filter((_,i)=>i!==audioIndex)});setAudioIndex(Math.max(0,audioIndex-1));}}/>
        </View>}
      </>}
      {tab==='cover'&&<View style={s.card}>
        <NumberField title="إطار الغلاف (ثانية)" value={m.cover.time} max={Math.max(0,length-.002)} step={.25} onChange={time=>replaceCover({time})}/>
        <Field title="عنوان الغلاف" maxLength={100} value={m.cover.title} onChange={title=>replaceCover({title})}/>
        <Choice title="نوع الخط" options={fonts} value={m.cover.font} onChange={font=>replaceCover({font})}/>
        <Choice title="لون النص" options={colorOptions} value={m.cover.color} onChange={color=>replaceCover({color})}/>
        <Position value={m.cover} onChange={replaceCover}/>
      </View>}
      <Field title="وصف المنشور" disabled={!!existingClip} value={draft.title} maxLength={100} onChange={title=>edit(d=>({...d,title}))}/>
      <Pressable disabled={!!existingClip} accessibilityRole="switch" accessibilityLabel={ui('السماح بتنزيل الفيديو')} accessibilityState={{checked:draft.allowDownload,disabled:!!existingClip}} onPress={()=>edit(d=>({...d,allowDownload:!d.allowDownload}))} style={s.button}><Text style={s.buttonText}>{ui('السماح بتنزيل الفيديو')} · {ui(draft.allowDownload?'مفعّل':'معطّل')}</Text></Pressable>
      <View style={s.row}><Btn text="شروط الخدمة" onPress={()=>setPolicy('terms')}/><Btn text="سياسة الخصوصية" onPress={()=>setPolicy('privacy')}/></View>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted}} onPress={()=>setAccepted(v=>!v)} style={s.button}><Text style={s.buttonText}>{accepted?'☑ ':'☐ '}{ui('أوافق على نشر المنشور ومشاركته')}</Text></Pressable>
      <Btn text="معالجة المعاينة النهائية" disabled={busy||!m.segments.length||!accepted||!!existingClip&&!draft.replace} selected onPress={render}/>
      <Text style={s.note}>{ui('المعاينة النهائية تُنتج من نفس الملف الذي سيُنشر؛ لا يُنشر شيء قبل موافقتك.')}</Text>
      </>}
      {!!notice&&<Text accessibilityRole="alert" style={s.error}>{notice}</Text>}
      {busy&&<ActivityIndicator color="#77e6d0"/>}
    </ScrollView>
    {policy&&<PolicyModal page={policy} endpoint={endpoint} onClose={()=>setPolicy(null)}/>}
  </View>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#101722'},header:{padding:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,backgroundColor:'#172331'},
  heading:{fontSize:17,fontWeight:'800',color:'#fff',flexShrink:1},content:{padding:14,gap:10},row:{flexDirection:'row',flexWrap:'wrap',gap:6,alignItems:'center'},group:{gap:4},label:{color:'#fff',fontSize:14,fontWeight:'600'},note:{color:'#a7c1bc',fontSize:13},error:{color:'#ff9ca6',fontSize:15},
  button:{backgroundColor:'#304744',minHeight:43,borderRadius:9,paddingHorizontal:10,paddingVertical:8,justifyContent:'center',alignItems:'center'},buttonText:{color:'#fff',fontWeight:'600',fontSize:13},selected:{backgroundColor:'#77e6d0'},disabled:{opacity:.45},card:{padding:11,borderRadius:12,backgroundColor:'#22323e',gap:8},
  number:{gap:4,flexShrink:1},input:{minHeight:44,paddingHorizontal:10,borderRadius:8,backgroundColor:'#34484a',color:'#fff',fontSize:15},
  positionBoard:{width:116,height:206,alignSelf:'center',backgroundColor:'#111922',borderColor:'#77e6d0',borderWidth:1,overflow:'hidden',borderRadius:7},positionDot:{position:'absolute',width:16,height:16,borderRadius:8,backgroundColor:'#38695f',alignItems:'center',justifyContent:'center'},preview:{alignItems:'center',gap:8,backgroundColor:'#090d12',padding:8,borderRadius:10},video:{height:250,width:'100%',backgroundColor:'#000'},cover:{height:230,width:'100%',backgroundColor:'#000'},track:{height:8,borderRadius:4,overflow:'hidden',backgroundColor:'#35403f'},bar:{height:8,backgroundColor:'#77e6d0'}});

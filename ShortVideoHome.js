import {MusicPlayback,musicSource} from './AndroidMusic';
import OfficialFollow from './OfficialFollow';
import {useShortCaption} from './useShortCaption';
import {PublishedAlbum,Overlay} from './Album';
import {SearchButton,VideoInsights} from './DiscoveryScreens';
import {useWatchVisit} from './useWatchVisit';
import {knownViews, latestViews, viewLabel} from './short-view-count.mjs';
import {seriesKind, dramaEpisodeUrl, protectedSeriesSource, isPlayableLanding, prioritizeSeriesLanding, seriesContinueLabel} from './short-series-dispatch.mjs';
import {useShortPlayback} from './useShortPlayback';
import {useProtectedShortPlayback} from './ProtectedShortPlayback';
import {shortPreloadWindow,warmShortIds,shortSourceKinds,shortSourceKind,failShortSource,coalescePending} from './short-playback.mjs';
import AdvancedShortEditor from './AdvancedShortEditor';
import {editorPosterUri,canEditPublishedVideo,safeMediaRevision} from './short-editor-model.mjs';
import {uiError,ui as appText,interfaceLocale,isRTL} from './interface-language.mjs';
import {feedPage,mergeFeedPage,feedQuery,loadFeedPreference,saveFeedPreference} from './short-feed-scope.mjs';
import * as FileSystem from 'expo-file-system';
import {useClipReaction} from './useClipReaction';
import {downloadAllowed,canChangeDownloadPolicy,downloadPolicyPayload,confirmDownloadPolicy,shortDownloadUrl} from './short-download-policy.mjs';
import auth from '@react-native-firebase/auth';
import {shortProfile} from './photo';
import ShortReactionPeople from './ShortReactionPeople';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,Alert,FlatList,Image,Linking,Modal,PanResponder,Platform,ScrollView,StyleSheet,TextInput,useWindowDimensions,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import ShortCommentsSheet,{ShortAvatar} from './ShortCommentsSheet';
import VideoTapSurface from './VideoTapSurface';
import ShortSeekBar from './ShortSeekBar';
import DeleteVideoDialog from './DeleteVideoDialog';
import {Player,shareShort,shortStreamUrl,shortVideoUrl,copyShortLink,saveShort,nonce} from './ShortMedia';
import {RoomGiftSheet} from './RoomControls';

const seriesCover=require('./assets/series-viewer-zero-cover.jpg');
const redHeart=require('./assets/actions/like-on.png');
const commentIcon=require('./assets/actions/comment-bubble.png');
const soundOn=require('./assets/actions/sound-on.png');
const soundOff=require('./assets/actions/sound-off.png');
const liveBroadcastIcon=require('./assets/actions/live-broadcast.png');
const copy={title:'صندوق الهدايا',close:'إغلاق',balance:'الماس المشترى',wallet:'المحفظة',shop:'شراء الماس',send:'إرسال'};

function Button({label,onPress,onLongPress,children,disabled=false,selected,onPaper=false}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} onLongPress={onLongPress} style={[s.button,disabled&&{opacity:.45}]}>
    {children||<Text style={onPaper?s.paperLabel:s.label}>{label}</Text>}
  </Pressable>;
}
function SoundControl({muted,setMuted,belowHeader=false}){
  function toggleSound(){
    const next=!muted;
    setMuted(next);
  }
  return <View style={[s.audio,belowHeader&&{top:76}]}><Button label={muted?appText('تشغيل الصوت'):appText('كتم الصوت')} onPress={toggleSound}><Image accessible={false} source={muted?soundOff:soundOn} style={s.soundIcon}/></Button></View>;
}
function VideoSettings({actions,onClose,closeLabel}){
  return <Modal transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.settingsOverlay}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose}/>
      <ScrollView style={s.settingsSheet} contentContainerStyle={s.settingsContent} accessibilityViewIsModal>
        {[{label:closeLabel,onPress:onClose},...actions].map(action=>
          <Pressable accessibilityRole={action.checked===undefined?"button":"switch"} accessibilityState={action.checked===undefined?undefined:{checked:action.checked,disabled:!!action.disabled}} disabled={action.disabled} key={action.label} onPress={action.onPress} style={s.settingsRow}>
            <Text style={[s.settingsLabel,action.destructive&&s.destructiveLabel]}>{action.checked===undefined?'':action.checked?'● ':'○ '}{action.label}</Text>
          </Pressable>)}
      </ScrollView>
    </View>
  </Modal>;
}
function Panel({onClose,children,closeLabel='إغلاق',busy=false}){
  return <Modal transparent animationType="slide" onRequestClose={()=>{if(!busy)onClose();}}>
    <View style={s.scrim}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} disabled={busy} onPress={onClose}/>
      <ScrollView style={s.panel} accessibilityViewIsModal keyboardShouldPersistTaps="handled" contentContainerStyle={s.panelContent}>
        <Button onPaper label={closeLabel} disabled={busy} onPress={onClose}/>{children}
      </ScrollView>
    </View>
  </Modal>;
}
class ShortClipBoundary extends React.Component {
  state={failed:false,original:false,attempt:0};

  static getDerivedStateFromError(){return {failed:true};}

  componentDidCatch(error){
    console.warn('Clipi clip rendering failed',error?.message);
    if(!this.state.original&&Platform.OS==='android'&&this.props.clip.streamReady&&!this.props.clip.photoCount){
      this.setState({failed:false,original:true});
    }
  }

  render(){
    const {failed,original,attempt}=this.state;
    const {children,translate}=this.props;
    if(!failed)return children(original,attempt);
    return <View style={[s.fill,s.clipFallback]}>
      <Text style={s.label}>{translate('تعذّر تشغيل الفيديو')}</Text>
      <Button label={translate('إعادة المحاولة')} onPress={()=>this.setState(state=>({failed:false,attempt:state.attempt+1}))}/>
    </View>;
  }
}

// Separate card: a locked row never mounts the video player, seeks, music or watch tracking.
function SeriesRedirectCard({item,isCurrent,playable,onSettled,translate}){
  const [error,setError]=useState('');
  const url=dramaEpisodeUrl(item);
  useEffect(()=>{if(isCurrent&&playable)onSettled(item.id)},[item.id,isCurrent,playable,onSettled]);
  return <View testID="series-redirect-card" style={s.seriesPromo}>
    <Image accessible={false} source={seriesCover} resizeMode="cover" style={s.seriesCover}/>
    <View pointerEvents="none" style={s.seriesShade}/>
    {isCurrent&&<View style={s.seriesPromoPanel}><Text style={s.seriesBrand}>DramaZivo</Text><Text style={s.seriesTitle}>{item.title||translate('فيديو')}</Text>
    <Text style={s.seriesHint}>{translate('الحلقة')} {item.seriesSlot}</Text>
    {knownViews(item.views)&&<Text testID="short-view-count" style={s.views}>{viewLabel(item.views,translate('مرات المشاهدة'),interfaceLocale())}</Text>}
    <Pressable testID="series-watch-external" accessibilityRole="link" accessibilityLabel={seriesContinueLabel(interfaceLocale())} disabled={!url} style={[s.seriesButton,!url&&{opacity:.45}]} onPress={async()=>{
      if(!url)return;setError('');
      try{await Linking.openURL(url)}catch{setError(translate('تعذّر فتح الرابط'))}
    }}><Text style={s.seriesButtonText}>{seriesContinueLabel(interfaceLocale())}</Text></Pressable>
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.seriesHint}>{error}</Text>}</View>}
  </View>;
}
function SeriesFounderCard(props){
  const {item,viewer,isCurrent,playable,request,endpoint,translate,onSettled}=props;
  const [source,setSource]=useState(null),[retry,setRetry]=useState(0),[failed,setFailed]=useState(false);
  useEffect(()=>{
    let live=true;setSource(null);setFailed(false);
    if(!isCurrent||!playable||!viewer?.uid||seriesKind(item)!=='founder')return;
    request('/account-number',{op:'shortSeriesOpen',clip:item.id,seriesSlot:item.seriesSlot}).then(async result=>{
      if(!live||auth().currentUser?.uid!==viewer.uid)return;
      const token=await auth().currentUser.getIdToken();
      if(!live||auth().currentUser?.uid!==viewer.uid)return;
      const granted=protectedSeriesSource(endpoint,result,item.id,token);
      if(granted)setSource(granted);else setFailed(true);
    }).catch(()=>{if(live)setFailed(true)});
    return ()=>{live=false;};
  },[item.id,item.seriesSlot,viewer?.uid,isCurrent,playable,request,endpoint,retry]);
  useEffect(()=>{if(isCurrent&&playable&&failed)onSettled(item.id)},[isCurrent,playable,failed,item.id,onSettled]);
  if(!isCurrent||!playable)return <View style={s.seriesCard}/>;
  if(!source)return <View testID="series-founder-preparing" style={s.seriesCard}><Text style={s.seriesTitle}>{item.title}</Text>
    {failed?<Button label={translate('إعادة المحاولة')} onPress={()=>setRetry(n=>n+1)}/>:<ActivityIndicator color="white"/>}
  </View>;
  return <Clip {...props} seriesPlayback={source} onSeriesError={()=>{setSource(null);setFailed(true)}}/>;
}
function SeriesAwareClip(props){
  const kind=seriesKind(props.item);
  if(kind==='redirect')return <SeriesRedirectCard {...props}/>;
  if(kind==='founder')return <SeriesFounderCard {...props}/>;
  return <Clip {...props}/>;
}
const sessionReactionPreferences=new Map();
function Clip({item,preferOriginal,isCurrent,showDeleteButton,canDeleteAsAppOwner,onSettled,preloadReady,playback,onHide,liveRooms,onVisitLive,onAuthor,onCommentAuthor,followRevision,onFollowChange,followLabels,endpoint,request,gifts,onWallet,onShop,playable,onReport,muted,setMuted,viewer,viewMode,setViewMode,topHeight,onDeleted,onEditPublished,onViewCount,translate,seriesPlayback,onSeriesError}){
  const [stats,setStats]=useState(null),[dialog,setDialog]=useState(''),[message,setMessage]=useState('');
  const playerRef=useRef(null);
  const [reportedViews,setReportedViews]=useState(null);
  const reportViews=value=>{if(knownViews(value)){setReportedViews(old=>latestViews(old,value));onViewCount?.(item.id,value);}};
  const [paused,setPaused]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [playbackUnavailable,setPlaybackUnavailable]=useState(false);
  const [playbackAttempt,setPlaybackAttempt]=useState(0);
  const [preloadFailed,setPreloadFailed]=useState(false);

  useEffect(()=>{
    if(!isCurrent||!playable||(!item.photoCount&&!playing))return;
    const timer=setTimeout(()=>onSettled(item.id),450);
    return ()=>clearTimeout(timer);
  },[item.id,item.photoCount,isCurrent,playable,playing,onSettled]);
  useWatchVisit({clip:item.id,viewer:viewer?.uid,active:!item.photoCount&&isCurrent&&playable,playing,playerRef,playback,request,onRecorded:reportViews});
  async function hide(){
    if(lock.current)return;
    lock.current=true;
    try{await request('/account-number',{op:'shortHide',clip:item.id});if(alive.current){setDialog('');onHide(item.id);}}
    catch(e){if(alive.current){setDialog('');setMessage(uiError(e));}}
    finally{lock.current=false;}
  }
  useEffect(()=>{if(!isCurrent)setPaused(false);},[isCurrent]);
  const [visibleVideoHeight,setVisibleVideoHeight]=useState(null);
  const [commentCount,setCommentCount]=useState(null);
  const [balance,setBalance]=useState(null);
  const alive=useRef(true),lock=useRef(false),pending=useRef(null);
  const deleting=useRef(false);
  const [busyDelete,setBusyDelete]=useState(false);
  const ownerUid=stats?.owner || item.owner;
  const caption=useShortCaption(playerRef,stats?.cues,isCurrent&&playable);
  const liveRoom=ownerUid&&liveRooms?.find(room=>room.ownerUid===ownerUid);
  const isAuthor=stats?.canDelete ?? item.canDelete ?? (!!viewer?.uid && ownerUid===viewer.uid);
  const canDelete=isAuthor||canDeleteAsAppOwner;
  const isPhotoPost=!!item.photoCount;
  const policyRevision=useRef(0),policyLock=useRef(false);
  const [policyBusy,setPolicyBusy]=useState(false);
  const allowDownload=!seriesPlayback&&downloadAllowed(item,stats);
  const canEditDownloadPolicy=!seriesPlayback&&canChangeDownloadPolicy(item,ownerUid,viewer?.uid);
  const protection=useProtectedShortPlayback(item.id,!allowDownload&&isCurrent&&playable);
  const allowPlayer=allowDownload||(isCurrent&&playable&&protection.ready);
  const canEditVideo=!seriesPlayback&&canEditPublishedVideo(item,ownerUid,viewer?.uid);
  const deleteLabel=translate(isPhotoPost?'حذف منشور الصور':'حذف الفيديو');
  function openDelete(){
    if(!canDelete)return;
    setMessage('');setDialog('delete');setViewMode('delete');
  }
  function cancelDelete(){
    if(!deleting.current){setDialog('');setViewMode('');}
  }
  async function confirmDelete(){
    if(!canDelete||deleting.current)return;
    deleting.current=true;setBusyDelete(true);setMessage('');
    try{
      await api('shortDelete');
      onDeleted(item.id,{isPhotoPost});
    }catch(error){
      if(alive.current){
        const fallback=isPhotoPost?'تعذّر حذف منشور الصور. حاول مجددًا':'تعذّر حذف الفيديو. حاول مجددًا';
        setMessage(error.status===503?translate(fallback):uiError(error,fallback));
      }
    }finally{
      deleting.current=false;
      if(alive.current)setBusyDelete(false);
    }
  }
  const source=seriesPlayback||shortVideoUrl(endpoint,item.id,item.mediaRevision);
  const [failedSources,setFailedSources]=useState([]);
  const sourceKinds=shortSourceKinds(item,{android:Platform.OS==='android',preferOriginal,protectedGrant:!!seriesPlayback});
  const sourceKind=shortSourceKind(sourceKinds,failedSources);
  const useStream=sourceKind==='stream';
  const playbackSource=useStream?shortStreamUrl(endpoint,item.id,item.mediaRevision):source;
  const coverUri=seriesPlayback?null:editorPosterUri(endpoint,item),coverKey=(seriesPlayback?seriesPlayback.uri:playbackSource)+':'+playbackAttempt;
  const [renderedCoverKey,setRenderedCoverKey]=useState(null);
  const shouldPlay=allowPlayer&&isCurrent&&playable&&!paused&&!preloadFailed&&!playbackUnavailable&&dialog!=='insights';
  function onPlaybackError(){
    setPlaying(false);
    if(seriesPlayback){onSeriesError?.();return;}
    // Defer a failed warm attempt until its clip is actually selected.
    if(!isCurrent){setPreloadFailed(true);return;}
    const failure=failShortSource(sourceKinds,failedSources,sourceKind);
    setFailedSources(failure.failed);
    if(failure.exhausted)setPlaybackUnavailable(true);
  }
  function onPlayingChange(value){
    setPlaying(value);
    if(value)setPlaybackUnavailable(false);
  }
  function retryPlayback(){
    setPreloadFailed(false);setFailedSources([]);
    setPlaybackUnavailable(false);
    setPlaybackAttempt(value=>value+1);
  }

  useEffect(()=>{if(isCurrent&&preloadFailed)retryPlayback();},[isCurrent,preloadFailed]);
  const mountPlayer=isCurrent||(playable&&preloadReady&&!preloadFailed);

  const [slide,setSlide]=useState(0);
  const shareUrl=seriesPlayback?(dramaEpisodeUrl(item)||endpoint+'/#short='+encodeURIComponent(item.id)):item.photoCount||!!safeMediaRevision(item.mediaRevision)||!allowDownload||!stats||stats.overlay||stats.cues?.length?endpoint+'/#short='+encodeURIComponent(item.id):source;
  const sameReactionAccount=()=>!!viewer?.uid&&auth().currentUser?.uid===viewer.uid;
  const requireReactionAccount=()=>{if(!sameReactionAccount())throw Object.assign(Error('Account changed'),{name:'AbortError'});};
  const api=(op,body={})=>{
    if(['shortReaction','shortProfileFollow','shortReactions'].includes(op))requireReactionAccount();
    return request('/account-number',{op,clip:item.id,...body});
  };
  async function toggleDownloadPolicy(){
    if(!canEditDownloadPolicy||!sameReactionAccount()||policyLock.current)return;
    policyLock.current=true;setPolicyBusy(true);
    const wanted=!allowDownload;
    try{
      const result=await api('shortDownloadPolicy',downloadPolicyPayload(wanted));
      confirmDownloadPolicy(result,wanted);
      if(alive.current&&sameReactionAccount()){policyRevision.current++;setStats(old=>({...old,allowDownload:wanted}));setDialog('');}
    }catch(e){if(alive.current&&sameReactionAccount()){setMessage(uiError(e,'تعذّر تعديل خيار التنزيل'));setDialog('');}}
    finally{policyLock.current=false;if(alive.current)setPolicyBusy(false);}
  }
  async function downloadCurrent(){
    if(!allowDownload)return;
    await saveShort(item.id,isPhotoPost?source+'?photo='+slide:shortDownloadUrl(endpoint,item.id),isPhotoPost);
  }
  const reactionPreference=useRef(null);
  useEffect(()=>{if(typeof stats?.reactionPreference==='boolean'&&!sessionReactionPreferences.has(viewer?.uid)){reactionPreference.current=stats.reactionPreference;sessionReactionPreferences.set(viewer?.uid,stats.reactionPreference)}},[stats?.reactionPreference]);
  const {reaction,total:reactionTotal,counts:reactionCounts,react,like,initialize}=useClipReaction(
    async wanted=>{
      requireReactionAccount();
      const uid=viewer.uid;
      if(wanted&&sessionReactionPreferences.has(uid))reactionPreference.current=sessionReactionPreferences.get(uid);
      if(wanted&&reactionPreference.current===null){
        const chosen=await new Promise(resolve=>Alert.alert(translate('خصوصية التفاعل'),translate('هل تريد إظهار اسمك وصورتك العامة للمشاهدين مع تفاعلاتك الجديدة؟ يمكنك تغيير هذا الاختيار لاحقًا.'),[{text:translate('احتفظ به خاصًا'),onPress:()=>resolve(false)},{text:translate('مشاركة التفاعل'),onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
        requireReactionAccount();
        reactionPreference.current=chosen;
      }
      const profile=wanted?await shortProfile(viewer):null;
      requireReactionAccount();
      if(wanted)sessionReactionPreferences.set(uid,reactionPreference.current);
      return api('shortReaction',{reaction:wanted,publicReaction:!!wanted&&reactionPreference.current===true,...(wanted?{publicPreference:reactionPreference.current,profile}:{})});
    },
    ()=>setMessage(translate('تعذّر حفظ الإعجاب. حاول مرة ثانية'))
  );
  const canSeeReactions=!!viewer?.uid&&stats?.canViewReactions!==false;
  const firstPage=useRef(null);
  function firstComments(){
    if(firstPage.current && Date.now()-firstPage.current.time<15000)return firstPage.current.result;
    const entry={time:Date.now(),result:api('shortComments',{parent:null,before:null})};
    firstPage.current=entry;
    entry.result.catch(()=>{if(firstPage.current===entry)firstPage.current=null;});
    return entry.result;
  }
  const pendingState=useRef(null);
  useEffect(()=>{
    let current=true;
    alive.current=true;
    if(!isCurrent)return ()=>{alive.current=false;};
    const observedPolicyRevision=policyRevision.current;
    coalescePending(pendingState,viewer?.uid+':'+item.id+':'+followRevision,()=>api('shortState')).then(v=>{
      if(!current)return;
      reportViews(v.views);initialize(v);setStats(old=>policyRevision.current===observedPolicyRevision?v:{...v,allowDownload:old?.allowDownload});
      if(v.commentCount!=null)setCommentCount(previous=>previous??v.commentCount);
    }).catch(()=>{});
    return ()=>{current=false;alive.current=false;};
  },[item.id,followRevision,isCurrent]);
  function copyLink(){
    setDialog('');
    run(async()=>{
      await copyShortLink(shareUrl);
      if(alive.current)setMessage(translate('تم نسخ رابط الفيديو'));
    });
  }
  async function run(fn){
    try{await fn();}catch(e){if(alive.current&&e.name!=='AbortError')setMessage(uiError(e,'تعذّرت العملية'));}
  }
  function openComments(){setMessage('');setDialog('comments');setViewMode('half');}
  function closeComments(){setVisibleVideoHeight(null);setDialog('');setViewMode('');}
  async function follow(){
    if(lock.current||!stats?.social)return;
    lock.current=true;
    try{const v=await api('shortFollow',{following:!stats.following,profile:{name:viewer?.name,avatar:viewer?.avatar}});if(alive.current)setStats(prev=>({...prev,following:v.following,followsYou:v.followsYou,friends:v.friends}));onFollowChange?.();}
    catch(e){if(alive.current)setMessage(uiError(e,'تعذّرت المتابعة'));}finally{lock.current=false;}
  }
  const showing=dialog==='comments';
  const authorName=stats?.authorName||appText('صاحب المقطع');
  async function submit(kind,value,callback,quantity=1){
    if(lock.current)return;
    if(kind==='shortGift'&&!isCurrent){
      setMessage(appText('الفيديو غير متاح'));
      return;
    }
    lock.current=true;setMessage('');
    if(pending.current?.kind!==kind||pending.current.value!==value||pending.current.quantity!==quantity||pending.current.clip!==item.id)
      pending.current={kind,value,quantity,clip:item.id,nonce:nonce()};
    try{
      const key=pending.current.nonce;
      const result=await api(kind,{nonce:key,...(kind==='shortGift'?{gift:value,quantity}:{body:value})});
      pending.current=null;
      if(alive.current)callback(result);
    }catch(e){if(alive.current)setMessage(uiError(e,'تعذّر الإرسال'));}
    finally{lock.current=false;}
  }
  function openGifts(){
    setDialog('gift');
    setMessage('');
  }
  useEffect(()=>{
    if(dialog!=='gift')return;
    let current=true;
    setBalance(null);
    request('/account-number',{op:Platform.OS==='android'?'walletPocket':'wallet'}).then(v=>{
      if(current)setBalance(Number.isSafeInteger(v?.diamonds)?v.diamonds:null);
    }).catch(()=>{if(current)setBalance(null);});
    return ()=>{current=false;};
  },[dialog,item.id]);
  return <View style={s.fill}>
    <View style={showing?[s.compactVideo,{height:visibleVideoHeight??topHeight}]:StyleSheet.absoluteFill}>{item.photoCount?<PublishedAlbum item={item} source={source} notes={stats?.photos} active={isCurrent&&playable} request={request} onIndex={setSlide}/>:<>{mountPlayer&&allowPlayer&&<Player key={playbackAttempt} playback={playback} clipId={item.id} source={playbackSource} onPlaybackError={onPlaybackError} onPlayingChange={onPlayingChange} fit={showing?'contain':'cover'} mountedSurface={isCurrent&&playable} active={shouldPlay} muted={muted} playerRef={playerRef} onMuteRequired={setMuted} onFrame={()=>{setRenderedCoverKey(coverKey);if(isCurrent&&playable)onSettled(item.id)}}/>}{coverUri&&renderedCoverKey!==coverKey&&mountPlayer&&allowPlayer&&<Image accessible={false} pointerEvents="none" source={{uri:coverUri}} resizeMode={showing?'contain':'cover'} style={StyleSheet.absoluteFill}/>}<Overlay text={stats?.overlay}/></>}</View>
    {isCurrent&&!showing&&dialog!=='delete'&&<>
    <MusicPlayback source={musicSource(endpoint,stats?.music)} video={item.photoCount?null:playerRef}
      active={allowPlayer&&isCurrent&&playable&&!paused&&!muted&&dialog!=='insights'&&(!!item.photoCount||playing)}/>
    {!item.photoCount&&<VideoTapSurface clipId={item.id} buffering={shouldPlay&&!playing&&!playbackUnavailable}
      loadingLabel={translate('جارٍ تحميل الفيديو…')} paused={paused} playing={playing} onPlaybackPress={()=>setPaused(previous=>!previous)}
      playbackLabel={translate(paused?'استئناف الفيديو':'إيقاف الفيديو مؤقتًا')}
      onDoubleTap={confirm=>like(true,confirm)}/>}
    {!isPhotoPost&&protection.failed&&<View style={s.playbackFallback}><Text style={s.label}>{translate('تعذّر تشغيل الفيديو المحمي')}</Text></View>}
    {!isPhotoPost&&playbackUnavailable&&<View pointerEvents="box-none" style={s.playbackFallback}>
      <Button label={translate('إعادة المحاولة')} onPress={retryPlayback}/>
    </View>}
    {(!item.photoCount||stats?.music)&&<SoundControl belowHeader {...{playerRef,muted,setMuted}}/>}
    {/* Keep Pi’s physical left action stack even when Android is set to RTL. */}
    <View pointerEvents="box-none" style={s.actionLayout}>
    <View testID="short-video-action-rail" style={s.rail}>
      <View style={s.authorBadge}><Pressable accessibilityRole="button" accessibilityLabel={translate('عرض الملف الشخصي')+' · '+authorName}
        disabled={!ownerUid} onPress={()=>onAuthor(ownerUid,authorName,item.id,isAuthor,stats?.authorAvatar)}><ShortAvatar name={authorName} avatar={stats?.authorAvatar} size={40}/></Pressable>
        {liveRoom&&onVisitLive&&<Pressable accessibilityRole="button" accessibilityLabel={appText('دخول البث المباشر')+' · '+authorName}
          style={{backgroundColor:'#992449',borderColor:'white',borderWidth:1,borderRadius:15,minHeight:44,marginBottom:6,paddingHorizontal:6,justifyContent:'center'}}
          onPress={()=>onVisitLive(liveRoom)}><Text style={{color:'white',fontSize:12}}>{appText('مباشر الآن')}</Text></Pressable>}
        {stats?.social&&stats.owner!==viewer?.uid&&<Pressable accessibilityRole="button" accessibilityLabel={stats.friends?(followLabels?.friends??appText('أصدقاء')):stats.following?(followLabels?.followed??appText('متابَع')):stats.followsYou?appText('ردّ المتابعة'):(followLabels?.follow??appText('متابعة'))} accessibilityState={{selected:!!stats.following}} onPress={follow} style={s.follow}><Text style={s.followText}>{stats.friends?(followLabels?.friends??appText('أصدقاء')):stats.following?(followLabels?.followed??appText('متابَع')):stats.followsYou?appText('ردّ المتابعة'):(followLabels?.follow??appText('متابعة'))}</Text></Pressable>}</View>
      <Button label={reaction==='like'?appText('إلغاء الإعجاب'):appText('إعجاب')} selected={reaction==='like'} onPress={()=>like()}>
        {reaction==='like'?<Image source={redHeart} style={s.heart}/>:<Text style={s.icon}>♥</Text>}
        {reactionTotal!=null&&<Text style={s.count}>{reactionCounts.like??0}</Text>}
      </Button>
      <Button label={appText("التعليقات")} onPress={openComments}><Image source={commentIcon} style={s.commentIcon}/>{commentCount!=null&&<Text style={s.count}>{commentCount}</Text>}</Button>
      <Button label={appText(isPhotoPost?"مشاركة الصور":"مشاركة الفيديو")} onPress={()=>run(()=>shareShort(shareUrl))}><Image source={require('./assets/actions/share-left.png')} style={s.soundIcon}/><Text style={s.count}>{appText("مشاركة")}</Text></Button>
      {allowDownload&&<Button label={appText(isPhotoPost?"تنزيل الصورة":"تنزيل الفيديو")} onPress={()=>run(downloadCurrent)}><Image source={require('./assets/actions/download.png')} style={s.soundIcon}/></Button>}
      <Button label={appText("المزيد")} onPress={()=>setDialog('more')}><Text style={s.label}>•••</Text></Button>
    </View>
    <View testID="short-video-caption" pointerEvents="box-none" style={s.caption}>{!!caption&&<Text selectable style={{alignSelf:"flex-start",backgroundColor:"rgba(0,0,0,.7)",color:"white",paddingHorizontal:6}}>{caption}</Text>}<Text selectable style={s.label}>{authorName}</Text>{isPhotoPost&&<Text style={s.photoBadge}>{translate('منشور صور')}</Text>}{!!item.title&&<Text selectable style={s.count}>{item.title}</Text>}
      {!isPhotoPost&&knownViews(latestViews(item.views,stats?.views,reportedViews))&&<Text testID="short-view-count" style={s.views}>{viewLabel(latestViews(item.views,stats?.views,reportedViews),translate('مرات المشاهدة'),interfaceLocale())}</Text>}
      {showDeleteButton&&canDelete&&!dialog&&<Pressable accessibilityRole="button" accessibilityLabel={deleteLabel} onPress={openDelete} style={s.deleteChip}>
        <Text style={s.deleteLabel}>{deleteLabel}</Text>
      </Pressable>}
      
      {!!message&&!dialog&&<Text accessibilityLiveRegion="polite" style={s.label}>{appText(message)}</Text>}</View>
    </View>
    {!isPhotoPost&&isCurrent&&playable&&!playbackUnavailable&&<ShortSeekBar key={playbackSource+':'+playbackAttempt}
      playerRef={playerRef} label={translate('التنقل داخل الفيديو')}/>}
    {dialog==='more'&&<VideoSettings closeLabel={translate('إغلاق')} onClose={()=>setDialog('')} actions={[
      ...(canEditVideo?[{label:translate('تعديل الفيديو'),onPress:()=>{if(sameReactionAccount()){setDialog('');onEditPublished?.(item.id,ownerUid);}}}]:[]),
      ...(canDelete?[{label:deleteLabel,onPress:openDelete,destructive:true}]:[]),
      ...(canEditDownloadPolicy?[{label:translate('السماح بتنزيل الفيديو'),checked:allowDownload,disabled:policyBusy,onPress:toggleDownloadPolicy}]:[]),
      {label:translate(isPhotoPost?'نسخ رابط الصور':'نسخ رابط الفيديو'),onPress:copyLink},
      {label:translate('إهداء الفيديو'),onPress:openGifts},
      ...(isAuthor?[{label:translate('إحصاءات الفيديو'),onPress:()=>setDialog('insights')}]:onHide?[{label:translate('غير مهتم'),onPress:hide}]:[]),
        ...(onReport?[{label:translate('إبلاغ عن الفيديو'),onPress:()=>{setDialog('');onReport(item.id);}}]:[])
    ]}/>}
    </>}
    {dialog==='delete'&&<DeleteVideoDialog translate={translate} isPhotoPost={isPhotoPost} busy={busyDelete} error={message} onCancel={cancelDelete} onConfirm={confirmDelete}/>}
    {dialog==='insights'&&isCurrent&&<VideoInsights request={request} clip={item.id} onClose={()=>setDialog('')}/>}
    {showing&&<ShortCommentsSheet onProfile={onCommentAuthor?row=>{
      closeComments();
      onCommentAuthor(row.uid,row.name||appText('مستخدم كليبي'),item.id,row.uid===viewer?.uid,row.avatar);
    }:undefined} onReportComment={onReport?row=>{closeComments();onReport(item.id,row)}:undefined} firstComments={firstComments} invalidateComments={()=>{firstPage.current=null;}} clip={item.id} owner={stats?.owner} viewer={viewer} request={request} count={commentCount}
      engagement={{reaction,counts:reactionCounts,total:reactionTotal,error:message,react:value=>{setMessage('');return react(value)},owner:canSeeReactions,renderPeople:filter=>canSeeReactions?<ShortReactionPeople key={filter+':'+reactionTotal+':'+reaction} owner={ownerUid} viewer={viewer?.uid} viewerProfile={viewer} onPreference={value=>{reactionPreference.current=value;if(viewer?.uid)sessionReactionPreferences.set(viewer.uid,value);setStats(old=>({...old,reactionPreference:value}))}} selected={reaction} request={api} translate={translate} filter={filter} onProfile={row=>{closeComments();onCommentAuthor?.(row.uid,row.name||appText('مستخدم كليبي'),item.id,row.uid===viewer?.uid,row.avatar)}}/>:null}}
      onVisibleHeight={setVisibleVideoHeight} onCount={setCommentCount} topHeight={topHeight} expanded={viewMode==='expanded'} onExpand={()=>setViewMode(viewMode==='expanded'?'half':'expanded')} onClose={closeComments}/>}
    {dialog==='gift'&&<RoomGiftSheet visible recipientReady={isCurrent} gifts={gifts} allLabel="الكل" translate={appText} copy={copy}
      recipient={item.title||appText('الفيديو')} balance={balance} onWallet={onWallet} onShop={onShop} onClose={()=>setDialog('')}
      onSend={(gift,quantity)=>submit('shortGift',gift[1],()=>{setDialog('');setMessage(appText('تم إرسال الهدية'));},quantity)}>
      <Text style={s.paperLabel}>{message||appText('دعم للمقطع بالماس المشترى. الهدية ما إلها عائد نقدي لصاحب الفيديو.')}</Text>
    </RoomGiftSheet>}
  </View>;
}

async function openPiAccount(openURL){
  try{
    await openURL('pi://clipi-mainnet.liddawiw.workers.dev/room?open=account');
  }catch{
    try{await openURL('market://details?id=pi.browser')}
    catch{await openURL('https://play.google.com/store/apps/details?id=pi.browser')}
  }
}

function useAndroidVideoPaging({list,active,setActive,height,count,locked,onPull,onLeavePage}){
  const [screenReader,setScreenReader]=useState(false);
  useEffect(()=>{
    if(Platform.OS!=='android')return;
    let mounted=true;
    const subscription=AccessibilityInfo.addEventListener('screenReaderChanged',setScreenReader);
    AccessibilityInfo.isScreenReaderEnabled().then(enabled=>{if(mounted)setScreenReader(enabled);}).catch(()=>{});
    return ()=>{mounted=false;subscription.remove();};
  },[]);
  const manual=Platform.OS==='android'&&!screenReader;
  const startPage=useRef(0);
  const latest=useRef(null);
  latest.current={active,height,count,manual,onPull,onLeavePage};
  const responder=useMemo(()=>{
    function scroll(page,animated){
      const {height,count}=latest.current;
      const offset=Math.max(0,Math.min(count-1,page))*height;
      list.current?.scrollToOffset({offset,animated});
    }
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture:(_,gesture)=>{
        const {manual,height,count,active,onPull}=latest.current;
        const pull=onPull&&active===0&&gesture.dy>0;
        return manual&&height>0&&(count>1||pull)&&!locked.current&&gesture.numberActiveTouches===1&&
          Math.abs(gesture.dy)>10&&Math.abs(gesture.dy)>1.3*Math.abs(gesture.dx);
      },
      onPanResponderGrant:()=>{startPage.current=latest.current.active;},
      onPanResponderMove:(_,gesture)=>{
        const {height,count,onLeavePage}=latest.current;
        if(!height)return;
        const position=Math.max(0,Math.min(count-1,startPage.current-gesture.dy/height));
        if(Math.abs(position-startPage.current)>=0.5)onLeavePage();
        scroll(position,false);
      },
      onPanResponderRelease:(_,gesture)=>{
        const {height,count,onPull}=latest.current;
        if(startPage.current===0&&gesture.dy>=64&&onPull){scroll(0,false);onPull();return;}
        const advance=Math.abs(gesture.dy)>=Math.min(80,height*.14) ||
          (Math.abs(gesture.dy)>=18&&Math.abs(gesture.vy)>.5);
        const page=Math.max(0,Math.min(count-1,startPage.current-(advance?Math.sign(gesture.dy):0)));
        setActive(page);scroll(page,true);
      },
      onPanResponderTerminationRequest:()=>false,
      onPanResponderTerminate:()=>{setActive(latest.current.active);scroll(latest.current.active,true);}
    });
  },[list,locked,setActive]);
  return {manual,handlers:manual?responder.panHandlers:{}};
}

export function ShortVideoHome({notificationBell,onSearch,onHiddenClip,roomLabels,liveRooms=[],onVisitLive,onAuthor,onCommentAuthor=onAuthor,followRevision,onFollowChange,followLabels,playable=true,dock,onRooms,translate=appText,endpoint,request,gifts,onWallet,onShop,initialId,onReport,viewer,profileFeed,canDeleteAsAppOwner=false,homePending=false,onHomeSettled}){
  const goLiveLabel=['ar','en'].includes(interfaceLocale())?'Go Live':roomLabels?.startBroadcast||translate('ابدأ البث');
  const fromProfile=!!profileFeed;
  const uid=viewer?.uid||'';
  const [mode,setMode]=useState('forYou'),[loadedScope,setLoadedScope]=useState(''),[storedItems,setItems]=useState(null),[active,setActiveIndex]=useState(0),[height,setHeight]=useState(0),[error,setError]=useState('');
  const [personalize,setPersonalize]=useState(false),[preferenceUid,setPreferenceUid]=useState(''),[feedPrefs,setFeedPrefs]=useState(''),[savingPreference,setSavingPreference]=useState(false);
  const latestUid=useRef(uid);latestUid.current=uid;
  const preferenceOperation=useRef(null);
  const accountCurrent=()=>!!uid&&latestUid.current===uid&&auth().currentUser?.uid===uid;
  useEffect(()=>{
    let current=true;preferenceOperation.current=null;setPreferenceUid('');setFeedPrefs('');setSavingPreference(false);
    if(uid)void loadFeedPreference(FileSystem,uid).then(enabled=>{if(current&&accountCurrent()){setPersonalize(enabled);setPreferenceUid(uid)}});
    return()=>{current=false;preferenceOperation.current=null};
  },[uid]);
  const scope=uid+':'+mode+':'+(mode==='forYou'?String(personalize):''),homeItems=loadedScope===scope?storedItems:null;
  const [retry,setRetry]=useState(0),[notice,setNotice]=useState('');
  const profileClips=profileFeed?.clips;
  const items=useMemo(()=>{
    if(!profileClips)return homeItems ?? [];
    const selected=profileClips.find(clip=>clip.id===initialId);
    return selected?[selected,...profileClips.filter(clip=>clip.id!==initialId)]:profileClips;
  },[profileClips,initialId,homeItems]);
  const [editing,setEditing]=useState(null);
  const editorOpen=!!editing&&editing.uid===uid;
  const playback=useShortPlayback(items[active]?.id,playable&&!editorOpen);
  const [settledClip,setSettledClip]=useState(null);
  const currentClipId=items[active]?.id;
  const warmHistory=useRef({current:null,previous:null});
  if(warmHistory.current.current!==currentClipId)
    warmHistory.current={current:currentClipId,previous:warmHistory.current.current};
  const warmIds=warmShortIds(items,active,warmHistory.current.previous,settledClip,playable&&!editorOpen);

  useEffect(()=>{
    if(!homePending)return;
    if(error||homeItems?.length===0||(settledClip&&settledClip===items[active]?.id)){
      onHomeSettled?.();
      return;
    }
    // An unavailable first clip must not hold account data indefinitely.
    const deadline=setTimeout(()=>onHomeSettled?.(),7000);
    return ()=>clearTimeout(deadline);
  },[homePending,onHomeSettled,error,homeItems?.length,settledClip,items[active]?.id]);
  const latestItems=useRef(items);
  latestItems.current=items;
  const setActive=useCallback(index=>{
    playback.select(latestItems.current[index]?.id);
    setActiveIndex(index);
  },[playback]);
  const removed=useRef(new Set()),list=useRef(null);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),4000);
    return ()=>clearTimeout(timer);
  },[notice]);
  const [muted,setMuted]=useState(false);
  const [liveMenu,setLiveMenu]=useState(false);
  const windowHeight=useWindowDimensions().height;
  const [viewMode,setViewModeState]=useState('');
  const locked=useRef(''),openedHeight=useRef(0);
  function setViewMode(mode){
    if(mode&&!locked.current)openedHeight.current=windowHeight;
    locked.current=mode;setViewModeState(mode);
  }
  const topHeight=Math.round(openedHeight.current*(viewMode==='expanded'?.30:.5));
  function chooseRooms(kind){
    setLiveMenu(false);
    onRooms(kind);
  }
  const page=useRef(null),loading=useRef(false),mounted=useRef(true),generation=useRef(0),lastUid=useRef(uid);
  const [refreshing,setRefreshing]=useState(false);
  const latestScope=useRef(scope);latestScope.current=scope;
  function invalidate(){
    generation.current++;page.current=null;loading.current=false;playback.select(null);setActiveIndex(0);setSettledClip(null);
    list.current?.scrollToOffset({offset:0,animated:false});
  }
  async function toggleFeedPreference(){
    if(!accountCurrent()||preferenceUid!==uid||preferenceOperation.current)return;
    const value=!personalize,operation={};preferenceOperation.current=operation;setSavingPreference(true);
    const valid=()=>accountCurrent()&&preferenceOperation.current===operation;
    try{
      await saveFeedPreference(FileSystem,uid,value);
      if(!valid())return;
      invalidate();setItems(null);setLoadedScope('');setError('');setPersonalize(value);setFeedPrefs('');
    }catch{if(valid()){setFeedPrefs('');setNotice(translate('تعذّر حفظ إعدادات المقاطع'))}}
    finally{if(valid()){preferenceOperation.current=null;setSavingPreference(false)}}
  }
  function chooseFeed(next){
    if(fromProfile||next===mode)return;
    invalidate();setItems(null);setLoadedScope('');setError('');setNotice('');setMode(next);
  }
  useEffect(()=>{
    if(lastUid.current===uid)return;
    lastUid.current=uid;setEditing(null);setViewMode('');removed.current=new Set();invalidate();setMode('forYou');setItems(null);setLoadedScope('');setError('');setNotice('');
  },[uid]);
  const lastInitial=useRef(initialId);
  useEffect(()=>{
    if(lastInitial.current===initialId)return;
    lastInitial.current=initialId;
    if(initialId&&mode!=='forYou')chooseFeed('forYou');
  },[initialId]);
  useEffect(()=>{
    if(fromProfile||!accountCurrent()||preferenceUid!==uid)return;
    let current=true;mounted.current=true;
    const epoch=++generation.current;page.current=null;loading.current=true;
    const valid=()=>current&&accountCurrent()&&epoch===generation.current&&latestScope.current===scope;
    (async()=>{
      try{
        const data=feedPage(await request('/account-number',feedQuery(mode,null,personalize)));
        if(!valid())return;
        page.current=data.nextCursor;
        let all=data.clips.filter(c=>!removed.current.has(c.id));
        const selected=mode==='forYou'&&all.find(c=>c.id===initialId);
        if(mode==='forYou'&&initialId&&!selected&&!removed.current.has(initialId)&&/^[0-9a-f-]{36}$/i.test(initialId)){
          const {clip}=await request('/account-number',{op:'shortLookup',clip:initialId});
          if(!valid())return;
          if(clip&&!removed.current.has(clip.id))all.unshift(clip);
          else setNotice(translate('هذا الفيديو لم يعد متاحًا'));
        }else if(selected)all.unshift(...all.splice(all.indexOf(selected),1));
        if(!valid())return;
        if(mode==='forYou'&&!initialId&&all.length&&seriesKind(all[0])==='redirect'){
          const seenCursors=new Set();
          // A page consisting solely of promotions is not a reason to hide real clips on later pages.
          while(!all.some(isPlayableLanding)&&page.current!=null&&!seenCursors.has(page.current)){
            const before=page.current;seenCursors.add(before);
            let next;
            try{next=feedPage(await request('/account-number',feedQuery(mode,before,personalize)))}catch{break;}
            if(!valid())return;
            all=mergeFeedPage(all,next.clips,removed.current);
            page.current=next.nextCursor===before?null:next.nextCursor;
          }
          if(!valid())return;
          all=prioritizeSeriesLanding(all);
        }
        playback.select(all[0]?.id);setActiveIndex(0);setItems(all);setLoadedScope(scope);setError('');
      }catch{if(valid()){setItems(null);setLoadedScope(scope);setError(appText('تعذّر تحميل المقاطع الجديدة'));}}
      finally{if(valid()){loading.current=false;setRefreshing(false)}}
    })();
    return ()=>{current=false;mounted.current=false;};
  },[retry,initialId,fromProfile,scope,uid,preferenceUid]);
  const [knownFollowRevision,setKnownFollowRevision]=useState(followRevision);
  useEffect(()=>{
    if(followRevision===knownFollowRevision||(!fromProfile&&mode==='following'&&viewMode))return;
    setKnownFollowRevision(followRevision);
    if(!fromProfile&&mode==='following'&&!viewMode){invalidate();setItems(null);setLoadedScope('');setRetry(v=>v+1)}
  },[followRevision,knownFollowRevision,mode,fromProfile,viewMode]);
  const canRefresh=!fromProfile&&homeItems!==null&&active===0&&!viewMode&&playable&&!liveMenu&&!refreshing;
  function refresh(){if(!canRefresh)return;invalidate();setRefreshing(true);setRetry(n=>n+1)}
  async function more(){
    if(fromProfile){profileFeed.onMore();return;}
    if(!accountCurrent()||page.current==null||loading.current||loadedScope!==scope)return;
    const epoch=generation.current,before=page.current;loading.current=true;
    const valid=()=>mounted.current&&accountCurrent()&&epoch===generation.current&&latestScope.current===scope;
    try{
      const data=feedPage(await request('/account-number',feedQuery(mode,before,personalize)));
      if(!valid())return;
      page.current=data.nextCursor===before?null:data.nextCursor;
      setItems(old=>mergeFeedPage(old,data.clips,removed.current));
    }catch{if(valid())setError(appText('تعذّر تحميل المقاطع الجديدة'));}
    finally{if(valid())loading.current=false;}
  }
  function hideFromFeed(id){
    if(fromProfile)profileFeed.onClose();
    else onDeleted(id,{hidden:true});
    onHiddenClip?.(id);
  }
  function onDeleted(id,{hidden=false,isPhotoPost=false}={}){
    if(fromProfile){profileFeed.onDeleted(id);return;}
    removed.current.add(id);
    if(!mounted.current)return;
    const next=items.filter(c=>c.id!==id);
    const index=Math.max(0,Math.min(active,next.length-1));
    setViewMode('');
    playback.select(next[index]?.id);
    setActiveIndex(index);
    setItems(old=>(old||[]).filter(c=>c.id!==id));
    setNotice(translate(hidden?'تم إخفاء الفيديو من الرئيسية':isPhotoPost?'تم حذف منشور الصور':'تم حذف الفيديو'));
    if(index!==active)requestAnimationFrame(()=>list.current?.scrollToOffset({offset:index*height,animated:false}));
  }
  function receiveViewCount(id,views){
    if(!accountCurrent()||!knownViews(views))return;
    if(fromProfile)profileFeed.onViewCount?.(id,views);
    else setItems(old=>old?.map(item=>item.id===id&&latestViews(item.views,views)!==item.views?{...item,views:latestViews(item.views,views)}:item)??old);
  }
  function openPublishedEditor(id,owner){if(accountCurrent()&&canEditPublishedVideo(items.find(c=>c.id===id),owner,uid)){playback.select(null);setViewMode('edit');setEditing({uid,id});}}
  function closePublishedEditor(){setEditing(null);setViewMode('');playback.select(latestItems.current[active]?.id);}
  async function editorPublished(id){
    if(!accountCurrent()||id!==editing?.id||editing.uid!==uid)return;
    try{const {clip}=await request('/account-number',{op:'shortLookup',clip:id});
      if(!accountCurrent()||clip?.id!==id||!safeMediaRevision(clip.mediaRevision))throw Error('Could not refresh updated video');
      if(fromProfile)profileFeed.onUpdated?.(clip);else setItems(old=>(old||[]).map(item=>item.id===id?{...item,...clip}:item));
      closePublishedEditor();setNotice(translate('تم تحديث الفيديو'));
    }catch{if(accountCurrent()){closePublishedEditor();if(fromProfile)profileFeed.onRefresh?.();else{invalidate();setRetry(n=>n+1);}setNotice(translate('تم تحديث الفيديو؛ أعد فتحه لعرض النسخة الجديدة'));}}
  }
  const paging=useAndroidVideoPaging({list,active,setActive,height,count:items.length,locked,onLeavePage:()=>playback.select(null),onPull:canRefresh?refresh:null});
  const automaticVisibility=useRef(true);
  automaticVisibility.current=!paging.manual;
  const visible=useRef(({viewableItems})=>{
    const i=viewableItems.find(v=>v.isViewable)?.index;
    if(automaticVisibility.current&&!locked.current&&i!=null)setActive(i);
  }).current;
  const visibility=useRef({itemVisiblePercentThreshold:55}).current;
  return <View style={s.screen}><View style={s.screen} {...paging.handlers} onLayout={e=>{if(!locked.current)setHeight(Math.round(e.nativeEvent.layout.height));}}>
    {height>0&&<FlatList ref={list} data={items} initialNumToRender={3} maxToRenderPerBatch={3} windowSize={5} scrollEnabled={!viewMode&&!paging.manual} extraData={[active,muted,liveMenu,playable,viewMode,canDeleteAsAppOwner]} keyExtractor={x=>x.id} pagingEnabled snapToInterval={height} decelerationRate="fast"
      showsVerticalScrollIndicator={false} style={Platform.OS==='web'?{scrollSnapType:'y mandatory'}:null}
      getItemLayout={(_,i)=>({length:height,offset:i*height,index:i})} onViewableItemsChanged={visible} viewabilityConfig={visibility}
      refreshing={refreshing} onRefresh={!paging.manual&&canRefresh?refresh:undefined}
      onScroll={e=>{if(!locked.current&&Platform.OS==='web')setActive(Math.max(0,Math.min(items.length-1,Math.round(e.nativeEvent.contentOffset.y/height))));}}
      scrollEventThrottle={32} onEndReached={more} onEndReachedThreshold={0.5}
      renderItem={({item,index})=><View style={[{height},Platform.OS==='web'&&{scrollSnapAlign:'start'}]}>
        {shortPreloadWindow(index,active,playable&&!editorOpen)&&
          <ShortClipBoundary key={viewer?.uid+':'+item.id+':'+safeMediaRevision(item.mediaRevision)} clip={item} translate={translate}>
            {(preferOriginal,attempt)=><SeriesAwareClip key={attempt} preferOriginal={preferOriginal}
              showDeleteButton={!fromProfile} canDeleteAsAppOwner={canDeleteAsAppOwner} onSettled={setSettledClip} preloadReady={warmIds.has(item.id)}
              onHide={hideFromFeed} isCurrent={index===active} playback={playback}
              {...{item:fromProfile?{...item,canDelete:profileFeed.canDelete}:item,liveRooms,onVisitLive,onAuthor,onCommentAuthor,
                followRevision,onFollowChange,followLabels,endpoint,request,gifts,onWallet,onShop,playable:playable&&!editorOpen,onReport,muted,
                setMuted,viewer,viewMode,setViewMode,topHeight,onDeleted,onEditPublished:openPublishedEditor,onViewCount:receiveViewCount,translate}}/>}
          </ShortClipBoundary>}
      </View>}/>}
    {!fromProfile&&!viewMode&&!homePending&&viewer?.uid&&<OfficialFollow key={viewer.uid} {...{viewer,request,translate,onFollowChange}} onError={setNotice}/>}
    {refreshing&&!viewMode&&<View pointerEvents="none" style={s.refreshStatus} accessibilityLiveRegion="polite">
      <ActivityIndicator color="#fff" size="small"/><Text style={{color:'#fff'}}>{translate('جارٍ تحميل الفيديوهات…')}</Text>
    </View>}
    {!fromProfile && homeItems?.length===0 && !error && <View pointerEvents="none" style={s.emptyFeed}><Text style={s.count}>{translate(mode==='following'?'لا توجد مقاطع من الحسابات التي تتابعها بعد':'لا توجد فيديوهات منشورة بعد')}</Text></View>}
    {!fromProfile&&!viewMode&&<View accessibilityRole="tablist" style={[s.feedTabs,{direction:'ltr',flexDirection:isRTL()?'row-reverse':'row'}]} testID="clipi-feed-tabs">
      {['forYou','following'].map(value=><Pressable key={value} testID={'feed-mode-'+value} accessibilityRole="tab" accessibilityState={{selected:mode===value}} onPress={()=>chooseFeed(value)} style={[s.feedTab,mode===value&&s.feedTabSelected]}><Text style={[s.feedTabLabel,mode===value&&s.feedTabLabelSelected]}>{translate(value==='forYou'?'لك':'أتابعهم')}</Text></Pressable>)}
    {mode==='forYou'&&<Pressable disabled={!uid||preferenceUid!==uid||savingPreference} accessibilityRole="button" accessibilityLabel={translate('إعدادات المقاطع')} onPress={()=>{if(accountCurrent())setFeedPrefs(uid)}} style={s.feedGear}><Text style={s.feedGearLabel}>⚙</Text></Pressable>}
    </View>}
    {fromProfile ? !viewMode && <Pressable accessibilityRole="button" accessibilityLabel={translate('رجوع')}
      onPress={profileFeed.onClose} style={s.back}><Text style={s.backIcon}>‹</Text></Pressable> : (
      <View pointerEvents="box-none" style={[s.header,viewMode&&{display:'none'}]}>
      <Pressable accessibilityRole="link" accessibilityLabel={roomLabels.otherAccount}
        onPress={()=>openPiAccount(url=>Linking.openURL(url)).catch(e=>setNotice(uiError(e)))}
        style={({pressed})=>[s.goLive,s.accountPill,pressed&&s.pressed]}>
        <Text style={s.liveLabel} numberOfLines={2}>{roomLabels.otherAccount}</Text>
      </Pressable>
      {notificationBell}{onSearch&&<SearchButton onPress={onSearch}/>}
      <Pressable accessibilityRole="button" accessibilityLabel={goLiveLabel} accessibilityState={{expanded:liveMenu}} onPress={()=>setLiveMenu(true)} style={({pressed})=>[s.goLive,pressed&&s.pressed]}>
        <Image accessible={false} source={liveBroadcastIcon} style={{width:20,height:20}}/>
        <Text style={s.liveLabel}>{goLiveLabel}</Text>
      </Pressable>
    </View>
    )}
    {feedPrefs===uid&&!!uid&&preferenceUid===uid&&!fromProfile&&<Panel onClose={()=>setFeedPrefs('')} closeLabel={translate('إغلاق')} busy={savingPreference}>
      <Text style={s.lightTitle}>{translate('إعدادات المقاطع')}</Text><Pressable accessibilityRole="switch" accessibilityLabel={translate('تخصيص المقاطع لك')} accessibilityState={{checked:personalize,disabled:savingPreference}} disabled={savingPreference} onPress={toggleFeedPreference} style={s.settingsRow}><Text style={s.settingsLabel}>{translate('تخصيص المقاطع لك')}  {personalize?'✓':'○'}</Text></Pressable>
    </Panel>}
    {liveMenu&&<Panel onClose={()=>setLiveMenu(false)} closeLabel={translate('إغلاق')}>
      <Button onPaper label={roomLabels?.voiceRooms??translate('غرف صوتية')} onPress={()=>chooseRooms('audio')}/>
      <Button onPaper label={roomLabels?.liveBroadcast??translate('بث مباشر')} onPress={()=>chooseRooms('video')}/>
    </Panel>}
    {!viewMode&&!!notice&&<View pointerEvents="none" style={s.notice}><Text accessibilityLiveRegion="polite" style={s.paperLabel}>{appText(notice)}</Text></View>}
    {!viewMode&&!!error&&<Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={s.retry}><Text style={s.count}>{appText(error)}{appText(" · إعادة المحاولة")}</Text></Pressable>}
  </View><View style={viewMode&&{opacity:0}} pointerEvents={viewMode?'none':'auto'}>{dock}</View>
    {editorOpen&&<Modal visible animationType="slide" onRequestClose={()=>{}}><AdvancedShortEditor key={uid+':'+editing.id} uid={uid} existingClip={editing.id} endpoint={endpoint} request={request} viewer={viewer} getToken={()=>{if(!accountCurrent())throw Error('Account changed');return auth().currentUser.getIdToken();}} onExit={closePublishedEditor} onPublished={editorPublished}/></Modal>}
  </View>;
}

export {default as ShortUpload} from './PostComposer';

const s=StyleSheet.create({
  seriesPromo:{flex:1,backgroundColor:'#141520',overflow:'hidden',justifyContent:'flex-end',alignItems:'stretch',paddingHorizontal:24,paddingBottom:22},seriesCover:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},seriesShade:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(10,12,19,.23)'},seriesPromoPanel:{alignItems:'center',backgroundColor:'rgba(9,12,20,.94)',borderRadius:18,paddingHorizontal:18,paddingVertical:18,gap:9,borderWidth:1,borderColor:'rgba(225,180,111,.42)'},seriesBrand:{color:'#e5bb76',fontSize:16,fontWeight:'800',letterSpacing:1.2},
  seriesCard:{flex:1,backgroundColor:'#171520',justifyContent:'center',alignItems:'center',padding:28,gap:12},seriesTitle:{color:'white',fontWeight:'800',fontSize:21,textAlign:'center'},seriesHint:{color:'#d8c7ec',fontSize:15,textAlign:'center'},seriesButton:{width:'100%',backgroundColor:'#ad672e',borderRadius:14,minHeight:48,paddingHorizontal:22,paddingVertical:14,justifyContent:'center'},seriesButtonText:{color:'white',fontWeight:'700',fontSize:16,textAlign:'center'},
  clipFallback:{justifyContent:'center',alignItems:'center',gap:12},
  playbackFallback:{...StyleSheet.absoluteFillObject,justifyContent:'center',alignItems:'center'},
  photoBadge:{alignSelf:"flex-start",backgroundColor:"rgba(0,0,0,.72)",color:"#fff",paddingHorizontal:8,paddingVertical:4,borderRadius:5,fontWeight:"700"},
  refreshStatus:{position:'absolute',top:116,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:8,paddingVertical:7,paddingHorizontal:14,borderRadius:16,backgroundColor:'#172023',zIndex:4},
  back:{position:'absolute',top:12,left:8,width:48,height:48,alignItems:'center',justifyContent:'center'},
  backIcon:{color:'white',fontSize:38,lineHeight:42,textShadowColor:'#151515',textShadowRadius:4},
  compactVideo:{position:'absolute',top:0,left:0,right:0,backgroundColor:'#000'},
  screen:{flex:1,backgroundColor:'#111416'},fill:{flex:1,overflow:'hidden',backgroundColor:'#000'},preview:{height:160,overflow:'hidden',backgroundColor:'#f3f6f5',borderRadius:12},
  feedTabs:{position:'absolute',top:62,alignSelf:'center',flexDirection:'row',alignItems:'center',backgroundColor:'rgba(12,16,18,.56)',borderRadius:20,paddingHorizontal:4,zIndex:3},feedTab:{minHeight:40,minWidth:76,paddingHorizontal:10,alignItems:'center',justifyContent:'center',borderBottomWidth:2,borderColor:'transparent'},feedTabSelected:{borderColor:'#fff'},feedTabLabel:{color:'#ddd',fontSize:14,fontWeight:'600'},feedTabLabelSelected:{color:'#fff',fontWeight:'800'},feedGear:{width:40,minHeight:40,alignItems:'center',justifyContent:'center'},feedGearLabel:{fontSize:18,color:'#fff'},
  header:{position:'absolute',top:12,left:8,right:8,direction:'ltr',flexDirection:'row',justifyContent:'flex-end',alignItems:'center',gap:6},
  accountPill:{maxWidth:'65%',minWidth:0,flexShrink:1},
  goLive:{flexDirection:'row',gap:5,backgroundColor:'transparent',borderWidth:1,borderColor:'#fff',borderRadius:28,minWidth:94,minHeight:44,paddingHorizontal:12,alignItems:'center',justifyContent:'center'},
  pressed:{opacity:.72},
  notice:{position:'absolute',bottom:12,alignSelf:'center',backgroundColor:'#fff',borderRadius:14,paddingHorizontal:14,paddingVertical:8},
  liveLabel:{textAlign:'center',color:'white',fontSize:15,fontWeight:'800',textShadowColor:'#171717',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  commentIcon:{width:24,height:24},soundIcon:{width:24,height:24},
  audio:{position:'absolute',right:9,top:12},
  authorBadge:{alignItems:'center',paddingBottom:4},follow:{backgroundColor:'#ff4b22',paddingHorizontal:7,borderRadius:10,marginTop:-6},followText:{color:'white',fontSize:11,fontWeight:'700'},
  actionLayout:{...StyleSheet.absoluteFillObject,direction:'ltr'},
  rail:{position:'absolute',start:6,bottom:12,alignItems:'center'},button:{alignItems:'center',justifyContent:'center',minWidth:48,minHeight:46,paddingHorizontal:5},
  label:{fontSize:16,color:'white',fontWeight:'700',textShadowColor:'#202020',textShadowRadius:4},icon:{fontSize:31,color:'white',textShadowColor:'#222',textShadowRadius:4},
  views:{fontSize:12,fontWeight:'600',color:'white',backgroundColor:'rgba(0,0,0,.55)',paddingHorizontal:6,paddingVertical:2,borderRadius:5,marginTop:3},count:{fontSize:13,color:'white',textShadowColor:'#111',textShadowRadius:4},heart:{width:29,height:29},caption:{position:'absolute',start:76,end:15,bottom:22,alignItems:'flex-end'},
  deleteChip:{minHeight:44,marginTop:6,paddingHorizontal:12,justifyContent:'center',backgroundColor:'#982e33',borderRadius:18,borderWidth:1,borderColor:'#ffd6d5'},
  deleteLabel:{color:'white',fontSize:14,fontWeight:'700'},
  settingsOverlay:{flex:1,justifyContent:'flex-end'},
  settingsSheet:{flexGrow:0,maxHeight:'48%',backgroundColor:'#fff',borderTopLeftRadius:18,borderTopRightRadius:18},
  settingsContent:{paddingHorizontal:16,paddingVertical:8},
  settingsRow:{minHeight:44,justifyContent:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#dce4e0'},
  settingsLabel:{color:'#172925',fontSize:16,fontWeight:'600'},destructiveLabel:{color:'#a12932'},
  emptyFeed:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},
  retry:{position:'absolute',left:12,bottom:4},panel:{flexGrow:0,backgroundColor:'#fff',maxHeight:'66%',borderTopLeftRadius:24,borderTopRightRadius:24,elevation:6},panelContent:{padding:16,gap:6},lightTitle:{fontSize:20,fontWeight:'700',color:'#172925',textAlign:'center'},paperLabel:{fontSize:16,fontWeight:'600',color:'#172925',textAlign:'center'},
  scrim:{flex:1,justifyContent:'flex-end',backgroundColor:'transparent'},
  input:{borderColor:'#c8d7d1',borderWidth:1,borderRadius:8,padding:10,color:'#172925'}
});

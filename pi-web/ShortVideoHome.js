import AdvancedShortEditor from './AdvancedShortEditor';
import {ui as localizeRaw} from './interface-language.mjs';
import {queuePiVideo} from './PiShortUpload';
import PiBatchUpload from './PiBatchUpload';
import {MarketShortcut} from './Marketplace';
import {cameraFilterPresets} from './camera-filter-presets.mjs';
import {MusicLibrary} from './MusicLibrary';
import {checkShortVideo,shortVideoDuration} from './short-upload-limits.mjs';
import ShortTrimEditor from './ShortTrimEditor';
import PhotoSlideshow,{PhotoPicker} from './PhotoSlideshow';
import OfficialFollow from './OfficialFollow';
import MyApps from './MyApps';
import ViewerZeroHome,{mergeSeriesFeed,isSeriesClip,SeriesClipCard} from './ViewerZeroHome';
import {preferPlayableLead,needsPlayableLead} from './series-promotion.mjs';
import CaptureStudio from './CaptureStudio';
import {LookPreview,LookStrip,useVideoLookSupport} from './CameraLooks';
import {changedLook,faceLook,getFaceDetector,naturalLook,supportedLookCanvas} from './camera-look.mjs';
import {readShortDraft,saveShortDraft,clearShortDraft} from './ShortDraft';
import {uiError,ui as appText,interfaceLocale,isRTL} from './interface-language.mjs';
import {useClipReaction} from './useClipReaction';
import {shortProfile} from './photo';
import {PolicyModal} from './PolicySheet';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {FlatList,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import ShortCommentsSheet,{ShortAvatar} from './ShortCommentsSheet';
import VideoTapSurface from './VideoTapSurface';
import ShortSeekBar from './ShortSeekBar';
import DeleteVideoDialog from './DeleteVideoDialog';
import {canWarmShortNeighbor,shortFeedMediaMode,shortFeedMediaOptions,shortPlaybackKind,nextPlayableNeighbor} from './short-playback-policy.mjs';
import {Player,shortsLookahead,shareShort,shortVideoUrl,shortStreamUrl,copyShortLink,saveShort,nonce,ShortFilePicker,releaseDraft} from './ShortMedia';
import {RoomGiftSheet} from './RoomControls';

import {useShortView} from './useShortView';
import {FeedAction,FeedIcon,FeedSheet,ShortViewCount} from './FeedControls';
const copy={title:'صندوق الهدايا',close:'إغلاق',balance:'الماس المشترى',wallet:'المحفظة',shop:'شراء الماس',send:'إرسال'};
const gamesButtonLabel=()=> '🎮 '+appText('العب');

function Button({label,onPress,children,disabled=false,selected}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} style={s.button}>
    {children||<Text style={s.label}>{label}</Text>}
  </Pressable>;
}
function SoundControl({playerRef,muted,setMuted,iconOnly=false}){
  function toggleSound(){
    const next=!muted;
    setMuted(next);
    const player=playerRef.current;
    if(!player)return;
    player.muted=next;
  }
  const label=appText(muted?'تشغيل الصوت':'كتم الصوت');
  return <button type="button" className="clipi-audio" aria-label={label} onClick={toggleSound}>
    <FeedIcon name={muted?'muted':'sound'} size={18}/>{!iconOnly&&label}
  </button>;
}
const sessionReactionPreferences=new Map();
function Clip({item,isCurrent,preload,prepare,retain,onFirstFrame,initialVideo,liveRooms,onVisitLive,onAuthor,followRevision,onFollowChange,followLabels,endpoint,request,gifts,onWallet,onShop,playable,onReport,translate,muted,setMuted,viewer,getCurrentViewer,viewMode,setViewMode,topHeight,onDeleted,onEditVideo,initialComments,onInitialCommentsOpened}){
  const [stats,setStats]=useState(null),[dialog,setDialog]=useState(''),[message,setMessage]=useState(''),[commentTab,setCommentTab]=useState('comments');
  const playerRef=useRef(null);
  const [paused,setPaused]=useState(false);
  const [playing,setPlaying]=useState(false),[failedSources,setFailedSources]=useState({});
  const [buffering,setBuffering]=useState(false),[loadingVideo,setLoadingVideo]=useState(false);
  const [playbackBlocked,setPlaybackBlocked]=useState(false);
  const isPhotoPost=Boolean(item.photoCount);
  const [photoIndex,setPhotoIndex]=useState(0);
  const shouldPlay=!isPhotoPost&&isCurrent&&playable&&!paused&&(!dialog||dialog==='comments'||dialog==='more');
  const delayedVideo=shouldPlay&&!playbackBlocked&&(!playing||buffering);
  useEffect(()=>{
    if(!delayedVideo){setLoadingVideo(false);return;}
    const timer=setTimeout(()=>setLoadingVideo(true),350);
    return ()=>clearTimeout(timer);
  },[delayedVideo]);
  useEffect(()=>{if(!isCurrent){setBuffering(false);setPlaybackBlocked(false);}},[isCurrent]);
  const showPlay=paused||!playing;
  useEffect(()=>{if(!isCurrent){setPaused(false);setDialog('');setVisibleVideoHeight(null);}},[isCurrent]);
  function togglePlayback(){
    if(isPhotoPost||!playable)return;
    const player=playerRef.current;
    if(!player)return;
    if(player.paused||paused){
      setPaused(false);
      setPlaybackBlocked(false);
      player.play().catch(()=>{if(playerRef.current===player&&player.paused){setPaused(true);setPlaybackBlocked(true);}});
    }else{
      player.pause();
      setPaused(true);
    }
  }
  const [visibleVideoHeight,setVisibleVideoHeight]=useState(null);
  const [commentCount,setCommentCount]=useState(null);
  const [confirmedClip,setConfirmedClip]=useState(null);
  const [balance,setBalance]=useState(null);
  const alive=useRef(true),lock=useRef(false),pending=useRef(null);
  const deleting=useRef(false);
  const [busyDelete,setBusyDelete]=useState(false);
  const ownerUid=stats?.owner || item.owner;
  const [caption,setCaption]=useState('');
  useEffect(()=>{
    if(isPhotoPost||!playable||!stats?.cues?.length){setCaption('');return}
    function update(){
      const time=playerRef.current?.currentTime||0;
      const cues=stats.cues;
      let text='';
      for(let i=cues.length-1;i>=0;i--)if(time>=cues[i].at){text=time<cues[i].at+5?cues[i].text:'';break}
      setCaption(text);
    }
    update();const timer=setInterval(update,150);return()=>clearInterval(timer);
  },[isPhotoPost,playable,stats?.cues]);
  const liveRoom=ownerUid&&liveRooms?.find(room=>room.ownerUid===ownerUid);
  const ownPost=!!viewer?.uid&&ownerUid===viewer.uid;
  const allowDownload=(stats?.allowDownload??item.allowDownload)!==false;
  async function toggleDownloadPolicy(){
    if(!ownPost||isPhotoPost||lock.current)return;
    lock.current=true;
    try{
      const saved=await api('shortDownloadPolicy',{allowDownload:!allowDownload});
      if(alive.current&&isViewerCurrent()){
        if(typeof saved.allowDownload!=='boolean')throw Error(appText('تعذّر حفظ إذن التنزيل'));
        setStats(old=>({...old,allowDownload:saved.allowDownload}));
        setDialog('');setViewMode('');
        setMessage(appText(saved.allowDownload?'تم السماح بتنزيل الفيديو':'تم منع تنزيل الفيديو'));
      }
    }catch(error){if(alive.current)setMessage(uiError(error,'تعذّر حفظ إذن التنزيل'));}
    finally{lock.current=false;}
  }
  const canViewReactions=!!viewer?.uid&&stats?.canViewReactions!==false;
  const canDelete=viewer?.canModeratePosts===true||(stats?.canDelete ?? item.canDelete ?? ownPost);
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
      onDeleted(item.id);
    }catch(error){
      if(alive.current)setMessage(uiError(error,'تعذّر حذف الفيديو. حاول مجددًا'));
    }finally{
      deleting.current=false;
      if(alive.current)setBusyDelete(false);
    }
  }
  const source=shortVideoUrl(endpoint,item.id)+(item.mediaRevision?'?v='+encodeURIComponent(item.mediaRevision):'');
  const playbackKind=shortPlaybackKind(item,failedSources,!!initialVideo);
  const usingStream=playbackKind==='stream';
  const playbackSource=usingStream?shortStreamUrl(endpoint,item.id):source;
  function playbackError(){
    setPlaying(false);
    if(!playbackKind){setPlaybackBlocked(true);return;}
    const next={...failedSources,[playbackKind]:true};
    if(shortPlaybackKind(item,next,!!initialVideo))setFailedSources(next);
    else setPlaybackBlocked(true);
  }

  const uid=viewer?.uid;
  // A keyed Clip owns its scope from mount to unmount. The SDK getter also
  // rejects the gap between an auth transition and React's next commit.
  const viewerScope=useRef(null);
  if(!viewerScope.current)viewerScope.current=new AbortController();
  useLayoutEffect(()=>{
    const scope=new AbortController();viewerScope.current=scope;
    return ()=>scope.abort();
  },[uid]);
  const isViewerCurrent=()=>!!uid&&!viewerScope.current.signal.aborted&&(!getCurrentViewer||getCurrentViewer()===uid);
  function requireViewer(){if(!isViewerCurrent())throw new DOMException('Account changed','AbortError');}
  async function api(op,body={}){
    requireViewer();
    const signal=viewerScope.current.signal;
    const value=await request('/account-number',{op,clip:item.id,includePhotos:true,...body},signal);
    if(signal.aborted)throw new DOMException('Account changed','AbortError');
    requireViewer();return value;
  }
  const reactionPreference=useRef(sessionReactionPreferences.get(uid)??null);
  useEffect(()=>{
    if(isViewerCurrent()&&typeof stats?.reactionPreference==='boolean'&&!sessionReactionPreferences.has(uid)){
      reactionPreference.current=stats.reactionPreference;sessionReactionPreferences.set(uid,stats.reactionPreference);
    }
  },[uid,stats?.reactionPreference]);
  const {liked,likes,like,select:selectReaction,initialize,reaction,counts:reactionCounts}=useClipReaction(
    async(wanted)=>{
      requireViewer();
      if(wanted&&sessionReactionPreferences.has(uid))reactionPreference.current=sessionReactionPreferences.get(uid);
      if(wanted&&reactionPreference.current===null)reactionPreference.current=window.confirm(translate('هل تريد إظهار اسمك وصورتك العامة للمشاهدين مع تفاعلاتك الجديدة؟ يمكنك تغيير هذا الاختيار لاحقًا.'));
      requireViewer();
      const preference=reactionPreference.current;
      if(wanted)sessionReactionPreferences.set(uid,preference);
      const profile=wanted?await shortProfile(viewer):null;
      requireViewer();
      return api('shortReaction',{reaction:wanted,publicReaction:!!wanted&&preference===true,...(wanted?{publicPreference:preference,profile}:{})});
    },
    ()=>{if(isViewerCurrent())setMessage(translate('تعذّر حفظ الإعجاب. حاول مرة ثانية'))}
  );
  const firstPage=useRef(null);
  function firstComments(){
    if(firstPage.current && Date.now()-firstPage.current.time<15000)return firstPage.current.result;
    const entry={time:Date.now(),result:api('shortComments',{parent:null,before:null})};
    firstPage.current=entry;
    entry.result.catch(()=>{if(firstPage.current===entry)firstPage.current=null;});
    return entry.result;
  }
  useEffect(()=>{
    let current=true;
    alive.current=true;
    if(!isCurrent)return ()=>{alive.current=false;};
    let loading=false;
    const refresh=()=>{
      if(document.hidden||lock.current||loading)return;
      loading=true;
      api('shortState').then(v=>{
        if(!current||!isViewerCurrent()||lock.current)return;
        initialize(v);setStats(v);
        if(v.commentCount!=null)setCommentCount(previous=>previous??v.commentCount);
      }).catch(()=>{}).finally(()=>{loading=false;});
    };
    refresh();
    document.addEventListener('visibilitychange',refresh);
    return ()=>{current=false;alive.current=false;document.removeEventListener('visibilitychange',refresh);};
  },[item.id,followRevision,isCurrent]);
  const views=useShortView({clip:item.id,viewer:uid,player:playerRef,active:shouldPlay,views:stats?.views??item.views,record:visit=>api('shortWatch',{visit,finished:false})});
  const photoUrl=source+'?photo='+photoIndex;
  const videoLink=(isPhotoPost||!allowDownload)?endpoint+'/#short='+encodeURIComponent(item.id):source;
  function copyLink(){
    setDialog('');
    run(async()=>{
      await copyShortLink(videoLink);
      if(alive.current)setMessage(translate('تم نسخ رابط الفيديو'));
    });
  }
  async function run(fn){
    try{await fn();}catch(e){if(alive.current&&e.name!=='AbortError')setMessage(uiError(e,'تعذّرت العملية'));}
  }
  function openComments(tab='comments'){setCommentTab(typeof tab==='string'?tab:'comments');setMessage('');setDialog('comments');setViewMode('half');}
  useEffect(()=>{if(isCurrent&&initialComments?.id===item.id){openComments(initialComments.tab);onInitialCommentsOpened?.();}},[isCurrent,initialComments,item.id]);
  function closeComments(){setVisibleVideoHeight(null);setDialog('');setViewMode('');}
  async function follow(){
    if(lock.current||!stats?.social)return;
    lock.current=true;
    try{const v=await api('shortFollow',{following:!stats.following,profile:viewer});if(alive.current&&isViewerCurrent()){setStats(prev=>({...prev,following:v.following,followsYou:v.followsYou,friends:v.friends}));onFollowChange?.();}lock.current=false;}
    catch(e){if(alive.current)setMessage(uiError(e,'تعذّرت المتابعة'));}finally{lock.current=false;}
  }
  const showing=dialog==='comments';
  const authorName=stats?.authorName||appText('صاحب المقطع');
  async function submit(kind,value,callback,quantity=1,quotedUnitPrice){
    if(lock.current || (kind==='shortGift' && confirmedClip!==item.id))return;
    lock.current=true;setMessage('');
    if(pending.current?.kind!==kind||pending.current.value!==value||pending.current.quantity!==quantity||pending.current.quotedUnitPrice!==quotedUnitPrice)pending.current={kind,value,quantity,quotedUnitPrice,nonce:nonce()};
    try{
      const key=pending.current.nonce;
      const result=await api(kind,{nonce:key,...(kind==='shortGift'?{gift:value,quantity,quotedUnitPrice}:{body:value})});
      pending.current=null;
      if(alive.current)callback(result);
    }catch(e){if(alive.current)setMessage(uiError(e,'تعذّر الإرسال'));}
    finally{lock.current=false;}
  }
  function openGifts(){
    setViewMode('gift');setDialog('gift');
    setMessage('');
  }
  useEffect(()=>{
    if(dialog!=='gift')return;
    let current=true;
    setConfirmedClip(null);
    api('shortState').then(()=>{
      if(current)setConfirmedClip(item.id);
    }).catch(()=>{if(current)setMessage(appText('تعذّر التحقق من المقطع'));});
    request('/account-number',{op:'wallet'}).then(v=>{
      if(current)setBalance(v.diamonds);
    }).catch(()=>{if(current)setBalance(null);});
    return ()=>{current=false;};
  },[dialog,item.id]);
  return <View style={s.fill}>
    <View style={showing?[s.compactVideo,{height:visibleVideoHeight??topHeight}]:StyleSheet.absoluteFill}>{isPhotoPost?<div className="clipi-feed-album">
      <img src={prepare||isCurrent?photoUrl:undefined} loading={isCurrent?'eager':'lazy'} alt={translate('منشور صور')+' '+(photoIndex+1)} draggable={false}/>
      {stats?.photos?.[photoIndex]&&<span className="clipi-feed-photo-note" dir="auto">{stats.photos[photoIndex]}</span>}
      {item.photoCount>1&&<div className="clipi-feed-photo-pages" dir="ltr">
        <button type="button" aria-label={translate('الصورة السابقة')} disabled={photoIndex===0} onClick={()=>setPhotoIndex(i=>Math.max(0,i-1))}>‹</button>
        <span aria-live="polite">{photoIndex+1} / {item.photoCount}</span>
        <button type="button" aria-label={translate('الصورة التالية')} disabled={photoIndex===item.photoCount-1} onClick={()=>setPhotoIndex(i=>Math.min(item.photoCount-1,i+1))}>›</button>
      </div>}
      </div>:<Player source={playbackSource} adaptive={usingStream} initialVideo={initialVideo} preload={preload} prepare={prepare} retain={retain} poster={prepare||isCurrent?(item.poster&&item.mediaRevision?item.poster+'&v='+encodeURIComponent(item.mediaRevision):item.poster):undefined}
      onPlayingChange={value=>{setPlaying(value);if(value)setPlaybackBlocked(false);}} onBufferingChange={setBuffering}
      onFirstFrame={()=>{if(isCurrent)onFirstFrame?.(item.id);}} onPlaybackError={playbackError}
      fit={showing?'contain':'cover'} onPlayBlocked={()=>{setPlaying(false);setPlaybackBlocked(true);}} active={shouldPlay} muted={muted} playerRef={playerRef} onMuteRequired={setMuted}/>}
      {dialog==='delete' && <DeleteVideoDialog isPhotoPost={isPhotoPost} translate={translate} busy={busyDelete} error={message}
        onCancel={cancelDelete} onConfirm={confirmDelete}/>}
      {!!stats?.overlay&&<div dir="auto" style={{position:'absolute',top:'36%',left:'10%',right:'10%',textAlign:'center',whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:22,fontWeight:700,color:'#fff',textShadow:'0 2px 6px #000',pointerEvents:'none'}}>{stats.overlay}</div>}
    </View>
    {isCurrent&&!showing&&<>
    {!isPhotoPost&&<VideoTapSurface clipId={item.id} resumeOnTouch={!paused&&!playing} paused={showPlay} playing={playing} onPlaybackPress={togglePlayback}
      playbackLabel={translate(showPlay?'استئناف الفيديو':'إيقاف الفيديو مؤقتًا')}
      onDoubleTap={confirm=>like(true,confirm)}/>}
    {loadingVideo&&delayedVideo&&<span className="clipi-short-loading" role="status">{translate('جارٍ تحميل الفيديو…')}</span>}
    <div aria-hidden="true" className="clipi-clip-shade"/>
    <div className="clipi-action-stack">
      <div className="clipi-author-badge"><button type="button" disabled={!ownerUid} aria-label={translate('عرض الملف الشخصي')+' · '+authorName}
        style={{border:0,padding:0,background:'transparent',borderRadius:'50%',color:'inherit',display:'inline-flex'}}
        onClick={()=>onAuthor(ownerUid,authorName,item.id,ownPost,stats?.authorAvatar)}><ShortAvatar name={authorName} avatar={stats?.authorAvatar} size={40}/></button>
        {liveRoom&&onVisitLive&&<button type="button" aria-label={appText('دخول البث المباشر')+' · '+authorName}
          style={{color:'#fff',background:'#992449',border:'1px solid white',borderRadius:15,minHeight:44,marginBottom:6,padding:'2px 7px',fontSize:12,cursor:'pointer'}}
          onClick={()=>onVisitLive(liveRoom)}>{appText('مباشر الآن')}</button>}
        {stats?.social&&stats.owner!==viewer?.uid&&<button type="button" className="clipi-follow" aria-pressed={!!stats.following} onClick={follow}>{stats.friends?(followLabels?.friends??appText('أصدقاء')):stats.following?(followLabels?.followed??appText('متابَع')):stats.followsYou?appText('ردّ المتابعة'):(followLabels?.follow??appText('متابعة'))}</button>}</div>
      <FeedAction icon="like" label={liked?appText('إلغاء الإعجاب'):appText('إعجاب')} selected={liked} count={likes} onClick={()=>like()}/>
      <FeedAction icon="comment" label={appText("التعليقات")} count={commentCount} onClick={openComments}/>

      <FeedAction icon="share" label={appText(isPhotoPost?"مشاركة الصور":"مشاركة الفيديو")} onClick={()=>run(()=>shareShort(videoLink))}/>
      {(isPhotoPost||allowDownload)&&<FeedAction icon="download" label={appText(isPhotoPost?"تنزيل الصورة":"تنزيل الفيديو")} onClick={()=>run(()=>saveShort(item.id,isPhotoPost?photoUrl:source,isPhotoPost))}/>}
      <FeedAction icon="more" label={translate('المزيد')} onClick={()=>{setViewMode('more');setDialog('more')}}/>
    </div>
    <div className="clipi-caption">{!!caption&&<span data-clipi-selectable="true" dir="auto" style={{alignSelf:"flex-start",background:"#111b",color:"white",padding:"2px 6px",whiteSpace:"pre-wrap"}}>{caption}</span>}
      <h2 data-clipi-selectable={stats?.authorName?'true':undefined} dir="auto">{authorName}</h2>{!!item.title&&<p data-clipi-selectable="true" dir="auto">{item.title}</p>}
      <div className="clipi-caption-meta">
        {!isPhotoPost&&<ShortViewCount count={views} label={translate('المشاهدات')}/>}

        {isPhotoPost?<span className="clipi-feed-photo-label">{translate('منشور صور')}</span>:<SoundControl {...{playerRef,muted,setMuted}}/>}
        
      </div>
      {!!message&&!dialog&&<p role="status">{appText(message)}</p>}
    </div>
    {!isPhotoPost&&<ShortSeekBar key={playbackSource} playerRef={playerRef} label={translate('التنقل داخل الفيديو')}/>}
    {dialog==='more'&&<FeedSheet title={translate('المزيد')} note={message||undefined} closeLabel={translate('إغلاق')} onClose={()=>{setDialog('');setViewMode('')}}
      choices={[
        {icon:'share',label:translate(isPhotoPost?'نسخ رابط الصور':'نسخ رابط الفيديو'),onClick:copyLink},
        {icon:'gift',label:appText(isPhotoPost?'إهداء المنشور':'إهداء الفيديو'),onClick:openGifts},
        ...(ownPost&&!isPhotoPost&&onEditVideo?[{icon:'edit',label:appText('تعديل الفيديو'),onClick:()=>onEditVideo(item.id)}]:[]),
        ...(ownPost&&!isPhotoPost?[{icon:'download',label:appText(allowDownload?'منع تنزيل الفيديو':'السماح بتنزيل الفيديو'),onClick:toggleDownloadPolicy}]:[]),
        ...(canDelete?[{icon:'trash',label:translate(isPhotoPost?'حذف منشور الصور':'حذف الفيديو'),onClick:openDelete}]:[]),
        ...(onReport?[{icon:'flag',label:appText(isPhotoPost?'الإبلاغ عن منشور الصور':'إبلاغ عن الفيديو'),onClick:()=>{setDialog('');setViewMode('');onReport(item.id);}}]:[])
      ]}/>}
    </>}
    {showing&&<ShortCommentsSheet onReportComment={onReport?row=>{closeComments();onReport(item.id,row)}:undefined} firstComments={firstComments} initialTab={commentTab} invalidateComments={()=>{firstPage.current=null;}} clip={item.id} owner={ownerUid} viewer={viewer} request={request} count={commentCount}
      reactions={{owner:canViewReactions,api,viewer,isViewerCurrent,onPreference:value=>{if(!isViewerCurrent())return;reactionPreference.current=value;sessionReactionPreferences.set(uid,value);setStats(old=>({...old,reactionPreference:value}))},selected:reaction,counts:reactionCounts,onSelect:value=>{setMessage('');return selectReaction(value)},onAuthor,translate,error:message}}
      onVisibleHeight={setVisibleVideoHeight} onCount={setCommentCount} topHeight={topHeight} expanded={viewMode==='expanded'} onExpand={()=>setViewMode(viewMode==='expanded'?'half':'expanded')} onClose={closeComments}/>}
    {dialog==='gift'&&<RoomGiftSheet visible recipientReady={confirmedClip===item.id} gifts={gifts} allLabel="الكل" translate={appText} copy={copy}
      recipient={item.title||appText('الفيديو')} balance={balance} onWallet={onWallet} onShop={onShop} onClose={()=>{setConfirmedClip(null);setDialog('');setViewMode('');}}
      onSend={(gift,_moral,quantity)=>submit('shortGift',gift[1],()=>{setDialog('');setViewMode('');setMessage(appText('تم إرسال الهدية'));},quantity,gift[2])}>
      <Text style={s.label}>{message||appText('دعم للمقطع بالماس المشترى. الهدية ما إلها عائد نقدي لصاحب الفيديو.')}</Text>
    </RoomGiftSheet>}
  </View>;
}

// Browser preferences are namespaced to the signed-in account. No browsing
// history or inferred interests are written locally or collected by this UI.
const feedPreferenceKey=uid=>'clipi.feed.personalize.v1.'+encodeURIComponent(uid);
function readFeedPreference(uid){if(!uid)return true;try{return localStorage.getItem(feedPreferenceKey(uid))!=='off'}catch{return true}}
function storeFeedPreference(uid,value){if(!uid)return;try{if(value)localStorage.removeItem(feedPreferenceKey(uid));else localStorage.setItem(feedPreferenceKey(uid),'off')}catch{}}
function catalogCursor(result){
  if(result.nextCursor!==undefined)return Number.isSafeInteger(result.nextCursor)&&result.nextCursor>0?result.nextCursor:null;
  // Compatible with the previous server during a rolling deployment.
  const cursors=result.clips.map(clip=>clip.cursor);
  return cursors.length===30&&cursors.every(n=>Number.isSafeInteger(n)&&n>0)?Math.min(...cursors):null;
}
function DiscoveryTabs({mode,personalize,onMode,onPersonalize,translate}){
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(mode!=='forYou')setOpen(false)},[mode]);
  return <div className="clipi-discovery" dir={isRTL()?'rtl':'ltr'}>
    <div className="clipi-discovery-tabs" role="tablist" aria-label={translate('اكتشاف الفيديوهات')}>
      <button type="button" role="tab" aria-selected={mode==='forYou'} onClick={()=>onMode('forYou')}>{translate('لك')}</button>
      <button type="button" role="tab" aria-selected={mode==='following'} onClick={()=>onMode('following')}>{translate('أتابعهم')}</button>
    </div>
    {mode==='forYou'&&<button type="button" className="clipi-discovery-settings" aria-label={translate('تفضيلات الفيديوهات')} aria-expanded={open} onClick={()=>setOpen(!open)}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.6" fill="#151923"/><circle cx="15" cy="17" r="2.6" fill="#151923"/></svg></button>}
    {open&&mode==='forYou'&&<div className="clipi-discovery-menu">
      <b>{translate('تفضيلات الفيديوهات')}</b>
      <button type="button" aria-pressed={personalize} aria-label={translate('تخصيص فيديوهات لك')} onClick={()=>{onPersonalize(!personalize);setOpen(false)}}><span>{translate('تخصيص فيديوهات لك')}</span><span aria-hidden="true" className={'clipi-discovery-toggle'+(personalize?' on':'')}/></button>
      <p>{translate(personalize?'ترتيب حسب المتابعة والإعجابات مع اكتشاف منشئين جدد.':'عرض أحدث الفيديوهات أولاً دون تخصيص.')}</p>
      <button type="button" className="clipi-discovery-dismiss" onClick={()=>setOpen(false)}>{translate('إغلاق')}</button>
    </div>}
  </div>
}
export function ShortVideoHome({roomLabels,liveRooms=[],onVisitLive,onAuthor,followRevision,onFollowChange,followLabels,playable=true,dock,onOpenLive,onOpenMarket,onOpenGames,translate=appText,endpoint,request,gifts,onWallet,onShop,initialId,onReport,viewer,getCurrentViewer,profileFeed,onEditVideo,initialComments,onInitialCommentsOpened,onOpenSeries}){
  const goLiveLabel=['ar','en'].includes(interfaceLocale())?'Go Live':roomLabels?.startBroadcast||translate('ابدأ البث');
  const fromProfile=!!profileFeed;
  const ahead=shortsLookahead();
  const windowHeight=useWindowDimensions().height;
  const [firstIndex] = useState(() => Math.max(0, profileFeed?.clips.findIndex(clip => clip.id === initialId) ?? 0));
  const uid=viewer?.uid;
  const [feedControl,setFeedControl]=useState(()=>({uid,mode:'forYou',personalize:readFeedPreference(uid)}));
  const feed=feedControl.uid===uid?feedControl:{uid,mode:'forYou',personalize:readFeedPreference(uid)};
  const catalogIdentity=JSON.stringify([uid,feed.mode,feed.mode==='forYou'&&feed.personalize,feed.mode==='following'?followRevision:initialId]);
  const identityRef=useRef(catalogIdentity);identityRef.current=catalogIdentity;
  const [loadedIdentity,setLoadedIdentity]=useState(null);
  const [catalogReady,setCatalogReady]=useState(false);
  const [homeItems,setItems]=useState([]),[active,setActive]=useState(firstIndex),[height,setHeight]=useState(windowHeight),[error,setError]=useState('');
  const [retry,setRetry]=useState(0),[notice,setNotice]=useState('');
  const items=profileFeed?.clips ?? (loadedIdentity===catalogIdentity?homeItems:[]);
  const [pageVisible,setPageVisible]=useState(()=>!document.hidden),[decodedId,setDecodedId]=useState(null),[warmFor,setWarmFor]=useState(null);
  useEffect(()=>{const visible=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',visible);return()=>document.removeEventListener('visibilitychange',visible);},[]);

  const removed=useRef(new Set()),list=useRef(null),webList=useRef(null);
  const web=Platform.OS==='web';
  const activeRef=useRef(active);activeRef.current=active;
  const itemsRef=useRef(items);itemsRef.current=items;
  const measuredHeight=useRef(height);measuredHeight.current=height;
  function activate(index){
    if(locked.current||index===activeRef.current)return;
    activeRef.current=index;setActive(index);
  }
  function scrollToIndex(index){
    if(web)webList.current?.scrollTo({top:index*measuredHeight.current,behavior:'auto'});
    else list.current?.scrollToOffset({offset:index*measuredHeight.current,animated:false});
  }
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),4000);
    return ()=>clearTimeout(timer);
  },[notice]);
  const [muted,setMuted]=useState(true);
  const [viewMode,setViewModeState]=useState('');
  const locked=useRef(''),openedHeight=useRef(0);
  function setViewMode(mode){
    if(mode&&!locked.current)openedHeight.current=windowHeight;
    locked.current=mode;setViewModeState(mode);
  }
  const topHeight=Math.round(openedHeight.current*(viewMode==='expanded'?.30:.5));
  const currentClip=items[active],currentId=currentClip?.id;
  const currentDecoded=decodedId===currentId||!!currentClip?.photoCount||currentClip?.kind==='viewer-zero-redirect'||currentClip?.kind==='viewer-zero';
  const warmIndex=nextPlayableNeighbor(items,active,ahead);
  function firstFrame(id){if(itemsRef.current[activeRef.current]?.id===id)setDecodedId(previous=>previous===id?previous:id);}
  useEffect(()=>{
    if(!currentId||!currentDecoded||!playable||!pageVisible||viewMode||warmIndex<0||!canWarmShortNeighbor()){setWarmFor(null);return;}
    // Rapid swipe visits should not initiate new prefetches. After the first
    // decoded frame and a brief dwell, grant one next clip metadata only.
    const timer=setTimeout(()=>setWarmFor(currentId),150);return()=>clearTimeout(timer);
  },[currentId,currentDecoded,playable,pageVisible,viewMode,warmIndex]);

  const seriesCards=useRef([]);
  const page=useRef(null),loading=useRef(false),mounted=useRef(true),paginationAbort=useRef(null);
  const currentCatalog=(identity=catalogIdentity)=>identityRef.current===identity&&(!getCurrentViewer||getCurrentViewer()===uid);
  function chooseFeed(mode){
    if(!currentCatalog()||mode===feed.mode)return;
    setFeedControl({uid,mode,personalize:feed.personalize});
  }
  function choosePersonalization(personalize){
    if(!currentCatalog())return;storeFeedPreference(uid,personalize);setFeedControl({uid,mode:'forYou',personalize});
  }
  const previousTarget=useRef(initialId);
  useLayoutEffect(()=>{
    const changed=previousTarget.current!==initialId;previousTarget.current=initialId;
    if(!fromProfile&&changed&&initialId&&feed.mode==='following')chooseFeed('forYou');
  },[initialId,fromProfile]);
  const lastUid=useRef(uid);
  useLayoutEffect(()=>{
    if(fromProfile)return;
    if(lastUid.current!==uid){removed.current.clear();lastUid.current=uid;}
    paginationAbort.current?.abort();
    page.current=null;loading.current=false;failedRead.current=null;generation.current++;
    activeRef.current=0;setActive(0);setViewMode('');setDecodedId(null);setWarmFor(null);
    setCatalogReady(false);setError('');setNotice('');setItems([]);
    didPosition.current=false;if(webList.current)webList.current.scrollTop=0;
  },[catalogIdentity,fromProfile]);
  const generation=useRef(0),failedRead=useRef(null);
  function retryRead(){
    const failed=failedRead.current;
    if(!failed)return;
    failedRead.current=null;
    if(failed==='page')more();
    else setRetry(n=>n+1);
  }
  useEffect(()=>{
    if(fromProfile)return;
    window.addEventListener('online',retryRead);
    return ()=>window.removeEventListener('online',retryRead);
  },[fromProfile,request,catalogIdentity,loadedIdentity]);
  useEffect(()=>{
    if(fromProfile)return;
    let current=true;mounted.current=true;
    const controller=new AbortController(),identity=catalogIdentity,accepted=()=>current&&!controller.signal.aborted&&currentCatalog(identity);
    if(!accepted())return;
    page.current=null;loading.current=false;failedRead.current=null;
    (async()=>{
      try{
        let [result,series]=await Promise.all([
          request('/account-number',{op:'shortList',mode:feed.mode,personalize:feed.personalize,adaptive:true,includePhotos:true},controller.signal),
          uid?.startsWith('pi:')&&onOpenSeries&&feed.mode==='forYou'?request('/account-number',{op:'viewerZeroHome'},controller.signal).catch(()=>null):Promise.resolve(null)
        ]);
        if(!accepted())return;
        seriesCards.current=Array.isArray(series?.cards)?series.cards:[];
        if(!accepted())return;
        const seen=new Set();const ordinary=result.clips.filter(c=>!removed.current.has(c.id)&&!seen.has(c.id)&&seen.add(c.id));
        let all=mergeSeriesFeed(ordinary,seriesCards.current);
        const target=feed.mode==='forYou'?initialId:null;
        if(!target&&feed.mode==='forYou'){
          let before=catalogCursor(result);
          while(before&&needsPlayableLead(all)){
            try{
              const nextResult=await request('/account-number',{op:'shortList',mode:feed.mode,personalize:feed.personalize,before,adaptive:true,includePhotos:true},controller.signal);
              if(!accepted())return;
              ordinary.push(...nextResult.clips.filter(c=>!removed.current.has(c.id)&&!seen.has(c.id)&&seen.add(c.id)));
              const next=catalogCursor(nextResult);result={...nextResult,nextCursor:next&&next<before?next:null};before=result.nextCursor;
              all=mergeSeriesFeed(ordinary,seriesCards.current);
            }catch{break;}
          }
          if(!accepted())return;
          all=preferPlayableLead(all);
        }
        const selected=all.find(c=>c.id===target||c.sourceClip===target);
        if(target&&!selected&&!removed.current.has(target)&&/^[0-9a-f-]{36}$/i.test(target)){
          const {clip}=await request('/account-number',{op:'shortLookup',mode:feed.mode,clip:target,adaptive:true,includePhotos:true},controller.signal);
          if(!accepted())return;
          if(clip&&!removed.current.has(clip.id))all.unshift(clip);
          else setNotice(translate('هذا الفيديو لم يعد متاحًا'));
        }
        else if(selected)all.unshift(...all.splice(all.indexOf(selected),1));
        else if(target)setNotice(translate('هذا الفيديو لم يعد متاحًا'));
        page.current=catalogCursor(result);
        setItems(all);setLoadedIdentity(identity);setCatalogReady(true);setError('');
      }catch{
        if(accepted()){failedRead.current='catalog';setError(appText('تعذّر تحميل المقاطع الجديدة'));}
      }
    })();
    return ()=>{current=false;controller.abort();paginationAbort.current?.abort();mounted.current=false;generation.current++;};
  },[retry,catalogIdentity,fromProfile]);
  async function more(){
    if(fromProfile){profileFeed.onMore();return;}
    if(!page.current||loading.current||loadedIdentity!==catalogIdentity||!currentCatalog())return;
    const sequence=generation.current,identity=catalogIdentity,before=page.current;
    const controller=new AbortController();paginationAbort.current=controller;
    const accepted=()=>sequence===generation.current&&!controller.signal.aborted&&currentCatalog(identity);
    loading.current=true;
    try{
      const result=await request('/account-number',{op:'shortList',mode:feed.mode,personalize:feed.personalize,before,adaptive:true,includePhotos:true},controller.signal);
      if(!accepted())return;
      failedRead.current=null;setError('');
      const next=catalogCursor(result);page.current=next!=null&&next<before?next:null;
      setItems(old=>{const seen=new Set(old.map(c=>c.id));const sources=new Set(seriesCards.current.map(c=>c.sourceClip).filter(Boolean));return old.concat(result.clips.filter(c=>!sources.has(c.id)&&!removed.current.has(c.id)&&!seen.has(c.id)&&seen.add(c.id)));});
    }catch{
      if(accepted()){failedRead.current='page';setError(appText('تعذّر تحميل المقاطع الجديدة'));}
    }finally{if(accepted())loading.current=false;}
  }
  function onDeleted(id){
    if(fromProfile){profileFeed.onDeleted(id);return;}
    removed.current.add(id);
    if(!mounted.current)return;
    const next=items.filter(c=>c.id!==id);
    const index=Math.max(0,Math.min(active,next.length-1));
    setViewMode('');setActive(index);
    setItems(old=>old.filter(c=>c.id!==id));setNotice(translate('تم حذف الفيديو'));
    const url=new URL(window.location.href);
    const fields=new URLSearchParams(url.hash.slice(1));
    if(fields.get('short')===id){
      fields.delete('short');url.hash=fields.toString();
      window.history.replaceState(window.history.state,'',url);
    }
    if(index!==active)requestAnimationFrame(()=>scrollToIndex(index));
  }
  const visible=useRef(({viewableItems})=>{const i=viewableItems.find(v=>v.isViewable)?.index;if(i!=null)activate(i);}).current;
  const visibility=useRef({itemVisiblePercentThreshold:55}).current;
  // Native browser scrolling is much faster than react-native-web's
  // virtualized batching between pages. A page shell is always present for
  // natural CSS snap and rapid flicks, but video DOM exists only nearby.
  // The active page is preserved when Safari's viewport changes height.
  const didPosition=useRef(false),lastHeight=useRef(0);
  useLayoutEffect(()=>{
    if(!web||!items.length||height<=0||locked.current)return;
    const host=webList.current;
    if(!host)return;
    if(!didPosition.current||height!==lastHeight.current){
      didPosition.current=true;lastHeight.current=height;
      host.scrollTop=Math.min(activeRef.current,items.length-1)*height;
    }
  },[web,items.length,height,viewMode]);
  function onWebScroll(event){
    if(locked.current||!itemsRef.current.length)return;
    const offset=event.currentTarget.scrollTop;
    const i=Math.max(0,Math.min(itemsRef.current.length-1,Math.round(offset/measuredHeight.current)));
    activate(i);
    if(i>=itemsRef.current.length-3)void more();
  }
  function renderClip(item,index){
    if(index<active-1||index>active+ahead)return null;
    if(isSeriesClip(item))return <SeriesClipCard key={JSON.stringify([viewer?.uid,item.id])} {...{item,endpoint,request,viewer,active:index===active&&playable&&pageVisible,muted}}/>;
    if(item.kind==='viewer-zero')return <ViewerZeroHome item={item} onOpen={onOpenSeries}/>;
    const initialVideo=profileFeed?.initialVideos?.get(item.id);
    const mode=shortFeedMediaMode({index,active,playable,visible:pageVisible,locked:!!viewMode,warm:warmFor===currentId,warmIndex,prepared:!!initialVideo});
    return <Clip key={JSON.stringify([viewer?.uid,item.id])} isCurrent={index===active} {...shortFeedMediaOptions(mode)} onFirstFrame={firstFrame} initialVideo={initialVideo} {...{item:fromProfile?{...item,canDelete:profileFeed.canDelete}:item,liveRooms,onVisitLive,onAuthor,followRevision,onFollowChange,followLabels,endpoint,request,gifts,onWallet,onShop,playable,onReport,translate,muted,setMuted,viewer,getCurrentViewer,viewMode,setViewMode,topHeight,onDeleted,onEditVideo,initialComments,onInitialCommentsOpened}}/>;
  }
  // Feed pagination stays near the tail, including a first catalog shorter
  // than a viewport. The request's existing in-flight/cursor guard prevents
  // duplicate page loads.
  useEffect(()=>{if(web&&items.length&&active>=items.length-3)void more();},[web,items.length,active]);
  return <div className="clipi-feed-shell">
    <div className="clipi-ambient" aria-hidden="true"/>
    <div className="clipi-feed-stage"><View style={s.screen} onLayout={e=>{if(!locked.current&&e.nativeEvent.layout.height>0)setHeight(Math.round(e.nativeEvent.layout.height));}}>
    {height>0&&(web?<div ref={webList} className="clipi-feed-scroll" data-feed-locked={viewMode?'true':undefined} onScroll={onWebScroll}>
      {items.map((item,index)=><div key={item.id} className="clipi-feed-page" data-active={index===active?'true':undefined} style={{height}}>{renderClip(item,index)}</div>)}
    </div>:<FlatList ref={list} initialScrollIndex={firstIndex || undefined} data={items} scrollEnabled={!viewMode} initialNumToRender={4} maxToRenderPerBatch={4} windowSize={5} removeClippedSubviews={false} extraData={[active,muted,playable,viewMode]} keyExtractor={x=>x.id} pagingEnabled snapToInterval={height} decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      getItemLayout={(_,i)=>({length:height,offset:i*height,index:i})} onViewableItemsChanged={visible} viewabilityConfig={visibility}
      scrollEventThrottle={16} onEndReached={more} onEndReachedThreshold={0.5}
      renderItem={({item,index})=><View style={{height}}>{renderClip(item,index)}</View>}/>)}
    {!fromProfile&&!viewMode&&viewer?.uid&&<OfficialFollow top={115} {...{viewer,getCurrentViewer,request,translate,onFollowChange}} onError={setNotice}/>}
    {fromProfile ? !viewMode && <Pressable accessibilityRole="button" accessibilityLabel={translate('رجوع')}
      onPress={profileFeed.onClose} style={s.back}><Text style={s.backIcon}>‹</Text></Pressable> : (
      <div className="clipi-feed-header" style={viewMode?{visibility:'hidden'}:undefined}>
    {onOpenGames&&<button type="button" className="clipi-games-shortcut" onClick={onOpenGames}>{gamesButtonLabel()}</button>}
      {onOpenMarket&&<MarketShortcut overMedia onClick={()=>onOpenMarket(items[active]?.id)}/>}
      <button type="button" onClick={()=>onOpenLive(items[active]?.id)} className="clipi-feed-live">
        <FeedIcon name="live" size={21}/>{goLiveLabel}
      </button>
    </div>
    )}
    {!fromProfile&&!viewMode&&uid&&<DiscoveryTabs key={uid} mode={feed.mode} personalize={feed.personalize} onMode={chooseFeed} onPersonalize={choosePersonalization} translate={translate}/>}
    {!fromProfile&&!viewMode&&<MyApps/>}
    {!fromProfile&&!items.length&&!error&&<div className="clipi-discovery-empty" role="status">
      {catalogReady&&loadedIdentity===catalogIdentity?(feed.mode==='following'?<><b>{translate('لا توجد فيديوهات ممن تتابعهم بعد')}</b><button type="button" onClick={()=>chooseFeed('forYou')}>{translate('استكشف فيديوهات لك')}</button></>:translate('لا توجد فيديوهات بعد')):translate('جارٍ تحميل الفيديوهات...')}
    </div>}
    {!!notice&&<div className="clipi-feed-notice" role="status">{appText(notice)}</div>}
    {!viewMode&&!!error&&<Pressable accessibilityRole="button" onPress={retryRead} style={s.retry}><Text style={s.count}>{appText(error)}{appText(" · إعادة المحاولة")}</Text></Pressable>}
  </View><div style={viewMode?{visibility:'hidden'}:undefined}>{dock}</div></div></div>;
}

export function ShortUpload({endpoint,request,getToken,onDone,onClose,viewer}){
  const [cues,setCues]=useState([]),[cueText,setCueText]=useState(''),[editingCues,setEditingCues]=useState(false),[cueAt,setCueAt]=useState(0);
  const [draft,setDraft]=useState(null),[title,setTitle]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [allowDownload,setAllowDownload]=useState(false);
  const [trimOpen,setTrimOpen]=useState(false),[mediaInfo,setMediaInfo]=useState(null);
  const [trimChanged,setTrimChanged]=useState(false);
  const [posting,setPosting]=useState(false),[tool,setTool]=useState(null);
  const [muted,setMuted]=useState(true),[overlay,setOverlay]=useState(''),[studio,setStudio]=useState(true);
  const playerRef=useRef(null),lookExport=useRef(null),uploadController=useRef(null);
  const [look,setLook]=useState(naturalLook),[filters]=useState(supportedLookCanvas),videoFilters=useVideoLookSupport();
  const [accepted,setAccepted]=useState(false),[policy,setPolicy]=useState(null);
  const consentInput=useRef(null),trimPanel=useRef(null);
  const job=useRef(null),lock=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;lookExport.current?.abort();uploadController.current?.abort();};},[]);
  useEffect(()=>()=>{if(draft)releaseDraft(draft);},[draft]);
  useEffect(()=>{
    if(!draft)return;
    let current=true;
    Promise.resolve(draft.duration??shortVideoDuration(draft.file,true)).then(duration=>{
      if(current)setMediaInfo({uri:draft.uri,duration});
    }).catch(()=>{if(current)setMediaInfo({uri:draft.uri,duration:null});});
    return ()=>{current=false;};
  },[draft]);
  const [restoring,setRestoring]=useState(true),[retryUpload,setRetryUpload]=useState(false);
  const cached=useRef(null);
  const uid=viewer?.uid;
  useEffect(()=>{
    let current=true;
    if(!uid){setRestoring(false);return}
    readShortDraft(uid).then(value=>{
      if(!current){if(value?.draft)releaseDraft(value.draft);return;}
      if(value){
        cached.current=value.draft;setDraft(value.draft);setPosting(!!value.job);setTrimOpen(!value.job);setTitle(value.title||'');setCues(value.cues||[]);setOverlay(value.overlay||'');setAllowDownload(false);
        setLook(cameraFilterPresets.some(({id})=>id===value.look?.id)?value.look:{...naturalLook,light:value.look?.light||0});job.current=value.job?.id&&Array.isArray(value.job.parts)?value.job:null;setAccepted(!!value.accepted);setRetryUpload(!!value.attempted);
        setNotice(appText('تم استرجاع مسودتك'));setStudio(false);
      }
    }).catch(()=>{if(current)setNotice(appText('تعذّرت قراءة المسودة المحلية'))}).finally(()=>{if(current)setRestoring(false)});
    return ()=>{current=false};
  },[uid]);
  async function persist(attempted,source=job.current&&cached.current||draft,filter=job.current?naturalLook:look){
    const media=await saveShortDraft(uid,source,{title,cues,overlay,allowDownload,accepted,job:job.current,attempted,look:filter});
    cached.current=media;
  }
  async function keepDraft(){
    if(lock.current||!draft||!uid)return;
    lock.current=true;setBusy(true);
    try{await persist(false);if(alive.current)setNotice(appText('تم حفظ المسودة على هذا الجهاز'))}
    catch(e){if(alive.current)setNotice(uiError(e,'تعذّر حفظ المسودة'))}
    finally{lock.current=false;if(alive.current)setBusy(false)}
  }
  async function discard(){
    if(lock.current||!uid)return;
    lock.current=true;setBusy(true);
    try{
      await clearShortDraft(uid);
      if(alive.current){cached.current=null;sourceFile.current=null;setMusic(null);setLook(naturalLook);job.current=null;setDraft(null);setAllowDownload(false);setPosting(false);setTool(null);setTitle('');setOverlay('');setCues([]);setCueText('');setEditingCues(false);setAccepted(false);setRetryUpload(false);setNotice('');}
    }catch(e){if(alive.current)setNotice(uiError(e))}
    finally{lock.current=false;if(alive.current)setBusy(false)}
  }
  function acceptMedia(file,openTrim){if(!alive.current){releaseDraft(file);return;}setAllowDownload(false);cached.current=null;setRetryUpload(false);job.current=null;setOverlay('');setCues([]);setCueText('');setEditingCues(false);setAccepted(false);setTrimChanged(false);setPosting(false);setTool(null);setTrimOpen(openTrim);setDraft(file);setNotice('');setStudio(false);}
  const [batchFiles,setBatchFiles]=useState(null);
  const [advanced,setAdvanced]=useState(false);
  function chooseBatch(files){if(!lock.current)setBatchFiles(files.filter(file=>file?.size));}
  function choose(file){
    if(lock.current)return;
    if(!file?.size){setNotice(appText('اختر فيديو صالحًا'));return;}
    photoOrVideo({file,uri:URL.createObjectURL(file)},naturalLook,false);
    setPosting(true);
  }
  const [photos,setPhotos]=useState(null),[musicOpen,setMusicOpen]=useState(false),[music,setMusic]=useState(null);
  const sourceFile=useRef(null);
  const [photoLook,setPhotoLook]=useState(naturalLook);
  function choosePhotos(files,filter=naturalLook){setPhotos(files);setPhotoLook(filter);}
  function photoOrVideo(media,filter=naturalLook,openTrim=true){
    sourceFile.current=null;setMusic(null);setLook(filter);acceptMedia(media,openTrim);
  }
  function setMixedDraft(file){
    cached.current=null;
    setDraft({file,uri:URL.createObjectURL(file)});
  }
  async function applyMusic(choice){
    const original=sourceFile.current||draft.file;
    const endpoint='/clipi-music-mix.js';
    const {mixShortMusic}=await import(endpoint);
    const file=await mixShortMusic(original,choice);
    const problem=await checkShortVideo(file);
    if(problem)throw Error(problem.error);
    if(!alive.current)return;
    sourceFile.current=original;
    setMixedDraft(file);setMusic(choice);setMuted(false);
  }
  function removeMusic(){
    if(!sourceFile.current)return;
    setMixedDraft(sourceFile.current);sourceFile.current=null;setMusic(null);
  }
  const duration=draft&&mediaInfo?.uri===draft.uri?mediaInfo.duration:null;
  const pendingTrim=trimOpen&&trimChanged;
  const consentRequirement='وافق على شروط النشر لتتمكن من نشر الفيديو.';
  const publishRequirement=!uid?'انتهت جلسة الدخول'
    :!accepted?consentRequirement
    :pendingTrim?'طبّق القص لحفظ التحديد أو أغلق أدوات القص لنشر الفيديو كاملاً.'
    :'';
  function closeTrim(){
    setTrimOpen(false);
    setTrimChanged(false);
  }
  async function applyTrim(start,end){
    if(lock.current||!draft||job.current)return;
    lock.current=true;setBusy(true);setNotice('');
    try{
      const {trimShortVideo}=await import('/clipi-short-trim.js');
      const original=sourceFile.current||draft.file;
      const result=await trimShortVideo(original,start,end);
      const fileName=draft.file.name.replace(/\.[^.]+$/,'')+'.mp4';
      let file=new File([result.blob],fileName,{type:'video/mp4'});
      if(sourceFile.current&&music){
        const {mixShortMusic}=await import('/clipi-music-mix.js');
        const trimmedOriginal=file;
        file=await mixShortMusic(trimmedOriginal,music);
        const problem=await checkShortVideo(file);
        if(problem)throw Error(problem.error);
        if(!alive.current)return;
        sourceFile.current=trimmedOriginal;
      }
      if(!alive.current)return;
      setCues(old=>old.filter(cue=>cue.at>=result.start&&cue.at<result.end)
        .map(cue=>({...cue,at:Math.round((cue.at-result.start)*10)/10})));
      setMixedDraft(file);setEditingCues(false);closeTrim();
      setNotice(appText(result.start-start>0.25?'تم القص من أقرب بداية قابلة للتشغيل داخل التحديد.':'تم قص الفيديو'));
    }catch(error){if(alive.current)setNotice(uiError(error,'تعذّر قص الفيديو'));}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }

  async function publish(){
    if(lock.current||!draft)return;
    if(publishRequirement){
      if(publishRequirement===consentRequirement)consentInput.current?.focus();
      else if(pendingTrim){
        setNotice('');
        setPosting(false);setTool(null);setTrimOpen(true);
        requestAnimationFrame(()=>trimPanel.current?.scrollIntoView({block:'nearest'}));
        return;
      }
      setNotice(appText(publishRequirement));
      return;
    }
    lock.current=true;setBusy(true);setNotice('');closeTrim();
    let failure='تعذّر تجهيز الفيديو للنشر. حاول مجددًا.';
    try{
      let media=job.current&&cached.current||draft;
      if(!job.current&&changedLook(look)){
        setNotice(appText('جارٍ حفظ الفلتر على الفيديو…'));
        const controller=new AbortController();
        lookExport.current=controller;
        const {exportShortLook}=await import('/clipi-short-look.js');
        const detector=faceLook(look.id)?await getFaceDetector(look.id):null;
        const file=await exportShortLook(draft.file,look,controller.signal,detector);
        if(!alive.current)return;
        media={file,uri:draft.uri};
      }
      cached.current=media;
      if(!job.current)job.current={id:crypto.randomUUID(),parts:[]};
      failure='تعذّر رفع الفيديو';
      if(alive.current)setNotice(appText('جارٍ رفع الفيديو…'));
      uploadController.current=new AbortController();
      await queuePiVideo({endpoint,request,getToken,file:media.file,job:job.current,title,cues,overlay,allowDownload,
        profile:await shortProfile(viewer),signal:uploadController.current.signal,onWaiting:()=>{if(alive.current)setNotice(appText('بانتظار توفر مساحة للرفع. سيبدأ الفيديو تلقائيًا.'));},onProgress:(sent,total)=>{
          if(alive.current)setNotice(appText('جارٍ رفع الفيديو…')+' '+Math.floor(100*sent/total)+'%');
        }});
      await clearShortDraft(uid).catch(()=>{});
      if(alive.current)onDone(null);
    }catch(e){if(alive.current){setRetryUpload(true);setNotice(uiError(e,failure));}}
    finally{lookExport.current=null;uploadController.current=null;lock.current=false;if(alive.current)setBusy(false);}
  }
  async function publishPhotoAlbum(album,signal){
    const token=await getToken();
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    if(!album.id){
      const prepared=await request('/account-number',{op:'shortPrepare',title:album.title,includePhotos:true,
        photos:album.images.map(()=>''),profile:await shortProfile(viewer)});
      album.id=prepared.id;
    }
    const result=await fetch(endpoint+'/shorts/media/'+album.id,{
      method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(album.images),signal,
    });
    if(!result.ok){
      const error=await result.json().catch(()=>null);
      throw Error(error?.error||'تعذّر رفع الصور');
    }
    if(alive.current)onDone(album.id);
  }
  if(advanced)return <AdvancedShortEditor {...{endpoint,request,getToken,viewer,onDone}} initialFile={draft?.file||null} onBack={()=>setAdvanced(false)}/>;
  if(batchFiles?.length)return <PiBatchUpload files={batchFiles} {...{endpoint,request,getToken,viewer,onDone}} onCancel={()=>setBatchFiles(null)}/>;
  if(photos)return <PhotoSlideshow files={photos} initialLook={photoLook} onPick={choosePhotos} onBack={()=>setPhotos(null)} onPublish={publishPhotoAlbum}/>;
  if(!restoring&&studio)return <CaptureStudio onMedia={photoOrVideo} onGallery={choose} onGalleryBatch={chooseBatch} onPhotos={choosePhotos} onEditor={()=>setAdvanced(true)} onClose={onClose} notice={notice}/>;
  function openTool(next){
    if(pendingTrim){
      setNotice(appText('طبّق القص لحفظ التحديد أو أغلق أدوات القص لنشر الفيديو كاملاً.'));
      return;
    }
    closeTrim();setEditingCues(false);setNotice('');
    if(next==='music'){setTool(null);setMusicOpen(true);}
    else if(next==='trim'){setTool(null);setTrimOpen(true);}
    else setTool(current=>current===next?null:next);
  }
  function continueToPost(){
    if(pendingTrim){
      setTool(null);setTrimOpen(true);
      setNotice(appText('طبّق القص لحفظ التحديد أو أغلق أدوات القص لنشر الفيديو كاملاً.'));
      return;
    }
    closeTrim();setTool(null);setEditingCues(false);setPosting(true);setNotice('');
  }
  const musicLabel=music?.title||appText('إضافة أغنية');
  return <View style={s.screen}><main className="clipi-video-workspace" data-posting={posting||undefined} dir="auto">
    <header className="clipi-video-header">
      <button type="button" aria-label={appText('رجوع')} disabled={busy} onClick={()=>{
        if(posting&&!job.current){setPosting(false);setNotice('');}
        else onClose();
      }}>×</button>
      <h2>{appText(posting?'تفاصيل النشر':'تعديل الفيديو')}</h2>
      {draft&&!posting?<button className="clipi-video-next" type="button" disabled={busy} onClick={continueToPost}>{appText('التالي')}</button>:<span/>}
    </header>
    {draft&&<div className="clipi-video-stage" aria-label={appText('معاينة الفيديو')}>
      <Player source={draft.uri} fit="contain" active={!editingCues&&!policy&&!musicOpen&&!trimOpen} muted={muted} playerRef={playerRef} onMuteRequired={setMuted}/>
      {filters&&<LookPreview key={draft.uri} source={playerRef} value={look} onHairScaleChange={!busy&&!job.current?hairScale=>setLook(current=>({...current,hairScale})):undefined}/>}
      {!!overlay&&<div dir="auto" className="clipi-video-overlay">{overlay}</div>}
      <div className="clipi-upload-audio"><SoundControl {...{playerRef,muted,setMuted}} iconOnly/></div>
      {!posting&&<><button type="button" className="clipi-video-sound" aria-label={appText(music?'تعديل الأغنية':'إضافة أغنية')}
        disabled={busy||!!job.current||!duration} onClick={()=>openTool('music')}>
        <span aria-hidden="true">♫</span><bdi>{musicLabel}</bdi>
      </button>
      {duration>0&&trimOpen&&<div className="clipi-video-trim-dock" ref={trimPanel}>
        <ShortTrimEditor key={draft.uri} source={draft.uri} {...{duration,playerRef,busy}} onClose={closeTrim} onApply={applyTrim} onSelectionChange={setTrimChanged}/>
      </div>}</>}
    </div>}
    {draft&&!posting&&<nav className="clipi-video-tools" aria-label={appText('أدوات الفيديو')}>
      <button type="button" aria-pressed={trimOpen} disabled={busy||!duration} onClick={()=>trimOpen?closeTrim():openTool('trim')}><span aria-hidden="true">✂</span>{appText('قص الفيديو')}</button>
      {filters&&(videoFilters||changedLook(look))&&<button type="button" aria-pressed={tool==='filters'} disabled={busy} onClick={()=>openTool('filters')}><span aria-hidden="true">◐</span>{appText('الفلاتر')}</button>}
      <button type="button" aria-pressed={tool==='text'} disabled={busy} onClick={()=>openTool('text')}><span aria-hidden="true">T</span>{appText('النص على الفيديو')}</button>
      <button type="button" aria-pressed={tool==='files'} disabled={busy} onClick={()=>openTool('files')}><span aria-hidden="true">⋯</span>{appText('الملف')}</button>
    </nav>}
    {tool==='filters'&&!posting&&<div className="clipi-video-options"><LookStrip value={look} onChange={setLook} disabled={busy||!!job.current}/></div>}
    {(tool==='files'||!draft)&&<div className="clipi-video-options">
      <ShortFilePicker label={draft?appText('اختيار فيديو آخر'):appText('اختيار فيديو من الجهاز')} disabled={busy||restoring} onFile={choose} onFiles={chooseBatch}/>
      {draft?.file?.name==='clipi-photos.mp4'&&<PhotoPicker label={localizeRaw("اختيار صور أخرى")} disabled={busy} onPick={choosePhotos}/>}
      <Button label={appText('محرر الفيديو المتقدم')} disabled={busy||!!job.current} onPress={()=>setAdvanced(true)}/>
      <Button label={appText('رجوع للكاميرا')} disabled={busy||restoring} onPress={()=>{setNotice('');setTool(null);setStudio(true);}}/>
      {draft&&<Button label={appText('حذف المسودة')} disabled={busy} onPress={discard}/>}
    </div>}
    {tool==='text'&&!posting&&<div className="clipi-video-options">
      <TextInput style={s.input} accessibilityLabel={appText('النص على الفيديو')} placeholder={appText('النص على الفيديو')} placeholderTextColor="#aaa" value={overlay} maxLength={160} editable={!busy&&!job.current} onChangeText={setOverlay}/>
      <Button label={appText('إضافة نص متزامن')} disabled={busy||!!job.current} onPress={()=>{
        setEditingCues(!editingCues);setCueAt(Math.round((playerRef.current?.currentTime||0)*10)/10);
        if(!editingCues)playerRef.current?.pause?.();else playerRef.current?.play?.();
      }}/>
      {editingCues&&<View><TextInput accessible accessibilityLabel={appText('نص اللقطة')} placeholder={appText('نص اللقطة')} value={cueText} maxLength={160} onChangeText={setCueText} style={s.input}/>
        <Button label={appText('تثبيت النص عند هذه اللقطة')+' · '+cueAt+'s'} disabled={!cueText.trim()||cues.length>=80||busy||!!job.current} onPress={()=>{
          setCues(old=>[...old.filter(c=>c.at!==cueAt),{at:cueAt,text:cueText.trim()}].sort((a,b)=>a.at-b.at));
          setCueText('');setEditingCues(false);playerRef.current?.play?.();
        }}/>
        {cues.map(c=><Button key={c.at} disabled={busy||!!job.current} label={appText('حذف')+' · '+c.at+'s · '+c.text} onPress={()=>setCues(old=>old.filter(x=>x.at!==c.at))}/>)}</View>}
    </div>}
    {draft&&posting&&<div className="clipi-video-post">
      <label className="clipi-video-title">{appText('عنوان الفيديو')}
        <input value={title} maxLength={100} disabled={busy||!!job.current} onChange={event=>setTitle(event.target.value)} placeholder={appText('عنوان الفيديو')}/>
      </label>
      <label className="clipi-publish-consent" dir="auto">
        <input type="checkbox" role="switch" checked={allowDownload} disabled={busy}
          onChange={event=>setAllowDownload(event.target.checked)}/>
        {appText('السماح بتنزيل الفيديو')}
      </label>
      <p>{appText('بعد الرفع، تابع حالة الفيديو من «فيديوهاتي».')}</p>
      <View style={{flexDirection:'row-reverse',justifyContent:'space-around'}}><Button label={appText("شروط الخدمة")} onPress={()=>setPolicy('terms')}/><Button label={appText("سياسة الخصوصية")} onPress={()=>setPolicy('privacy')}/></View>
      <label className="clipi-publish-consent" dir="auto">
        <input type="checkbox" ref={consentInput} checked={accepted} disabled={busy} onChange={event=>{
          setAccepted(event.target.checked);
          if(notice===appText(consentRequirement))setNotice('');
        }}/>
        {appText('أوافق على شروط نشر المقطع وإتاحة مشاركته')}
      </label>
      <button className="clipi-publish-button" type="button" disabled={busy} onClick={publish}>
        {appText(busy&&!trimOpen?'جارٍ النشر…':retryUpload?'إعادة رفع الفيديو':'نشر الفيديو')}
      </button>
      {busy&&uploadController.current&&<Button label={appText('إيقاف الرفع مؤقتًا')} onPress={()=>uploadController.current?.abort()}/>}
      <Button label={appText('حفظ المسودة')} disabled={busy} onPress={keepDraft}/>
    </div>}
    {!!notice&&<p className="clipi-video-notice" role="status">{appText(notice)}</p>}
    </main>
    {musicOpen&&<MusicLibrary request={request} getToken={getToken} initial={music} onClose={()=>setMusicOpen(false)}
      onChoose={applyMusic} onStop={removeMusic}/>}
    <PolicyModal page={policy} endpoint={endpoint} onClose={()=>setPolicy(null)}/></View>;
}

const s=StyleSheet.create({
  back:{position:'absolute',top:12,left:8,width:48,height:48,alignItems:'center',justifyContent:'center'},
  backIcon:{color:'white',fontSize:38,lineHeight:42,textShadowColor:'#151515',textShadowRadius:4},
  compactVideo:{position:'absolute',top:0,left:0,right:0,backgroundColor:'#000'},
  screen:{flex:1,backgroundColor:'#111416'},fill:{flex:1,overflow:'hidden',backgroundColor:'#000'},
  button:{alignItems:'center',justifyContent:'center',minWidth:48,minHeight:46,paddingHorizontal:5},
  label:{fontSize:16,color:'white',fontWeight:'700',textShadowColor:'#202020',textShadowRadius:4},
  count:{fontSize:13,color:'white',textShadowColor:'#111',textShadowRadius:4},
  retry:{position:'absolute',left:12,bottom:4},
  scrim:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.55)'},
  input:{borderColor:'#71767a',borderWidth:1,borderRadius:8,padding:10,color:'white'}
});

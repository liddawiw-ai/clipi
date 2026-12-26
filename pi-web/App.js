import FounderStepUpModal from './FounderStepUpModal';
import {withFounderStepUp} from './founder-step-up-client.mjs';
import {useRoomSpeakerControls} from './room-speaker-controls';
import ChatStickerPicker,{StickerImage,StickerDraft} from './ChatStickers';
import {quickChatPayload,stickerCaption,validSticker} from '../chat-stickers.mjs';
import {ui as localizeRaw} from './interface-language.mjs';
import {OwnerHomeContent,OwnerMaintenance,useOwnerPublicContent} from './OwnerPublicContent';
import OwnerConsole from './OwnerConsole';
import {GiftCatalogPanel,GiftCatalogProvider} from './GiftCatalog';
import CustomGiftEffect from './CustomGiftEffect';
import {roomChatRows,roomGiftLabel} from '../room-gift-presentation.mjs';
import RepeatGiftShortcut from './RepeatGiftShortcut';
import {sameGiftEdition,giftEditionMessage} from './gift-edition.mjs';
import {repeatGiftDuration,repeatContextKey,makeRepeatGift,repeatMatchesContext,nextGiftAttempt,repeatEffectBlocks,activateRepeatGift,preflightRepeatGift,giftReceiptMatches} from './repeat-gift.mjs';
import {prepareRoomCamera} from './room-camera-preview.mjs';
import {useCaptureRecovery} from './room-microphone';
import {keepScreenAwake} from './screen-wake-lock.mjs';
import CopyableId from './CopyableId';
import {copySelectedContent} from './copy-content.mjs';
import ProfileCommunity from './ProfileCommunity';
import ProfileMoments from './ProfileMoments';
import PracticeWheel from './PracticeWheel';
import OwnerProfileActions from './OwnerProfileActions';
import AccountModeration from './AccountModeration';
import FounderTestDiamondGrant from './FounderTestDiamondGrant';
import {nameColors,nameSizes,validNameStyle,defaultNameStyle} from './profile-name-style.mjs';
import DirectMessages from './DirectMessages';
import NotificationCenter,{useNotifications,NoticeBell} from './NotificationCenter';
import {notificationDestination,notificationLink} from './notification-targets.mjs';
import ChatPhoto,{encodeChatPhoto,useChatPhotoCache} from './ChatPhoto';
import Marketplace,{RoomMarketActions} from './Marketplace';
import {GamePlayerMic} from './RoomGameLayout';
import LiveRoomMusic from './LiveRoomMusic';
import {uiError,ui as appText,interfaceLocale,isRTL,subscribeInterface,interfaceRevision,configureInterface} from './interface-language.mjs';
import {useStartInvites,broadcastWords,CircleChoice,RoomAdmins,RoomBans,FriendPicker,InviteInbox,MicFreedom} from './BroadcastFriends';
import WelcomeScreen from './WelcomeScreen';
import {gameInvitation} from './game-invitations.mjs';
import VideoHostCall from './VideoHostCall';
import {createPortal} from 'react-dom';
import VideoGuestLayout from './VideoGuestLayout';
import {VideoSourceButton} from './VideoSourceAudio';
import PkChallenges from './PkChallenges';
import {PkOpponent,PkScore,useActivePk} from './PkStage';
import RoomHostCard,{useRoomHost} from './RoomHostCard';
import {BroadcastName,PreviousRooms,openPreviousBroadcast} from './BroadcastRooms';
import {accountLabels} from './AccountLabels';
import ProfileGames from './ProfileGames';
import AudioRoomGame,{RoomGamePicker} from './AudioRoomGame';
import AgencyScreen from './AgencyScreen';
import MyAgencyScreen from './MyAgencyScreen';
import HostCenterReport from './HostCenterReport';
import {RoomEntrance,useRoomEntrances} from './RoomEntrance';
import {roomLuckGifts,roomVideoGifts,roomVideoGiftByName} from '../room-video-gifts.mjs';
import {ShortVideoHome,ShortUpload} from './ShortVideoHome';
import ProfileShorts from './ProfileShorts';
import GiftMark from './GiftMark';
import {theme} from './ClipiTheme';
import MicFace from './MicFace';
import GoldFrame from './GoldFrame';
import {useRegistrationAge} from './RegistrationAge';
import {Supervisors,LiveSupervision,useSupervisorAccess} from './Supervisors';
import {HelpCenter} from './HelpCenter';
import {brandIcon} from './clipi-brand.mjs';
import {LoginCover,RoomStudio,BalanceCard} from './ClipiSurfaces';
import ClipiCollection from './ClipiCollection';
import ClipiStore from './ClipiStore';
import PremiumServices from './PremiumServices';
import PremiumGift from './PremiumGift';
import GiftFX from './GiftEffect';
import {DiamondWallet} from './DiamondWallet';
import ClipiProfileMenu from './ClipiProfileMenu';
import DailyLoginRewards from './DailyLoginRewards';
import {GiftRecipients, LuckGiftTrialResult, RoomAction, RoomGiftSheet, RoomOption, RoomParticipantButton} from './RoomControls';
import {PolicySheet,PolicyModal} from './PolicySheet';
import {liveCameraRule} from './RoomTermsNotice';
import {normalizeRoomNumber,AccountPhoto, AccountHub, ClipiDock, HubRows, HubScreen, RoomDiscovery} from './ClipiHub';
import {ui, setInterfaceLanguage} from './interface-language.mjs';
import {LanguageDropdown} from './LanguagePicker';
import {languages, readLocale, saveLocale} from './languages.mjs';
import {choosePhoto} from './photo';
import {Image} from 'react-native';
import {useRoomSession} from './useRoomSession';
import ClipiArena from './ClipiArena';
import ArenaEntryLobby from './ArenaEntryLobby';
import ArenaPublicLobby from './ArenaPublicLobby';
import {isEligibleArenaRoom,eligibleArenaRooms} from './arena-menu-routing.mjs';
import {retryOpeningStep,createReservedRoom} from './room-opening.mjs';
import {copyRoomInvitation,roomInvitationId,roomInvitationUrl,shareRoomInvitation} from './room-invitations.mjs';
import React,{useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {View,Text,TextInput,TouchableOpacity,ScrollView,StyleSheet,Animated,Keyboard,KeyboardAvoidingView,Platform,StatusBar,useWindowDimensions,Easing,Share,Modal} from 'react-native';
import PiAccountGuide from './PiAccountGuide';
import {auth,firestore,piLogin,piSdk,Alert} from './services';
import {observePiSession} from './pi-session-restore.mjs';
import EarningsWalletScreen from './EarningsWalletScreen';
import * as runtime from './media';
const GOOGLE_WEB_CLIENT_ID='',FACEBOOK_CONFIGURED=false;
function loadRoomMediaRuntime(){return runtime}
const helpRoom=Object.freeze({id:'clipi-admin-help',type:'audio',status:'open',ownerUid:'',name:'غرفة أدمن كليبي',ownerName:'غرفة المساعدة الرسمية'});
const MEDIA_ENDPOINT=location.origin, MEDIA_CONFIGURED=true;
configureInterface(MEDIA_ENDPOINT,readLocale(()=>window.localStorage)||'en',null,accountLabels);
const PINK=theme.peach,GOLD=theme.gold;
const WELCOME=0;
// Purchases and payouts remain disabled in this build.
const REAL_PURCHASES_ENABLED=false,REAL_PAYOUTS_ENABLED=false;
// Hide financial/game/gift simulations in release builds. They remain available for development testing.
const SHOW_UNRELEASED_DEMOS=__DEV__;
// Initialize Firestore only when an authenticated feature needs it.
// ضع Web OAuth Client ID من Firebase/Google Cloud بعد تفعيل Google.
const roomGiftsWithLuckPreview=[...roomVideoGifts,...roomLuckGifts];
// Decorative luck previews only: no paid stakes, prizes, points, wallet changes or cash value.

const COUNTRIES=[['🇯🇴 الأردن','+962'],['🇸🇦 السعودية','+966'],['🇦🇪 الإمارات','+971'],['🇵🇸 فلسطين','+970'],['🇪🇬 مصر','+20'],['🇱🇧 لبنان','+961'],['🇸🇾 سوريا','+963'],['🇮🇶 العراق','+964']];
const AVATARS=['👤','😎','👩','👨','🧑','👸','🤴','🦁','🐼','🦊','🌸','⭐'];
// Pricing preview: USD 1 = 1,000 diamonds; PI USD-equivalent 1 = 1,200 diamonds.
// PI market quote is entered manually and is NOT a live price feed.
const DIAMONDS_PER_USD=1000,DIAMONDS_PER_PI_USD=1200;
const PACKS=[1000,2000,5000,10000,20000,50000];

// قنوات استقبال الأرباح المعروضة للمستخدم؛ لا توجد تحويلات حقيقية مفعلة.
// القوائم إرشادية ويمكن تحديثها من الخادم عند إتاحة مزود دفع.
const PAYOUT_COUNTRIES=[
  ['JO','الأردن','JOD'],['EG','مصر','EGP'],
  ['IQ','العراق','IQD'],['SA','السعودية','SAR'],
  ['AE','الإمارات','AED'],['PS','فلسطين','ILS'],
  ['LB','لبنان','USD'],['OTHER','دولة أخرى','USD']
];
const PAYOUT_WALLETS={
  JO:[
    'Zain Cash الأردن','Orange Money الأردن','UWallet الأردن',
    'Dinarak','Alawneh Pay','GateToPay Wallet',
    'MEPS National Wallet','Mad Pay'
  ],
  EG:[
    'Vodafone Cash','Orange Cash','e& money / Etisalat Cash',
    'WE Pay','الأهلي فون كاش','BM Wallet - بنك مصر',
    'QNB Wallet','CIB Smart Wallet','ALEXBANK Wallet',
    'محفظة بنك مصري أخرى'
  ],
  IQ:['ZainCash العراق','محفظة عراقية أخرى'],
  SA:['stc pay / STC Bank','محفظة سعودية أخرى'],
  AE:['e& money','محفظة إماراتية أخرى'],
  PS:['محفظة فلسطينية محلية'],
  LB:['محفظة لبنانية محلية'],
  OTHER:['محفظة أخرى - اكتب اسمها']
};

const fmt=x=>Number(x||0).toLocaleString(interfaceLocale());

function normalizeRoomPin(value){
  return value.replace(/[٠-٩]/g,digit=>String(digit.charCodeAt(0)-0x660))
    .replace(/[۰-۹]/g,digit=>String(digit.charCodeAt(0)-0x6f0)).replace(/[^0-9]/g,'').slice(0,4);
}

const ORANGE=theme.mint;
function ProfileNameEditor({initialName,uid,preview,children,onSave,ui}){
  const [draft,setDraft]=useState(null),[style,setStyle]=useState(defaultNameStyle);
  const [status,setStatus]=useState('loading'),[attempt,retry]=useState(0);
  const writing=useRef(false);
  useEffect(()=>{
    let active=true;
    setStatus('loading');
    mediaRequest('/account-number',{op:'shortProfileSocial',owner:uid}).then(result=>{
      if(active){
        setStyle(validNameStyle(result)?{color:result.color,fontSize:result.fontSize}:defaultNameStyle);
        setStatus('ready');
      }
    }).catch(()=>{if(active)setStatus('error')});
    return ()=>{active=false};
  },[uid,attempt]);
  const name=draft??initialName;
  async function save(){
    if(writing.current||status!=='ready')return;
    writing.current=true;setStatus('saving');
    try{await onSave(name.trim(),style);Alert.alert(ui("تم الحفظ"))}
    catch(e){Alert.alert(ui("خطأ"),uiError(e))}
    finally{writing.current=false;setStatus('ready')}
  }
  function choices(label,key,options){
    return <View><Text style={S.label}>{ui(label)}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
      {options.map(([value,title])=>{
        const selected=style[key]===value;
        return <TouchableOpacity key={value} accessibilityRole="button" accessibilityState={{selected}}
          disabled={status!=='ready'} onPress={()=>setStyle(old=>({...old,[key]:value}))}
          style={{backgroundColor:'#28163F',paddingHorizontal:12,minHeight:44,justifyContent:'center',borderRadius:14,borderWidth:2,borderColor:selected?'#D6AA54':'transparent'}}>
          <Text style={{color:key==='color'?value:'#FFF6E0',fontWeight:'700'}}>{selected?'✓ ':''}{ui(title)}</Text>
        </TouchableOpacity>;
      })}
    </View></View>;
  }
  return <>{preview(name,style)}<Text style={S.label}>{ui("الاسم")}</Text>
    <TextInput style={S.input} value={name} maxLength={35} onChangeText={setDraft}/>
    {choices('لون الاسم','color',nameColors)}{choices('حجم الخط','fontSize',nameSizes)}{children}
    {status==='error'&&<Btn title={ui("أعد المحاولة")} onPress={()=>retry(n=>n+1)}/>}
    <Btn title={ui("حفظ الاسم والصورة")} disabled={status!=='ready'||!name.trim()} onPress={save}/></>;
}
function Btn({title,onPress,color=ORANGE,disabled=false}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[S.btn,{backgroundColor:disabled?theme.line:color},color===ORANGE&&S.compact]}>
    <Text style={[S.white,color===ORANGE&&!disabled&&S.orangeInk]}>{title}</Text>
  </TouchableOpacity>;
}
function Small({title,onPress,color=ORANGE,plain=false,textStyle}){
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[S.small,S.compact,{backgroundColor:plain?'transparent':color}]}>
    <Text style={[S.white,color===ORANGE&&S.orangeInk,textStyle]}>{title}</Text>
  </TouchableOpacity>;
}
function WindowControl({label,icon,onPress,style}){
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[S.roomMenuTrigger,style]}>
    <Text style={S.roomControlGlyph}>{icon}</Text>
  </TouchableOpacity>;
}




function insidePiNet(){
  return window.top!==window.self&&(document.referrer.startsWith('https://clipi5129.pinet.com/')||
    location.ancestorOrigins?.[0]==='https://clipi5129.pinet.com');
}
function openBroadcastOutsideFrame(url,needsCamera=false){
  const policy=document.permissionsPolicy||document.featurePolicy;
  if(!insidePiNet()||!/Pi\s*Browser/i.test(navigator.userAgent)||!policy?.allowsFeature||
    (policy.allowsFeature('microphone')&&(!needsCamera||policy.allowsFeature('camera')))||navigator.userActivation?.isActive===false)return false;
  try{
    window.top.location.href=url;
    return true;
  }catch{return false}
}

const AUDIO_GUEST_SEATS=8;

async function mediaRequest(path,body,signal){
  if(!MEDIA_CONFIGURED)throw new Error(ui("عنوان خدمة البث غير مضبوط"));
  const user=auth().currentUser;
  if(!user)throw new Error(ui("انتهت جلسة الدخول"));
  const assertCurrent=()=>{if(auth().currentUser?.uid!==user.uid)throw Error(ui("انتهت جلسة الدخول"))};
  const send=async payload=>{
    const idToken=await user.getIdToken();assertCurrent();
    return fetch(MEDIA_ENDPOINT+path,{
      method:'POST',signal,headers:{Authorization:'Bearer '+idToken,'Content-Type':'application/json'},
      body:JSON.stringify(payload),
    });
  };
  const response=await withFounderStepUp(send,body,assertCurrent,signal);
  assertCurrent();
  if(!response.ok){
    const data=await response.json().catch(()=>({}));
    if(data.code==='ACCOUNT_SUSPENDED')window.dispatchEvent(new CustomEvent('clipi-account-stopped',{detail:user.uid}));
    throw Object.assign(new Error(ui(data.error)||ui("تعذر الاتصال بخدمة البث (")+response.status+')'),{status:response.status,code:data.code});
  }
  return response.json();
}

function supportRequest(op,fields={}){
  return mediaRequest('/account-number',{...fields,op});
}
function audioSlot(person,ownerUid){
  if(!person)return null;
  if(person.seat===9||(person.uid===ownerUid&&person.seat===0))return 0;
  return person.seat>0&&person.seat<=8?person.seat:null;
}

function RoomMicrophones({room,people=[],participants=[],lockedSlots=[],allMicsLocked,micFree,onSeat,toggleMic,micOn,gameSeats}){
  const seatRefs=useRef([]);
  const seats=new Map();
  for(const person of people){
    const slot=audioSlot(person,room.ownerUid);
    if(slot!==null)seats.set(slot,person);
  }
  function renderMic(slot,compact=false){
    const person=seats.get(slot);
    const main=slot===0;
    const locked=lockedSlots.includes(slot)||allMicsLocked;
    const micName=main?ui('المايك الرئيسي'):ui('المايك');
    const caption=person?.name||(main?micName:locked?ui('مقفل'):'');
    const live=participants.find(p=>p.identity===person?.uid);
    const press=showMenu=>onSeat({slot,person,anchor:seatRefs.current[slot],micName,showMenu,
      toggleMic,micOn});
    return <TouchableOpacity key={slot} ref={node=>{seatRefs.current[slot]=node}}
      testID={'room-mic-'+slot} accessibilityRole="button" accessibilityLabel={micName+(person?' · '+person.name:locked?' · '+ui('مقفل'):micFree===false?' · '+ui('طلب مايك'):'')}
      style={compact?{alignItems:'center',minWidth:48,maxWidth:70,flexShrink:0}:main?S.hostSeat:S.seatItem} disabled={!onSeat} onPress={()=>press(false)} onLongPress={()=>press(true)}>
      <MicFace compact={compact} main={main} person={person} host={!!person&&person.uid===room.ownerUid}
        locked={locked} approvalOnly={micFree===false} speaking={!!live?.isSpeaking&&!!live?.isMicrophoneEnabled&&!person?.muted} micEnabled={!!live?.isMicrophoneEnabled&&!person?.muted}/>
      <Text selectable={!!person?.name} dataSet={person?.name?{clipiSelectable:'true'}:undefined} numberOfLines={1} style={[!compact&&main?S.hostSeatName:S.tiny,S.micCaption,compact&&{fontSize:10},!caption&&{opacity:0}]}>{caption||'\u00A0'}</Text>
    </TouchableOpacity>;
  }
  if(gameSeats){
    const outside=Array.from({length:AUDIO_GUEST_SEATS},(_,i)=>i+1).filter(slot=>
      !gameSeats.players.includes(seats.get(slot)?.uid)&&(seats.has(slot)||gameSeats.show));
    return <View style={{flexDirection:'row',alignItems:'center',minHeight:41,gap:3,paddingHorizontal:6}}>
      {!gameSeats.players.includes(room.ownerUid)&&renderMic(0,true)}
      <ScrollView horizontal style={{flex:1}} contentContainerStyle={{alignItems:'center',gap:3}}>
        {outside.map(slot=>renderMic(slot,true))}
      </ScrollView>
      <Small title={ui(gameSeats.show?'إخفاء المايكات الفارغة':'المايكات')} onPress={gameSeats.toggle}/>
    </View>;
  }
  return <>{renderMic(0)}<View style={S.seatGrid}>{Array.from({length:AUDIO_GUEST_SEATS},(_,i)=>renderMic(i+1))}</View></>;
}

function RoomCameraPreview({cameraPreview}){
  const player=useRef(null);
  useEffect(()=>{
    const video=player.current;
    let mounted=true;
    cameraPreview?.ready.then(track=>{
      if(!mounted||track?.mediaStreamTrack.readyState!=='live')return;
      video.srcObject=new MediaStream([track.mediaStreamTrack]);
      void video.play().catch(()=>{});
    });
    return ()=>{mounted=false;if(video)video.srcObject=null;};
  },[cameraPreview]);
  if(!cameraPreview)return null;
  return <video aria-hidden="true" ref={player} playsInline muted autoPlay
    style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',transform:'scaleX(-1)',pointerEvents:'none'}}/>;
}

function OpeningRoomStage({room,onBack,error,onRetry}){
  const audio=room.type==='audio';
    return <View testID="room-opening-stage" dataSet={{royalRoom:audio?'audio':'video'}} style={[S.room,{backgroundColor:'#0c2829'}]}>
      {audio&&<GoldFrame stage tone="audioRoom"/>}
      {!audio&&<RoomCameraPreview cameraPreview={room.cameraPreview}/>}
      <View style={S.roomTopRow}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('رجوع')} style={S.roomMenuTrigger} onPress={onBack}><Text style={[S.roomControlGlyph,!audio&&S.onVideo]}>✕</Text></TouchableOpacity>
        <Text numberOfLines={1} style={[S.roomName,!audio&&S.onVideo]}>{room.name}</Text>
      </View>
      {audio&&<RoomMicrophones room={room}/>}
      {!!error&&<View style={{alignItems:'center',gap:12}}><Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{error}</Text>{onRetry&&<Btn title={ui('إعادة المحاولة')} onPress={onRetry}/>}</View>}
    </View>;
}

function RoomMedia(props){
  return <RoomMediaSession {...props} runtime={loadRoomMediaRuntime()}/>;
}

function RoomMediaSession({musicControl,mutedSources,gameSeats,onConnectionChange,onGiftPacket,room,userId,canPublish,autoMic,promptMic,onMicIntent,guestMount,autoCamera,onCameraIntent,audio,blocked,guests,runtime,session,onSeat,lockedSlots,allMicsLocked,micFree,people,initialMedia,speakerMuted,registerPlayback,onMediaControls,resumeRevision}){
  const {AudioSession,LiveKitRoom,GiftPacketListener}=runtime;
  const [credentials,setCredentials]=useState(()=>initialMedia?.canPublish===canPublish?initialMedia:null);
  const firstToken=useRef(credentials);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const failures=useRef(0),retryPending=useRef(false);
  const reconnect=()=>{if(retryPending.current)return;retryPending.current=true;setCredentials(null);setError('');setAttempt(v=>v+1);};
  useEffect(()=>{retryPending.current=false;},[attempt]);
  const previousResume=useRef(resumeRevision);
  useEffect(()=>{
    if(previousResume.current===resumeRevision)return;
    previousResume.current=resumeRevision;
    if(error&&!document.hidden){failures.current=0;reconnect();}
  },[resumeRevision,error]);
  useEffect(()=>{
    if(!error)return;
    const retry=()=>{
      if(!retryPending.current&&!document.hidden&&navigator.onLine!==false){
        failures.current++;
        reconnect();
      }
    };
    const timer=failures.current<3?setTimeout(retry,[1000,2500,5000][failures.current]):null;
    window.addEventListener('online',retry);
    window.addEventListener('pageshow',retry);
    document.addEventListener('visibilitychange',retry);
    return()=>{
      clearTimeout(timer);
      window.removeEventListener('online',retry);
      window.removeEventListener('pageshow',retry);
      document.removeEventListener('visibilitychange',retry);
    };
  },[error,attempt]);
  useEffect(()=>{
    if(!MEDIA_CONFIGURED)return;
    const start=Promise.resolve().then(()=>AudioSession.startAudioSession());
    void start.catch(()=>setError(ui("تعذر بدء جلسة الصوت")));
    return()=>{void start.catch(()=>{}).then(()=>AudioSession.stopAudioSession()).catch(()=>{});};
  },[]);
  useEffect(()=>{
    if(!MEDIA_CONFIGURED)return;
    if(firstToken.current&&attempt===0){firstToken.current=null;return}
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),12000);
    (async()=>{
      if(auth().currentUser?.uid!==userId)throw new Error(ui("انتهت جلسة الدخول"));
      const result=await mediaRequest('/token',{roomId:room.id,session},controller.signal);
      if(typeof result.token!=='string'||!/^wss:\/\//i.test(result.serverUrl))throw new Error(ui("إعدادات البث غير صالحة"));
      if(active)setCredentials({...result,canPublish});
    })().catch(e=>{
      if(active)setError(e.name==='AbortError'?ui("انتهت مهلة الاتصال بالبث"):e.message);
    }).finally(()=>clearTimeout(timeout));
    return()=>{
      active=false;
      controller.abort();
      clearTimeout(timeout);
    };
  },[room.id,userId,attempt,canPublish]);
  useEffect(()=>{setError('');},[canPublish]);

  useEffect(()=>()=>onConnectionChange?.(false),[onConnectionChange]);
  const seats=audio?<RoomMicrophones {...{room,people,lockedSlots,allMicsLocked,micFree,onSeat,gameSeats}}/>:null;
  if(!MEDIA_CONFIGURED)return <Text style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{ui("عنوان خدمة البث غير مضبوط")}</Text>;
  if(error)return <>{seats}<View style={mediaStyles.notice}><Text style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{appText(error)}</Text><Small title={ui("إعادة الاتصال")} onPress={()=>{failures.current=0;reconnect()}}/></View></>;
  if(!credentials||credentials.canPublish!==canPublish)return audio?seats:<>
    {autoCamera&&<RoomCameraPreview cameraPreview={room.cameraPreview}/>}
    <Text accessibilityLiveRegion="polite" style={[mediaStyles.status,mediaStyles.videoStatus]}>{ui('جارٍ تجهيز اتصال البث…')}</Text>
  </>;
  return <LiveKitRoom serverUrl={credentials.serverUrl} token={credentials.token} connect audio={false} video={false} voice={audio} keepConnected backgroundListening={!canPublish} speakerMuted={speakerMuted} mutedSources={mutedSources} registerPlayback={registerPlayback}
    onConnected={()=>{failures.current=0;setError('');onConnectionChange?.(true)}}
    onError={()=>setError(ui("تعذر الاتصال بالبث"))}
    onDisconnected={()=>{onConnectionChange?.(false);setError(ui("انقطع اتصال البث"))}}>
    {GiftPacketListener&&onGiftPacket&&<GiftPacketListener onPacket={onGiftPacket}/>}
    <ConnectedMedia musicControl={musicControl} gameSeats={gameSeats} onMediaControls={onMediaControls} runtime={runtime} room={room} autoMic={autoMic} promptMic={promptMic} onMicIntent={onMicIntent} guestMount={guestMount} autoCamera={autoCamera} onCameraIntent={onCameraIntent} canPublish={canPublish} audio={audio} blocked={blocked} guests={guests} people={people} lockedSlots={lockedSlots} allMicsLocked={allMicsLocked} micFree={micFree} onSeat={onSeat}/>
  </LiveKitRoom>;
}

export function ConnectedMedia({musicControl,gameSeats,onMediaControls,room,canPublish,autoMic,promptMic,onMicIntent,guestMount,autoCamera,onCameraIntent,audio,blocked,guests,runtime,session,onSeat,lockedSlots,allMicsLocked,micFree,people}){
  const {VideoTrack,isTrackReference,useConnectionState,useLocalParticipant,useLocalParticipantPermissions,useParticipants,useTracks,ConnectionState,Track}=runtime;
  const state=useConnectionState();
  const {localParticipant,isMicrophoneEnabled,isCameraEnabled}=useLocalParticipant();
  const localSeat=people.find(p=>p.uid===localParticipant?.identity);
  const permissions=useLocalParticipantPermissions();
  const guestOnStage=!audio&&canPublish&&localParticipant.identity!==room.ownerUid;
  function denied(source){
    return guestOnStage&&permissions&&(!permissions.canPublish||
      !!permissions.canPublishSources?.length&&!permissions.canPublishSources.includes(Track.sourceToProto(source)));
  }
  const micLocked=!!localSeat?.videoMicLocked||!!denied(Track.Source.Microphone);
  const cameraLocked=!!localSeat?.videoCameraLocked||!!denied(Track.Source.Camera);
  const micAllowed=!localSeat?.muted&&!micLocked;
  const cameraAllowed=!cameraLocked;
  useEffect(()=>{
    if(micLocked&&isMicrophoneEnabled)void localParticipant.setMicrophoneEnabled(false).catch(()=>{});
    if(cameraLocked&&isCameraEnabled)void localParticipant.setCameraEnabled(false).catch(()=>{});
  },[localParticipant,micLocked,cameraLocked,isMicrophoneEnabled,isCameraEnabled]);
  const [keepMicrophone,setKeepMicrophone]=useState(null);
  const canKeepMicrophone=canPublish&&micAllowed&&state===ConnectionState.Connected;
  const [microphoneReady,retryMicrophone]=useCaptureRecovery({
    participant:localParticipant,source:Track.Source.Microphone,
    enabled:canKeepMicrophone&&isMicrophoneEnabled,
    shouldPublish:canKeepMicrophone&&keepMicrophone!==false&&(isMicrophoneEnabled||keepMicrophone),
    canRestore:keepMicrophone===true||isMicrophoneEnabled,publish:()=>localParticipant.setMicrophoneEnabled(true)
  });
  const tracks=useTracks([Track.Source.Camera],{onlySubscribed:true});
  const participants=useParticipants();
  useEffect(()=>{
    for(const person of participants){
      if(person!==localParticipant&&typeof person.setVolume==='function'){
        const volume=blocked.includes(person.identity)?0:1;
        person.setVolume(volume);
        person.setVolume(volume,Track.Source.ScreenShareAudio);
      }
    }
  },[participants,localParticipant,blocked,Track]);
  const guestCamera=tracks.find(track=>Object.prototype.hasOwnProperty.call(guests,track.participant.identity)&&!blocked.includes(track.participant.identity)
    &&!people.some(person=>person.uid===track.participant.identity&&person.videoCameraLocked)&&isTrackReference(track));
  const camera=blocked.includes(room.ownerUid)?null:tracks.find(track=>track.participant.identity===room.ownerUid&&isTrackReference(track));
  const [busy,setBusy]=useState(false);
  const [deviceIssue,setDeviceIssue]=useState(''),[micIssue,setMicIssue]=useState('');
  const pending=useRef(false);
  const cameraHandled=useRef(false),cameraStartup=useRef(null);
  const facing=useRef('user');
  const [keepCamera,setKeepCamera]=useState(false);
  const restoreCamera=!audio&&canPublish&&cameraAllowed&&autoCamera&&keepCamera&&!busy&&state===ConnectionState.Connected;
  useCaptureRecovery({participant:localParticipant,source:Track.Source.Camera,enabled:isCameraEnabled,
    shouldPublish:restoreCamera,canRestore:restoreCamera,
    publish:()=>localParticipant.setCameraEnabled(true,{facingMode:facing.current})
  });
  const changeCamera=useCallback(async enabled=>{
    if(audio||!canPublish||(enabled&&!cameraAllowed)||state!==ConnectionState.Connected||pending.current)return;
    cameraHandled.current=true;
    pending.current=true;
    setBusy(true);
    setDeviceIssue('');
    if(!enabled)setKeepCamera(false);
    onCameraIntent?.(enabled);
    const preview=enabled?room.cameraPreview:null;
    try{
      const track=preview?await preview.take():null;
      if(track){
        await localParticipant.publishTrack(track,{source:Track.Source.Camera});
        preview.published();
      }else await localParticipant.setCameraEnabled(enabled,enabled?{facingMode:facing.current}:undefined);
      if(enabled)setKeepCamera(true);
    }
    catch{
      preview?.stop();
      onCameraIntent?.(false);
      setDeviceIssue(ui('تعذّر فتح الكاميرا'));
    }finally{
      pending.current=false;
      setBusy(false);
    }
  },[audio,canPublish,state,ConnectionState.Connected,localParticipant,onCameraIntent,cameraAllowed,room.cameraPreview,Track]);
  useEffect(()=>{
    if(!autoCamera||audio||!canPublish||!cameraAllowed||state!==ConnectionState.Connected||isCameraEnabled||cameraHandled.current)return;
    const start=()=>{
      if(!document.hidden&&!cameraHandled.current&&!pending.current)cameraStartup.current=changeCamera(true);
    };
    start();
    document.addEventListener('visibilitychange',start);
    window.addEventListener('pageshow',start);
    return ()=>{document.removeEventListener('visibilitychange',start);window.removeEventListener('pageshow',start)};
  },[autoCamera,audio,canPublish,cameraAllowed,state,ConnectionState.Connected,isCameraEnabled,busy,changeCamera]);
  const micHandled=useRef(false);
  useEffect(()=>{
    if(!canPublish||!autoMic||!micAllowed||state!==ConnectionState.Connected||micHandled.current)return;
    let active=true;
    async function resumeGrantedMicrophone(){
      if(document.hidden||micHandled.current)return;
      if(!audio&&autoCamera&&cameraAllowed&&cameraStartup.current)await cameraStartup.current;
      if(!active||document.hidden||micHandled.current)return;
      if(!promptMic){
        let permission;
        try{permission=await navigator.permissions?.query({name:'microphone'})}catch{return}
        if(permission?.state!=='granted')return;
      }
      if(!active||document.hidden||micHandled.current||pending.current)return;
      micHandled.current=true;
      pending.current=true;setBusy(true);
      try{await localParticipant.setMicrophoneEnabled(true);if(active){setKeepMicrophone(true);onMicIntent?.(true)}}
      catch{if(active)setMicIssue(ui('تحقق من أذونات الميكروفون.'))}
      finally{pending.current=false;setBusy(false);}
    }
    const resume=()=>{void resumeGrantedMicrophone();};
    resume();
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pageshow',resume);
    return()=>{active=false;document.removeEventListener('visibilitychange',resume);window.removeEventListener('pageshow',resume)};
  },[audio,autoCamera,cameraAllowed,canPublish,autoMic,promptMic,micAllowed,state,localParticipant,onMicIntent,ConnectionState.Connected]);
  async function toggleMic(){
    if(!canPublish||!micAllowed||state!==ConnectionState.Connected||pending.current)return;
    micHandled.current=true;
    if(isMicrophoneEnabled&&!microphoneReady){await retryMicrophone();return;}
    pending.current=true;
    setBusy(true);
    setMicIssue('');
    try{
      const enable=!isMicrophoneEnabled;
      if(!enable)setKeepMicrophone(false);
      await localParticipant.setMicrophoneEnabled(enable);
      if(enable)setKeepMicrophone(true);
      onMicIntent?.(enable);
    }
    catch{setMicIssue(ui('تحقق من أذونات الميكروفون.'))}
    finally{
      pending.current=false;
      setBusy(false);
    }
  }
  useEffect(()=>{
    if(state!==ConnectionState.Connected||!localParticipant)return;
    if(!cameraAllowed&&isCameraEnabled)void localParticipant.setCameraEnabled(false).catch(()=>{});
    if(localSeat?.videoMicLocked&&isMicrophoneEnabled)void localParticipant.setMicrophoneEnabled(false).catch(()=>{});
  },[cameraAllowed,localSeat?.videoMicLocked,isCameraEnabled,isMicrophoneEnabled,state,localParticipant,ConnectionState.Connected]);
  async function switchCamera(){
    if(audio||pending.current||!canPublish||!isCameraEnabled)return;
    const track=localParticipant.getTrackPublication(Track.Source.Camera)?.track;
    if(!track?.restartTrack)return Alert.alert(ui('تعذّر تبديل الكاميرا'));
    pending.current=true;setBusy(true);
    try{
      const current=track.mediaStreamTrack?.getSettings?.().facingMode||facing.current;
      const next=current==='user'?'environment':'user';
      await track.restartTrack({facingMode:{exact:next}});
      facing.current=next;
    }catch{Alert.alert(ui('تعذّر تبديل الكاميرا'))}
    finally{pending.current=false;setBusy(false)}
  }
  const canControl=canPublish&&state===ConnectionState.Connected;
  const actions=useRef(null);
  actions.current={mic:toggleMic,camera:()=>changeCamera(!isCameraEnabled),flip:switchCamera};
  useEffect(()=>{
    if(!canControl)return;
    onMediaControls({micOn:microphoneReady,cameraOn:isCameraEnabled,busy,micLocked,cameraLocked,
      mic:()=>actions.current.mic(),camera:()=>actions.current.camera(),flip:()=>actions.current.flip()});
    return ()=>onMediaControls(null);
  },[onMediaControls,canControl,microphoneReady,isCameraEnabled,busy,micLocked,cameraLocked]);
  return <>
    {!audio&&musicControl&&room.ownerUid===localParticipant?.identity&&<LiveRoomMusic control={musicControl}
      participant={localParticipant} available={canControl&&micAllowed} trackSource={Track.Source.ScreenShareAudio}
      request={mediaRequest} getToken={()=>auth().currentUser.getIdToken()}/>}
    {!camera&&autoCamera&&<RoomCameraPreview cameraPreview={room.cameraPreview}/>}
    {!audio&&camera&&!blocked.includes(room.ownerUid)&&<VideoTrack trackRef={camera} style={StyleSheet.absoluteFillObject}/>}
    {!audio&&guestCamera&&guestMount&&createPortal(<VideoTrack trackRef={guestCamera} style={StyleSheet.absoluteFillObject}/>,guestMount)}
    {audio?<RoomMicrophones {...{room,people,participants,lockedSlots,allMicsLocked,micFree,onSeat}} gameSeats={gameSeats} micOn={microphoneReady} toggleMic={toggleMic}/>:
      state===ConnectionState.Connected&&!camera&&(!autoCamera||deviceIssue)&&<Text style={[mediaStyles.status,mediaStyles.videoStatus]}>{ui("كاميرا المضيف مغلقة")}</Text>}
    {!!micIssue&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{micIssue}</Text>}
    {!!deviceIssue&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{deviceIssue}</Text>}
  </>;
}

const mediaStyles=StyleSheet.create({
  status:{textAlign:'center',color:'#dbf4e8',padding:10},
  videoStatus:{marginTop:140,color:'#FFF',textShadowColor:'#10241D',textShadowOffset:{width:0,height:1},textShadowRadius:3},
  notice:{alignItems:'center'},
  requests:{maxHeight:110,backgroundColor:theme.paper},
});

function Room({room,helpCoverImage,onHelpCoverChange,inviteFriends,locale,onParticipantProfile,onVisitLive,onOpenMarket,userId,username,avatar,equipped,diamonds,onExit,onMinimize,onWallet,minimized,visitingProfile,onNotifications,notificationUnread}){
  const [chatVisible,setChatVisible]=useState(true);
  const [micStageHeight,setMicStageHeight]=useState(0);
  const {height:roomViewport}=useWindowDimensions();
  const audio=room.type==='audio';
  useEffect(()=>()=>room.cameraPreview?.stop(),[room.cameraPreview]);
  useEffect(()=>{if(minimized)room.cameraPreview?.stop();},[minimized,room.cameraPreview]);
  const [showAudioSeats,setShowAudioSeats]=useState(false);
  const [primaryConnected,setPrimaryConnected]=useState(false);

  const officialHelp=room.id===helpRoom.id;
  const [publicRoomNumber,setPublicRoomNumber]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    setPublicRoomNumber(null);
    mediaRequest('/account-number',{op:'roomNumber',room:room.id},controller.signal)
      .then(({number})=>{if(!controller.signal.aborted)setPublicRoomNumber(number)})
      .catch(()=>{if(!controller.signal.aborted)setPublicRoomNumber('')});
    return ()=>controller.abort();
  },[room.id,userId]);

  const isHost=!officialHelp&&room.ownerUid===userId;
  const canChangeRoomType=audio&&isHost;
  const [message,setMessage]=useState(''),[sending,setSending]=useState(false);
  const [messageSticker,setMessageSticker]=useState(null);
  const [messagePhoto,setMessagePhoto]=useState(null),[pickingPhoto,setPickingPhoto]=useState(false);
  const photoPickerLock=useRef(false);
  const [pin,setPin]=useState('');
  const [roomActionPending,setRoomActionPending]=useState(false);
  const updatingCover=useRef(false);
  async function editRoomCover(remove=false){
    if(!canEditCover||updatingCover.current)return;
    updatingCover.current=true;setRoomActionPending(true);
    try{
      const image=remove?null:await choosePhoto(720);
      if(!remove&&!image)return;
      const {cover}=await mediaRequest('/account-number',{op:'roomCover',room:room.id,image});
      if(officialHelp)onHelpCoverChange(cover);
      setRoomMenu(null);
    }catch(error){Alert.alert(appText('تعذّر حفظ غلاف البث'),uiError(error))}
    finally{updatingCover.current=false;setRoomActionPending(false)}
  }
  const roomActionLock=useRef(false);
  const [roomMenu,setRoomMenu]=useState(null);
  const [shareOpen,setShareOpen]=useState(false),[shareStatus,setShareStatus]=useState('');
  const shareInput=useRef(null);
  const inviteUrl=roomInvitationUrl(location.origin,room.id);
  const [closingRoom,setClosingRoom]=useState(false);
  const {speakerMuted,speakerOff,registerPlayback,unlockSpeakers,toggleSpeaker}=useRoomSpeakerControls();
  const [hostWantsCamera,setHostWantsCamera]=useState(true);
  const [mediaControls,setMediaControls]=useState(null);
  const [giftComments,setGiftComments]=useState([]);
  const [luckResult,setLuckResult]=useState(null);
  useEffect(()=>{
    if(!luckResult)return;
    const timer=setTimeout(()=>setLuckResult(current=>current?.nonce===luckResult.nonce?null:current),8000);
    return ()=>clearTimeout(timer);
  },[luckResult]);
  const [giftIssue,setGiftIssue]=useState('');
  const [repeatOffer,setRepeatOffer]=useState(null),[repeatBusy,setRepeatBusy]=useState(false),[repeatIssue,setRepeatIssue]=useState(''),[repeatNotice,setRepeatNotice]=useState('');
  const [repeatDockHeight,setRepeatDockHeight]=useState(0);
  const repeatRef=useRef(null),repeatGeneration=useRef(0),repeatLock=useRef(false),repeatLatest=useRef(null),repeatAlive=useRef(true),lastRepeatTap=useRef(0);
  function updateRepeat(offer){repeatRef.current=offer;setRepeatOffer(offer);}
  const dismissRepeat=useCallback(()=>{
    repeatGeneration.current++;repeatRef.current=null;setRepeatOffer(null);setRepeatIssue('');setRepeatNotice('');
  },[]);
  useEffect(()=>{if(!repeatNotice)return;const timer=setTimeout(()=>setRepeatNotice(''),4000);return()=>clearTimeout(timer)},[repeatNotice]);
  const expireRepeat=useCallback(offer=>{
    if(repeatRef.current===offer&&!repeatLock.current){repeatRef.current=null;setRepeatOffer(null);setRepeatIssue('');}
  },[]);
  useEffect(()=>{repeatAlive.current=true;return()=>{repeatAlive.current=false;repeatGeneration.current++;repeatRef.current=null}},[room.id,userId]);
  const paidNonce=useRef(null),giftSending=useRef(false);
  const [giftTarget,setGiftTarget]=useState(null);
  const [giftOpen,setGiftOpen]=useState(false),[keyboardOn,setKeyboardOn]=useState(false);
  const [practiceWheelOpen,setPracticeWheelOpen]=useState(false);
  const [arenaOpen,setArenaOpen]=useState(Boolean(room.arenaInviteRound));
  const arenaMenuEntryHandled=useRef(null);
  const roomRef=firestore().collection('rooms').doc(room.id);
  const [legacyChat,setLegacyChat]=useState([]);
  const [stagePanelVisible,setStagePanelVisible]=useState(false),[blocked,setBlocked]=useState([]);
  const chatRef=useRef(null),sendingRef=useRef(false),roomClosedRef=useRef(false),exitHandledRef=useRef(false),closingByHostRef=useRef(false);
  function exitRoomOnce(){if(!exitHandledRef.current){exitHandledRef.current=true;onExit()}}
  const [effects,setEffects]=useState([]);
  const eventCursor=useRef({});
  const played=useRef(new Set());
  function showGift(eventKey,gift,moral=false,event){
    if(!gift||played.current.has(eventKey))return;
    played.current.add(eventKey);
    if(played.current.size>256)played.current.delete(played.current.values().next().value);
    if(event){
      const afterId=membership.state?.chat?.at(-1)?.id??0;
      setGiftComments(rows=>[...rows.slice(-59),{key:eventKey,afterId,sender:event.sender,
        text:roomGiftLabel(event,gift,userId,ui)}]);
    }
    if(!minimized)setEffects(queue=>[...queue,{key:eventKey,gift,moral}]);
  }
  const fx=effects[0];
  const videoGiftRide=fx?.gift[5];
  const giftPacketHandler=useRef(null);
  giftPacketHandler.current=({from,payload})=>{
    if(from||!payload||payload.length>2048)return;
    try{
      const event=JSON.parse(new TextDecoder().decode(payload));
      const {sender,nonce,gift,scope,recipient}=event;
      if(scope!=='pi'||typeof sender!=='string'||typeof nonce!=='string'||typeof recipient!=='string'||blocked.includes(sender))return;
      showGift('giftEvents|'+sender+'|'+nonce,event.customGift??roomVideoGiftByName.get(gift),false,event);
    }catch{/* Polling continues to deliver confirmed events. */}
  };
  const onGiftPacket=useCallback(packet=>giftPacketHandler.current(packet),[]);
  function finishGift(){setEffects(queue=>queue.slice(1))}
  const entrance=useRoomEntrances(minimized,blocked);
  const membership=useRoomSession(room.id,isHost?(room.ownerName||username):username,equipped,entrance.add,reason=>{Alert.alert(ui("الغرفة"),uiError(reason));exitRoomOnce()},avatar,isHost?room.initialGame:null,minimized);
  const roomPhotoCache=useChatPhotoCache(room.id+'|'+membership.session,photoId=>membership.act('roomPhoto',{photoId}));
  const pk=useActivePk(membership.state?.pk);
  const mediaMinimized=minimized&&!visitingProfile;
  const split=!!pk&&primaryConnected&&!mediaMinimized;
  const pkHeight='54%';

  const audioTable=membership.state?.audioTable,roomGame=audioTable?.kind;
  const roomGameFinished=!!roomGame&&audioTable.game?.winner!=null;
  const roomGameVisible=audio&&!!roomGame&&!minimized&&!keyboardOn;
  const roomGameStage=roomGameVisible&&!roomGameFinished;
  useEffect(()=>{
    for(const [kind,moral] of [['giftEvents',false],['moralGiftEvents',true]]){
      const events=membership.state?.[kind];
      if(!Array.isArray(events))continue;
      const previous=eventCursor.current[kind];
      for(const event of events){
        if(previous!==undefined&&event.id>previous&&!blocked.includes(event.sender))
          showGift(kind+'|'+event.sender+'|'+event.nonce,event.customGift??roomVideoGiftByName.get(event.gift),moral,event);
      }
      eventCursor.current[kind]=Math.max(previous??0,...events.map(event=>event.id));
    }
  },[membership.state]);
  useEffect(()=>{if(minimized)setEffects([])},[minimized]);
  const paidBalance=membership.supportBalance;
  const lastGiftId=[membership.state?.giftEvents?.at(-1)?.id,membership.state?.moralGiftEvents?.at(-1)?.id].join(':');
  const hostSummary=useRoomHost(membership.act,!officialHelp&&!!membership.state&&!minimized,lastGiftId);
  const hostPhoto=isHost?avatar:hostSummary.avatar;
  const displayHostName=room.ownerName||room.host||hostSummary.profileName||'';
  useEffect(()=>{
    const token=room.arenaMenuEntryToken;
    if(!token||arenaMenuEntryHandled.current===token||!membership.state||minimized)return;
    arenaMenuEntryHandled.current=token;
    if(membership.state.arenaEnabled===true)setArenaOpen(true);
    else Alert.alert(ui('ساحة كليبي'),ui('هذه الغرفة لا تدعم ساحة كليبي الآن.'));
  },[room.arenaMenuEntryToken,membership.state,minimized]);
  const roster=membership.state?.people;
  const portraitAction=useRef(membership.act),portraitsInFlight=useRef(false);
  portraitAction.current=membership.act;
  const [micPortraits,setMicPortraits]=useState(()=>new Map());
  const micGuests=useMemo(()=>(roster||[]).filter(person=>audioSlot(person,room.ownerUid)!==null&&
    (person.uid!==userId||!avatar)&&(person.uid!==room.ownerUid||!hostPhoto)).map(person=>person.uid),[roster,room.ownerUid,userId,avatar,hostPhoto]);
  useEffect(()=>{
    const seats=new Set(micGuests);
    setMicPortraits(old=>{
      const visible=new Map([...old].filter(([uid])=>seats.has(uid)));
      return visible.size===old.size?old:visible;
    });
    if(!audio||minimized||portraitsInFlight.current)return;
    const missing=micGuests.filter(uid=>!micPortraits.has(uid));
    if(!missing.length)return;
    portraitsInFlight.current=true;
    portraitAction.current('micPortraits',{uids:missing}).then(({portraits})=>{
      if(!Array.isArray(portraits)||!portraits.length)return;
      setMicPortraits(old=>new Map([...old,...portraits.map(({uid,avatar})=>[uid,avatar])]));
    }).catch(()=>{}).finally(()=>{portraitsInFlight.current=false});
  },[audio,minimized,micGuests,micPortraits]);
  const people=useMemo(()=>(roster||[]).map(person=>{
    const portrait=(person.uid===userId&&avatar)||(person.uid===room.ownerUid&&hostPhoto)||micPortraits.get(person.uid);
    return portrait?{...person,avatar:portrait}:person;
  }),[roster,userId,avatar,room.ownerUid,hostPhoto,micPortraits]);
  const guests=useMemo(()=>Object.fromEntries(people.filter(p=>p.uid!==room.ownerUid&&p.seat>0).map(p=>[p.uid,p.name])),[people,room.ownerUid]);
  const self=people.find(p=>p.uid===userId);
  const onStage=audio?audioSlot(self,room.ownerUid)!==null:self?.seat>0;
  const isGuest=self?.seat>0&&!self?.muted;
  const videoCanPublish=isHost?(self?.seat??0)>=0:isGuest;
  const audioCanPublish=onStage&&!self?.muted;
  useStartInvites(!!(inviteFriends&&isHost&&(mediaControls?.micOn||mediaControls?.cameraOn)),membership.act);
  const micFree=membership.state?.micFree!==false;
  const canApprove=isHost||membership.state?.roomAdmin||membership.state?.appStaff;
  const canAssignAdmin=!officialHelp&&(isHost||membership.state?.appStaff);
  function confirmRoomBan(uid,name){
    Alert.alert(ui('حظر من الغرفة'),name+' · '+ui('سيُمنع من العودة حتى رفع الحظر.'),[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('حظر من الغرفة'),style:'destructive',onPress:()=>act('ban',{uid})}
    ]);
  }
  const canEditCover=isHost||(officialHelp&&membership.state?.appStaff);
  const canModerate=uid=>uid===room.ownerUid?!!membership.state?.appStaff:canApprove;
  const canManageRoomPresence=person=>!!person&&!person.removalProtected&&canModerate(person.uid);
  const canRemoveVoiceParticipant=person=>audio&&!!person&&(canManageRoomPresence(person)||person.founderRoomRemovalAllowed===1);
  const activeVideoGuest=!audio&&people.find(person=>person.uid!==room.ownerUid&&person.seat>0);
  const commentsLocked=!audio&&!!self?.videoCommentsLocked;
  function videoRoomActions(person){
    if(audio||!canApprove||!person||person.uid===userId||person.uid===room.ownerUid)return [];
    const uid=person.uid;
    return [
      {text:ui(person.videoCommentsLocked?'السماح بالتعليقات':'كتم التعليقات'),onPress:()=>act('videoCommentMute',{uid,locked:!person.videoCommentsLocked})},
      {text:ui('طرد وحظر من البث'),onPress:()=>Alert.alert(ui('طرد وحظر من البث'),person.name+' · '+ui('سيُمنع من العودة حتى رفع الحظر.'),[
        {text:ui('إلغاء'),style:'cancel'},{text:ui('طرد وحظر من البث'),style:'destructive',onPress:()=>act('ban',{uid})}
      ])}
    ];
  }
  function videoGuestActions(person){
    if(!person||audio||!canApprove)return [];
    const uid=person.uid;
    return [
      {text:ui(person.videoCameraLocked?'السماح بكاميرا الضيف':'إيقاف كاميرا الضيف'),onPress:()=>act('videoGuestControl',{uid,source:'camera',locked:!person.videoCameraLocked})},
      {text:ui(person.videoMicLocked?'السماح بميكروفون الضيف':'كتم ميكروفون الضيف'),onPress:()=>act('videoGuestControl',{uid,source:'mic',locked:!person.videoMicLocked})},
      {text:ui('إنهاء اتصال الضيف'),onPress:()=>Alert.alert(ui('إنهاء اتصال الضيف'),ui('سيبقى الضيف في البث كمشاهد.'),[
        {text:ui('إلغاء'),style:'cancel'},{text:ui('إنهاء اتصال الضيف'),style:'destructive',onPress:()=>act('videoGuestEnd',{uid})}
      ])}
    ];
  }
  const broadcast=broadcastWords(locale);
  const requests=people.filter(p=>p.waiting&&!blocked.includes(p.uid));
  const pendingRequestIds=JSON.stringify(canApprove?requests.map(person=>person.uid).sort():[]);
  const previousRequests=useRef(new Set());
  useEffect(()=>{
    const ids=JSON.parse(pendingRequestIds);
    if(ids.some(id=>!previousRequests.current.has(id)))setStagePanelVisible(true);
    previousRequests.current=new Set(ids);
  },[pendingRequestIds]);
  const requested=self?.waiting;
  const act=(op,extra)=>membership.act(op,extra).catch(e=>Alert.alert(ui("الغرفة"),uiError(e)));
  const [seatMenu,setSeatMenu]=useState(null);
  const roomSurface=useRef(null);
  const menuRequest=useRef(0);
  const seatMovePending=useRef(false);
  const menuPerson=seatMenu&&people.find(p=>audioSlot(p,room.ownerUid)===seatMenu.slot);
  const menuLocked=!!seatMenu&&!!membership.state?.lockedSlots?.includes(seatMenu.slot);
  useEffect(()=>{
    if(seatMenu&&menuPerson?.uid!==seatMenu.uid)setSeatMenu(null);
  },[seatMenu,menuPerson?.uid]);
  async function updateRoomSettings(settings, close=false){
    if(roomActionLock.current)return;
    roomActionLock.current=true;
    setRoomActionPending(true);
    try{
      await membership.act('settings',settings);
      if(close){setPin('');closeRoomMenu()}
    }catch(error){Alert.alert(ui("الغرفة"),uiError(error))}
    finally{roomActionLock.current=false;setRoomActionPending(false)}
  }
  function openGifts(uid){
    // Opening the gift box must not be blocked by a pending gift request.
    // The send handler already prevents duplicate submissions independently.
    Keyboard.dismiss();
    dismissRepeat();
    setGiftIssue('');
    setGiftTarget(uid&&(uid!==userId||isHost)?uid:null);
    setGiftOpen(true);
  }
  const giftPeople=people.filter(person=>!blocked.includes(person.uid))
    .map(person=>person.uid===userId?{...person,avatar}:person)
    .sort((a,b)=>Number(b.uid===room.ownerUid)-Number(a.uid===room.ownerUid));
  const defaultRecipient=room.ownerUid;
  const recipientUid=giftTarget||defaultRecipient;
  const selectedPerson=giftPeople.find(person=>person.uid===recipientUid);
  const recipientEditionAllowed=sameGiftEdition(userId,recipientUid);
  const recipientReady=giftOpen&&!minimized&&!!selectedPerson&&recipientEditionAllowed&&(recipientUid!==userId||isHost);
  const luckNonce=useRef(null);
  async function sendRoomGift(gift,moral,quantity=1,repeat=null){
    if(giftSending.current||(!repeat&&repeatLock.current))return false;
    if(roomClosedRef.current){setGiftIssue(ui("الغرفة مغلقة"));return}
    if(roomLuckGifts.includes(gift)||gift?.[4]==='هدايا الحظ'){
      if(repeat||!membership.state?.luckTest)return false;
      const key=JSON.stringify([room.id,'luck-test',gift[1]]);
      if(luckNonce.current?.key!==key)luckNonce.current={key,nonce:crypto.randomUUID()};
      const nonce=luckNonce.current.nonce;
      giftSending.current=true;
      setGiftIssue('');
      try{
        const receipt=await membership.act('luckGiftTest',{nonce,gift:gift[1],cost:gift[2]});
        if(receipt?.nonce!==nonce||receipt.gift!==gift[1]||receipt.cost!==gift[2]||
           !Number.isSafeInteger(receipt.multiplier)||receipt.multiplier<0||
           !Number.isSafeInteger(receipt.award)||receipt.award<0||receipt.award!==receipt.cost*receipt.multiplier||
           !Number.isSafeInteger(receipt.hostShare)||!Number.isSafeInteger(receipt.platformShare))
          throw Error(ui('تعذّر تأكيد الهدية. أعد المحاولة.'));
        const result={nonce:receipt.nonce,roomId:room.id,multiplier:receipt.multiplier,award:receipt.award,hostShare:receipt.hostShare,platformShare:receipt.platformShare};
        setLuckResult(result);
        luckNonce.current=null;
        setGiftOpen(false);
        const text=ui(gift[1])+' · '+ui('نتيجة تجريبية')+' ×'+receipt.multiplier+' · '+ui('المكافأة')+' '+fmt(receipt.award)+' 💎';
        const afterId=membership.state?.chat?.at(-1)?.id??0;
        setGiftComments(rows=>[...rows.slice(-59),{key:'luck:'+nonce,afterId,sender:userId,text,trialReceipt:result}]);
        showGift('luck-test|'+userId+'|'+nonce,gift);
      }catch(error){setGiftIssue(uiError(error));}
      finally{giftSending.current=false;}
      return;
    }
    const intendedRecipient=repeat?.recipientId??recipientUid;
    if(!sameGiftEdition(userId,intendedRecipient)){
      const reason=giftEditionMessage(locale);
      if(repeat){dismissRepeat();setRepeatNotice(reason);}else setGiftIssue(reason);
      return false;
    }
    if(repeat?!repeatMatchesContext(repeat,repeatLatest.current?.key)||repeatRef.current!==repeat||
      auth().currentUser?.uid!==userId||!repeatLatest.current?.canRepeat:!recipientReady){
      if(!repeat)setGiftIssue(ui("المستلم غير متاح"));
      return false;
    }
    setGiftIssue('');
    const targetUid=repeat?.recipientId??recipientUid;
    const targetName=repeat?.recipientName??selectedPerson.name;
    const cost=gift[2]*quantity;
    const generation=repeatGeneration.current,context={key:repeatLatest.current?.key,recipientId:targetUid,recipientName:targetName};
    paidNonce.current=nextGiftAttempt(paidNonce.current,room.id,targetUid,gift,moral,quantity);
    const nonce=paidNonce.current.nonce;
    giftSending.current=true;
    try{
      const receipt=await membership.act(moral?'moralGift':'paidGift',{recipient:targetUid,nonce,gift:gift[1],cost,quantity});
      if(!giftReceiptMatches(receipt,{nonce,recipientId:targetUid,gift:gift[1],cost,moral})){
        throw Error(ui("تعذّر تأكيد الهدية. أعد المحاولة."));
      }
      paidNonce.current=null;
      if(!repeatAlive.current||auth().currentUser?.uid!==userId)return true;
      if(generation===repeatGeneration.current)setGiftOpen(false);
      const effectKey=(moral?'moralGiftEvents':'giftEvents')+'|'+userId+'|'+nonce;
      showGift(effectKey,gift,moral,{sender:userId,senderName:username,recipient:targetUid,recipientName:targetName,quantity});
      if(generation===repeatGeneration.current&&context.key===repeatLatest.current?.key&&repeatLatest.current?.canArm){
        const waitForEffect=repeatEffectBlocks(gift);
        updateRepeat(makeRepeatGift(gift,quantity,moral,context,Date.now(),waitForEffect||repeatLatest.current.effectBlocked,waitForEffect?effectKey:null));setRepeatIssue('');
      }
      return true;
    }catch(error){
      const message=error.message==='Purchased diamonds insufficient or host offline'?ui("الرصيد غير كافٍ أو المستلم غادر الغرفة"):error.message;
      if(repeat){
        if([400,403,404,409,410,422].includes(error.status)){dismissRepeat();setRepeatNotice(message);}
        else if(repeatRef.current===repeat)setRepeatIssue(ui('تعذّر تأكيد الهدية. أعد المحاولة.'));
      }else setGiftIssue(message);
      return false;
    }finally{giftSending.current=false}
  }
  async function moveToMic(slot){
    if(seatMovePending.current)return;
    seatMovePending.current=true;
    try{await act('move',{slot})}finally{seatMovePending.current=false}
  }
  function onSeat({slot,person,anchor,micName,showMenu,toggleMic,micOn}){
    const request=++menuRequest.current;
    const locked=membership.state?.lockedSlots?.includes(slot)||(!canApprove&&membership.state?.locked);
    if(!person&&!locked&&!showMenu&&(canApprove||micFree)){
      if(!openBroadcastOutsideFrame(roomInvitationUrl(location.origin,room.id)))void moveToMic(slot);
      return;
    }
    // Measure the seat and the overlay in the same coordinate system on native and web.
    anchor?.measureInWindow((x,y,width,height)=>{
      roomSurface.current?.measureInWindow((rx,ry,rw,rh)=>{
        if(request!==menuRequest.current||!width||!rw)return;
        const center=x-rx+width/2;
        const top=y-ry+height+2;
        const menuWidth=Math.min(156,rw-8);
        const left=Math.max(4,Math.min(rw-menuWidth-4,center-menuWidth/2));
        setSeatMenu({slot,uid:person?.uid,micName,toggleMic,micOn,left,top,width:menuWidth,
          maxHeight:Math.max(1,rh-top-4),tip:center-left});
      });
    });
  }
  async function changeGame(kind){
    if(kind===roomGame){setRoomMenu(null);return;}
    const confirm=!!audioTable?.game&&audioTable.game.winner===null;
    if(confirm&&!window.confirm(ui('تغيير نوع الغرفة ينهي الجولة الحالية. متابعة؟')))return;
    try{await membership.act('audioMode',{kind,rev:audioTable?.rev||0,confirm});setRoomMenu(null);}
    catch(e){Alert.alert(ui('الغرفة'),uiError(e));}
  }
  function gameMic(person,{secured}){
    const slot=audioSlot(person,room.ownerUid);
    return <GamePlayerMic person={person} viewer={userId}
      host={person.uid===room.ownerUid} act={membership.act} micOn={mediaControls?.micOn} secured={secured}
      onPress={anchor=>onSeat({slot,person,anchor,micName:person.name,toggleMic:mediaControls?.mic,micOn:mediaControls?.micOn})}/>;
  }
  function requestGameMic(){
    const slot=Array.from({length:8},(_,i)=>i+1).find(n=>!membership.state.lockedSlots.includes(n)&&!people.some(p=>audioSlot(p,room.ownerUid)===n));
    if(!slot){setShowAudioSeats(true);return;}
    if(canApprove||(micFree&&!membership.state.locked))moveToMic(slot);
    else act('request',{slot,permissionOnly:true});
  }
  const canVisitParticipant=person=>!!person?.uid&&!blocked.includes(person.uid);
  function visitParticipant(person){
    if(!canVisitParticipant(person))return;
    setSeatMenu(null);
    setMessageMenu(null);
    closeRoomMenu();
    onParticipantProfile(person);
  }
  function openParticipantMenu(person){
    if(!canVisitParticipant(person))return;
    closeRoomMenu();
    setMessageMenu({title:person.name,options:[{text:ui('زيارة الحساب'),onPress:()=>visitParticipant(person)}]});
  }
  function micOptions(){
    const {slot,uid}=seatMenu;
    const options=[];
    if(canVisitParticipant(menuPerson))options.push({text:ui('زيارة الحساب'),onPress:()=>visitParticipant(menuPerson)});
    if(!uid&&!menuLocked&&(canApprove||(micFree&&!membership.state.locked))){
      options.push({text:ui('صعود'),onPress:()=>moveToMic(slot)});
    }else if(!uid&&!menuLocked&&!onStage&&!isHost){
      options.push({text:requested?ui('إلغاء الطلب'):broadcast.ask,onPress:()=>act(requested?'cancel':'request',{slot,permissionOnly:true})});
    }
    if(uid===userId){
      options.push({text:seatMenu.micOn?ui('كتم'):ui('تشغيل المايك'),disabled:!!self?.muted||!seatMenu.toggleMic,onPress:seatMenu.toggleMic},
        {text:ui('إنزال'),onPress:()=>act('stepDown')});
    }else if(uid&&uid!==userId&&menuPerson&&(canManageRoomPresence(menuPerson)||canRemoveVoiceParticipant(menuPerson))){
      if(canManageRoomPresence(menuPerson))options.push({text:menuPerson?.muted?ui('إلغاء الكتم'):ui('كتم'),onPress:()=>act(menuPerson?.muted?'unmute':'mute',{uid})});
      options.push({text:ui('إنزال'),onPress:()=>act('demote',{uid})},
        {text:ui('طرد'),onPress:()=>act('eject',{uid})});
      if(uid!==room.ownerUid&&canManageRoomPresence(menuPerson))options.push({text:ui('حظر من الغرفة'),onPress:()=>confirmRoomBan(uid,menuPerson?.name||uid)});
    }
    options.push({text:ui('إرسال هدية'),onPress:()=>openGifts(uid===userId&&!isHost?null:uid)});
    if(canApprove){
      if(!uid&&!menuLocked){
        for(const person of requests)options.push({text:ui('صعود')+' · '+person.name,key:person.uid,
          onPress:()=>act('approve',{uid:person.uid,slot})});
      }
      if(!uid||uid!==room.ownerUid||isHost||membership.state.appStaff)options.push({text:menuLocked?ui('فتح المايك'):ui('قفل المايك'),onPress:()=>act('slot',{slot,locked:!menuLocked})});
    }
    if(uid&&uid!==userId){
      options.push({text:ui('إبلاغ عن مشارك'),onPress:()=>startReport('participant',JSON.stringify([room.id,uid]))});
      if(!blocked.includes(uid))options.push({text:ui('حظر المستخدم'),onPress:()=>blockUser(uid)});
    }
    return options;
  }
  useEffect(()=>{
    const unsub=officialHelp?()=>{}:roomRef.onSnapshot(d=>{
      roomClosedRef.current=!d.exists||d.data()?.status==='closed';
      if(roomClosedRef.current)exitRoomOnce();
    });
    const blockedSub=firestore().collection('users').doc(userId).collection('blocked').onSnapshot(snapshot=>{
      const ids=snapshot.docs.map(row=>row.id);setBlocked(ids);
      if(!officialHelp&&ids.includes(room.ownerUid))exitRoomOnce();
    });
    return()=>{unsub();blockedSub()};
  },[room.id,userId]);
  const admitted=Boolean(membership.state);
  useEffect(()=>{
    if(!admitted||officialHelp)return;
    return roomRef.collection('messages').orderBy('createdAt','asc').limitToLast(50).onSnapshot(snapshot=>{
      setLegacyChat(snapshot.docs.map(d=>({...d.data(),id:d.id,legacy:true})));
    },()=>{});
  },[room.id,admitted]);
  const [videoMicWanted,setVideoMicWanted]=useState(true);
  const [audioMicWanted,setAudioMicWanted]=useState(null);
  const [guestMount,setGuestMount]=useState(null);
  const musicControl=useRef(null);
  const [mutedSources,setMutedSources]=useState([]);
  const guestId=Object.keys(guests)[0];
  function sourceButton(uid,host){
    return <VideoSourceButton host={host} muted={mutedSources.includes(uid)} onClick={()=>{
      if(!speakerMuted&&mutedSources.includes(uid))unlockSpeakers();
      setMutedSources(old=>old.includes(uid)?old.filter(id=>id!==uid):[...old,uid]);
    }}/>;
  }
  useEffect(()=>{if(!isHost&&self&&!onStage&&videoMicWanted!==false)setVideoMicWanted(true)},[isHost,onStage,!!self,videoMicWanted]);
  useEffect(()=>{if(self&&!onStage&&audioMicWanted!==false)setAudioMicWanted(null)},[onStage,!!self,audioMicWanted]);
  const [callChooserOpen,setCallChooserOpen]=useState(!!room.offerHostCall);
  const [guestCallMode,setGuestCallMode]=useState(null);
  const [guestWantsCamera,setGuestWantsCamera]=useState(null);
  useEffect(()=>{
    if(self&&!requested&&!onStage){setGuestCallMode(null);setGuestWantsCamera(wanted=>wanted===false?false:null)}
  },[requested,onStage,!!self]);
  async function requestHostCall(mode){
    setGuestCallMode(mode);setGuestWantsCamera(mode==='video');
    try{await membership.act('request',{callMode:mode})}
    catch(error){setGuestCallMode(null);setGuestWantsCamera(null);throw error}
  }
  function stagePanel(){
    if(isHost||onStage||pk)return null;
    const label=requested?ui('إلغاء الطلب'):audio?ui('طلب مايك'):ui('طلب مقعد');
    return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{selected:!!requested}} style={S.joinButton} onPress={()=>{
        void act(requested?'cancel':'request');
      }}>
      <Text aria-hidden={true} style={{fontSize:21,color:'#fff'}}>{requested?'⌛':audio?'🎙️':'🙋'}</Text>
    </TouchableOpacity>;
  }
  const [filterDraft,setFilterDraft]=useState('');
  const [messageMenu,setMessageMenu]=useState(null);
  const [report,setReport]=useState(null);
  const [helpText,setHelpText]=useState('');
  const submittingReport=useRef(false);
  function startReport(kind,subject){
    setHelpText('');
    setSeatMenu(null);setMessageMenu(null);setRoomMenu(null);
    setReport({kind,subject,id:crypto.randomUUID()});
  }
  async function sendReport(reason){
    if(!report||submittingReport.current)return;
    submittingReport.current=true;
    try{
      const result=await supportRequest('caseCreate',{...report,detail:reason});
      setReport(null);Alert.alert(ui(report.kind==='help'?'تم إرسال طلب المساعدة':'تم إرسال البلاغ'),ui('رقم الطلب')+' · '+result.id);
    }catch(error){Alert.alert(ui('تعذر الإبلاغ'),uiError(error))}
    finally{submittingReport.current=false}
  }
  async function blockUser(uid){
    try{
      await mediaRequest('/account-number',{op:'dmBlock',peer:uid,blocked:true});
      await firestore().collection('users').doc(userId).collection('blocked').doc(uid).set({createdAt:firestore.FieldValue.serverTimestamp()});
      Alert.alert(ui('تم الحظر'));
    }catch(error){Alert.alert(ui('تعذر الحظر'),uiError(error))}
  }
  function moderateMessage(m){
    if(!m?.id||!userId)return;
    const own=m.userUid===userId;
    const options=[];
    if(typeof m.text==='string'&&m.text.trim())options.push({text:ui('نسخ الرسالة'),onPress:async()=>{
      if(!await copySelectedContent(navigator,document,m.text))Alert.alert(ui('تعذّر نسخ الرسالة'));
    }});
    if(typeof m.userName==='string'&&m.userName.trim())options.push({text:ui('نسخ الاسم'),onPress:async()=>{
      if(!await copySelectedContent(navigator,document,m.userName))Alert.alert(ui('تعذّر إتمام العملية. حاول مجددًا.'));
    }});
    if(canApprove&&!m.legacy&&(m.userUid!==room.ownerUid||isHost||membership.state.appStaff)){
      const pinned=membership.state?.pinned?.id===m.id;
      options.push({text:pinned?ui('إلغاء التثبيت'):ui('تثبيت الرسالة'),onPress:()=>act('pinMessage',{id:pinned?null:m.id})});
    }
    if(own||isHost||(!m.legacy&&canModerate(m.userUid)))options.push({text:ui('حذف الرسالة'),onPress:()=>Alert.alert(ui('حذف الرسالة'),ui('هل تريد حذف هذه الرسالة للجميع؟'),[
      {text:ui('إلغاء'),style:'cancel'},{text:ui('حذف'),style:'destructive',onPress:async()=>{
        try{if(m.legacy)await roomRef.collection('messages').doc(m.id).delete();else await membership.act('deleteMessage',{id:m.id})}
        catch(e){Alert.alert(ui('تعذر حذف الرسالة'),uiError(e))}
      }}])});
    if(m.userUid&&!own){
      const participant=people.find(person=>person.uid===m.userUid);
      options.push(...videoRoomActions(participant));
      options.push({text:ui('إبلاغ'),onPress:()=>startReport('message',JSON.stringify([room.id,m.userUid,String(m.id),m.legacy?'firestore':'room']))});
      options.push({text:ui('حظر المستخدم'),onPress:()=>blockUser(m.userUid)});
    }
    if(options.length)setMessageMenu({title:m.userName,options});
  }
  useEffect(()=>{
    const s=Keyboard.addListener('keyboardDidShow',()=>setKeyboardOn(true));
    const h=Keyboard.addListener('keyboardDidHide',()=>setKeyboardOn(false));
    return ()=>{s.remove();h.remove()};
  },[]);
  async function attachRoomPhoto(event){
    const picker=event.currentTarget,file=picker.files?.[0];
    if(!file)return;
    if(photoPickerLock.current||sendingRef.current||commentsLocked||roomClosedRef.current)return;
    photoPickerLock.current=true;setPickingPhoto(true);
    try{const selected=await encodeChatPhoto(file);if(selected&&!roomClosedRef.current)setMessagePhoto(selected);}
    catch(e){Alert.alert(ui('تعذّر إرسال الصورة'),uiError(e));}
    finally{picker.value='';photoPickerLock.current=false;setPickingPhoto(false);}
  }
  async function sendMessage(quick=null){
    const direct=!!quick&&Object.hasOwn(quick,"text")&&Object.hasOwn(quick,"stickerId");
    const text=direct?quick.text:message.trim(),photo=direct?null:messagePhoto,stickerId=direct?quick.stickerId:messageSticker;
    if((!text&&!photo&&!stickerId)||!userId||!room?.id||sendingRef.current||photoPickerLock.current||commentsLocked)return;
    if(roomClosedRef.current)return Alert.alert(ui("الغرفة مغلقة"),ui("لا يمكن إرسال رسائل بعد إغلاق الغرفة"));
    if(text.length>500)return Alert.alert(ui("الرسالة طويلة"),ui("الحد الأقصى 500 حرف"));
    sendingRef.current=true;
    setSending(true);
    try{
      await membership.act('message',{text,...(photo?{photo}:{}),...(stickerId?{stickerId}:{})});
      // Do not erase edits typed while the network request was in flight.
      if(!direct){setMessage(current=>current.trim()===text?'':current);
      setMessagePhoto(current=>current===photo?null:current);
      setMessageSticker(current=>current===stickerId?null:current);}
      setTimeout(()=>chatRef.current?.scrollToEnd?.({animated:true}),40);
    }catch(e){Alert.alert(ui("تعذر إرسال الرسالة"),uiError(e))}
    finally{sendingRef.current=false;setSending(false)}
  }
  async function closeHostedRoom(){
    if(!isHost||!room?.id||closingRoom)return;
    setClosingRoom(true);
    closingByHostRef.current=true;
    try{
      await firestore().collection('rooms').doc(room.id).update({status:'closed'});
          if(MEDIA_CONFIGURED)void mediaRequest('/close-room',{roomId:room.id,session:membership.session}).catch(()=>Alert.alert(ui("تعذر إنهاء بث الغرفة على الخادم")));
      setRoomMenu(null);
      exitRoomOnce();
    }catch(e){closingByHostRef.current=false;Alert.alert(ui("تعذر إغلاق الغرفة"),uiError(e))}
    finally{setClosingRoom(false)}
  }
  function confirmCloseHostedRoom(){
    if(!isHost)return;
    Alert.alert(ui("إغلاق الغرفة للجميع"),ui("سيتم إغلاق الغرفة ولن يتمكن المشاركون من إرسال رسائل جديدة."),[
      {text:ui("إلغاء"),style:'cancel'},
      {text:ui("إغلاق الغرفة"),style:'destructive',onPress:closeHostedRoom}
    ]);
  }
  function closeRoomMenu(){
    Keyboard.dismiss();
    setPin('');
    setRoomMenu(null);
  }
  function goBackFromRoomMenu(){
    if(roomMenu==='cover'||roomMenu==='themes'||roomMenu==='filter'||roomMenu==='people'||roomMenu==='guest'||roomMenu==='friends'||roomMenu==='roomGames'||roomMenu==='admins'||roomMenu==='bans')setRoomMenu('settings');
    else closeRoomMenu();
  }

  const roomSettingsSubmenu=['themes','filter','people','guest','bans','friends','roomGames','admins'].includes(roomMenu);
  const micLocked=!!self?.videoMicLocked||!!mediaControls?.micLocked;
  const cameraLocked=!!self?.videoCameraLocked||!!mediaControls?.cameraLocked;
  const repeatContextInput={roomId:room.id,ownerUid:room.ownerUid,userId,session:membership.session,recipientId:recipientUid,roomType:room.type,resumeRevision:membership.resumeRevision};
  const repeatKey=recipientEditionAllowed&&!blocked.includes(recipientUid)?repeatContextKey({...repeatContextInput,state:membership.state}):null;
  const repeatModal=!!(roomMenu||shareOpen||practiceWheelOpen||arenaOpen||seatMenu||messageMenu||report||callChooserOpen||stagePanelVisible);
  const canArmRepeat=!!repeatKey&&!minimized&&!visitingProfile&&!keyboardOn&&!repeatModal&&!roomGameStage&&!membership.pinRequired&&!membership.joining&&!roomClosedRef.current&&!closingRoom&&!document.hidden;
    const repeatEffectBlocked=repeatEffectBlocks(fx?.gift)||!!entrance.current;
  const repeatSafeUI=!!repeatDockHeight&&roomViewport-repeatDockHeight>=145&&!repeatEffectBlocked;
  repeatLatest.current={key:repeatKey,canArm:canArmRepeat,canRepeat:canArmRepeat&&!giftOpen&&repeatSafeUI,contextInput:repeatContextInput,effectBlocked:repeatEffectBlocked||!repeatSafeUI};
  useEffect(()=>{
    if(!canArmRepeat||giftOpen||repeatRef.current&&repeatRef.current.contextKey!==repeatKey)dismissRepeat();
  },[canArmRepeat,giftOpen,repeatKey,dismissRepeat]);
  useEffect(()=>{
    if(!repeatOffer||repeatOffer.expiresAt!=null||repeatRef.current!==repeatOffer)return;
    if(repeatOffer.contextKey!==repeatKey||!canArmRepeat||giftOpen){dismissRepeat();return;}
    const remaining=repeatOffer.pendingUntil-Date.now();
    if(remaining<=0){expireRepeat(repeatOffer);return;}
    if(repeatSafeUI&&(!repeatOffer.waitEffect||!effects.some(effect=>effect.key===repeatOffer.waitEffect))){
      updateRepeat(activateRepeatGift(repeatOffer,repeatKey));return;
    }
    const timeout=setTimeout(()=>expireRepeat(repeatOffer),remaining);
    return()=>clearTimeout(timeout);
  },[repeatOffer,repeatKey,canArmRepeat,giftOpen,repeatSafeUI,effects,expireRepeat,dismissRepeat]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden)dismissRepeat()};
    document.addEventListener('visibilitychange',hide);
    return()=>document.removeEventListener('visibilitychange',hide);
  },[dismissRepeat]);
  async function repeatNormalGift(offer){
    if(repeatLock.current||giftSending.current||Date.now()-lastRepeatTap.current<350||repeatRef.current!==offer||
      !repeatLatest.current?.canRepeat||!repeatMatchesContext(offer,repeatLatest.current.key)||
      auth().currentUser?.uid!==userId)return;
    lastRepeatTap.current=Date.now();offer={...offer,expiresAt:Date.now()+repeatGiftDuration};updateRepeat(offer);repeatLock.current=true;setRepeatBusy(true);setRepeatIssue('');
    const generation=repeatGeneration.current;
    const stillValid=()=>repeatAlive.current&&generation===repeatGeneration.current&&repeatRef.current===offer&&
      auth().currentUser?.uid===userId&&repeatLatest.current?.canRepeat&&repeatMatchesContext(offer,repeatLatest.current.key);
    try{
      const plan=await preflightRepeatGift(offer,{stillValid,readRoom:()=>membership.act('poll'),
        readCatalog:()=>mediaRequest('/account-number',{op:'customGiftList'},AbortSignal.timeout(7000)),
        contextInput:()=>repeatLatest.current.contextInput,baseGifts:roomVideoGifts});
      if(!stillValid()||plan.cancelled)return;
      if(plan.stale){
        dismissRepeat();setRepeatNotice(ui('الرصيد أو الهدية أو المستلم تغيّر. افتح صندوق الهدايا مجددًا.'));return;
      }
      await sendRoomGift(plan.gift,offer.moral,offer.quantity,offer);
    }catch(error){
      if(stillValid()){
        if([403,404,410].includes(error.status)){dismissRepeat();return;}
        setRepeatIssue(ui('تعذّر تأكيد الهدية. أعد المحاولة.'));
      }
    }finally{
      repeatLock.current=false;
      if(repeatAlive.current){
        setRepeatBusy(false);
        if(repeatRef.current===offer&&!repeatMatchesContext(offer,repeatLatest.current?.key))expireRepeat(offer);
      }
    }
  }

  const micOption=mediaControls&&<RoomOption title={ui(micLocked?'المضيف كتم الميكروفون':mediaControls.micOn?'كتم الميكروفون':'تشغيل الميكروفون')}
    disabled={mediaControls.busy||!!self?.muted||micLocked} onPress={mediaControls.mic}/>;
  const minimizeOption=<RoomOption title={ui("تصغير الغرفة")} onPress={()=>{closeRoomMenu();onMinimize()}}/>;
  const roomSettings=<Modal visible={roomMenu!==null&&!minimized} transparent animationType="fade" onRequestClose={goBackFromRoomMenu}>
    {roomMenu==='terms'||roomMenu==='privacy'
      ?<PolicySheet key={roomMenu} page={roomMenu} endpoint={MEDIA_ENDPOINT} onClose={goBackFromRoomMenu}/>
      :<View style={S.roomMenuOverlay}>
      <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={closeRoomMenu}/>
      <KeyboardAvoidingView style={S.roomMenuPanel} behavior={Platform.OS==='ios'?'padding':undefined}>
        <View style={S.hostSettingsHeading}>
          <Text style={S.title}>{roomMenu==='callRequests'?ui('طلبات الاتصال'):roomMenu==='guest'?ui('إدارة الضيف'):roomMenu==='bans'?ui('المحظورون من الغرفة'):roomMenu==='liveGames'?ui('ألعاب الغرفة'):roomMenu==='roomGames'?appText('نوع الغرفة'):roomMenu==='cover'?appText('غلاف البث'):roomMenu==='admins'?appText('أدمن الغرفة'):roomMenu==='friends'?broadcast.invite:roomMenu==='filter'?ui('الكلمات المحظورة'):roomMenu==='people'?ui('المشاركون'):roomMenu==='themes'?ui("ثيمات الغرفة"):ui("إعدادات الغرفة")}</Text>
          <WindowControl icon={roomSettingsSubmenu?'‹':'×'} label={roomSettingsSubmenu?ui("رجوع"):ui("إغلاق")} onPress={goBackFromRoomMenu}/>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.roomMenuItems}>
          {roomMenu==='callRequests'&&!pk?<>
            {(!canApprove||!requests.length)&&<Text style={S.muted}>{ui('لا توجد طلبات اتصال')}</Text>}
            {canApprove&&requests.map(item=><View key={item.uid} style={S.seatRequest}>
              <Text numberOfLines={2} style={[S.white,{flex:1}]}><Text selectable dataSet={{clipiSelectable:'true'}}>{item.name}</Text>{item.callMode?' · '+ui(item.callMode==='video'?'صوت وكاميرا':'صوت فقط'):''}</Text>
              <Small title={ui('قبول')} onPress={()=>act('approve',{uid:item.uid})}/>
              <Small title={ui('رفض')} onPress={()=>act('reject',{uid:item.uid})}/>
            </View>)}
          </>:roomMenu==='liveGames'?<View testID="room-games-menu">
            {membership.state?.arenaEnabled&&<RoomOption title={'🎮 '+ui('ساحة كليبي')} onPress={()=>{closeRoomMenu();setArenaOpen(true)}}/>}
            {membership.state?.arenaEnabled&&<Text style={S.muted}>{ui('افتح الساحة داخل البث دون إيقافه.')}</Text>}
            {audio&&roomGame&&<RoomOption title={ui('العودة إلى لعبة الطاولة الحالية')} onPress={closeRoomMenu}/>}
            {canChangeRoomType&&<RoomGamePicker kind={roomGame} choose={changeGame}/>}
            {audio&&!officialHelp&&<RoomOption title={ui('عجلة الفواكه التدريبية')} onPress={()=>{closeRoomMenu();setPracticeWheelOpen(true)}}/>}
          </View>:roomMenu==='roomGames'&&canChangeRoomType?<RoomGamePicker kind={roomGame} choose={changeGame}/>:roomMenu==='guest'&&!audio&&canApprove?<View>
            {activeVideoGuest&&<Text selectable dataSet={{clipiSelectable:'true'}} style={S.white}>{activeVideoGuest.name}</Text>}
            {videoGuestActions(activeVideoGuest).map(option=><RoomOption key={option.text} title={option.text} onPress={option.onPress}/>)}
            {!activeVideoGuest&&<Text style={S.white}>{ui('المشارك غير متاح')}</Text>}
          </View>:roomMenu==='bans'&&canApprove?<RoomBans act={membership.act}/>:roomMenu==='admins'&&canAssignAdmin?<RoomAdmins act={membership.act}/>:roomMenu==='friends'&&canApprove?<FriendPicker act={membership.act} locale={locale}/>:roomMenu==='cover'&&canEditCover?<>
            <RoomOption title={appText('اختيار غلاف البث')} disabled={roomActionPending} onPress={()=>editRoomCover()}/>
            <RoomOption title={appText('إزالة الغلاف')} disabled={roomActionPending} onPress={()=>editRoomCover(true)}/>
          </>:roomMenu==='filter'&&canApprove?<>
            <TextInput style={[S.input,{width:'100%'}]} multiline maxLength={820} value={filterDraft} onChangeText={setFilterDraft}
              accessibilityLabel={ui('الكلمات المحظورة')} placeholder={ui('اكتب كل كلمة في سطر')}/>
            <RoomOption title={ui('حفظ')} disabled={roomActionPending} onPress={()=>updateRoomSettings({words:filterDraft.split(/[,،\n]/).map(v=>v.trim()).filter(Boolean)},true)}/>
          </>:roomMenu==='people'?<>
            {people.map(p=><View key={p.uid} style={{width:'100%',paddingVertical:6}}>
              {canVisitParticipant(p)?<RoomParticipantButton person={p} own={p.uid===userId} onPress={openParticipantMenu}/>:<Text selectable dataSet={{clipiSelectable:'true'}} style={S.white}>{p.name}</Text>}
              {membership.state?.platformSupervisor&&p.uid!==userId&&<LiveSupervision uid={p.uid} request={membership.act} newId={()=>crypto.randomUUID()}/>}
              {p.uid!==userId&&<View style={S.row}><Small plain title={ui('إبلاغ')} onPress={()=>startReport('participant',JSON.stringify([room.id,p.uid]))}/>
                {audio&&canRemoveVoiceParticipant(p)&&<>{canManageRoomPresence(p)&&<Small plain title={p.muted?ui('إلغاء الكتم'):ui('كتم')} onPress={()=>act(p.muted?'unmute':'mute',{uid:p.uid})}/>}
                  {(p.uid===room.ownerUid?p.seat>=0:p.seat>0)&&<Small plain title={ui('إنزال')} onPress={()=>act('demote',{uid:p.uid})}/>}
                  <Small plain title={ui('طرد')} onPress={()=>act('eject',{uid:p.uid})}/>
                  {p.uid!==room.ownerUid&&canManageRoomPresence(p)&&<Small plain title={ui('حظر من الغرفة')} onPress={()=>confirmRoomBan(p.uid,p.name)}/>}</>}
                {!audio&&p.seat>0&&p.uid!==room.ownerUid&&canApprove&&<Small plain title={ui('إدارة الضيف')} onPress={()=>setRoomMenu('guest')}/>}
                {videoRoomActions(p).map(option=><Small key={option.text} plain title={option.text} onPress={option.onPress}/>)}
                {!blocked.includes(p.uid)&&<Small plain title={ui('حظر المستخدم')} onPress={()=>blockUser(p.uid)}/>}</View>}
            </View>)}
          </>:roomMenu==='themes'&&canApprove?<>
            {[['default',ui("الأصلي")],['palace',ui("القصر الملكي")],['aurora',ui("الشفق القطبي")],['dunes',ui("كثبان القمر")]].map(([theme,label])=>
              <RoomOption key={theme} title={(membership.state?.theme===theme?'✓ ':'')+label} onPress={()=>act('settings',{theme})}/>)}
            <RoomOption title={ui("اختيار خلفية من الاستوديو")} onPress={async()=>{
              try{const image=await choosePhoto(1000);if(image)await membership.act('settings',{theme:'upload',image})}
              catch(e){Alert.alert(ui("ثيم الغرفة"),uiError(e))}
            }}/>
          </>:<>
            {!audio&&<>
              {minimizeOption}
              {isHost&&mediaControls&&!self?.muted&&!self?.videoMicLocked&&<RoomOption title={ui('مكتبة الأغاني')} onPress={()=>{closeRoomMenu();musicControl.current?.()}}/>}
              {micOption}
              {mediaControls&&<RoomOption title={ui(cameraLocked?'المضيف أوقف الكاميرا':mediaControls.cameraOn?'إغلاق الكاميرا':'تشغيل الكاميرا')}
                disabled={mediaControls.busy||cameraLocked} onPress={mediaControls.camera}/>}
              {mediaControls?.cameraOn&&<RoomOption title={ui("تبديل الكاميرا")}
                disabled={mediaControls.busy||cameraLocked} onPress={mediaControls.flip}/>}
            </>}
            {canChangeRoomType&&<RoomOption title={appText('نوع الغرفة')} onPress={()=>setRoomMenu('roomGames')}/>}
            <RoomOption title={ui("مشاركة الغرفة")} onPress={()=>{
              closeRoomMenu();
              setShareStatus('');
              setShareOpen(true);
            }}/>
            <RoomOption title={ui('المشاركون')+' · '+people.length} onPress={()=>setRoomMenu('people')}/>
            {!isHost&&<RoomOption title={ui('إبلاغ عن البث')} onPress={()=>startReport('room',JSON.stringify([room.id,room.ownerUid]))}/>}
            {!officialHelp&&!isHost&&!blocked.includes(room.ownerUid)&&<RoomOption title={ui('حظر المضيف')} onPress={()=>{closeRoomMenu();void blockUser(room.ownerUid)}}/>}
            {audio&&micOption}
            <RoomOption title={speakerOff?ui("تشغيل سماعة الغرفة"):ui("كتم سماعة الغرفة")} onPress={toggleSpeaker}/>
            <RoomOption title={chatVisible?ui("إخفاء الدردشة"):ui("إظهار الدردشة")} onPress={()=>{setChatVisible(v=>!v);closeRoomMenu()}}/>
            {audio&&minimizeOption}
            {audio&&canApprove&&<RoomOption title={(stagePanelVisible?ui("إخفاء طلبات المقاعد"):ui("طلبات المقاعد"))+' ('+requests.length+')'} onPress={()=>{closeRoomMenu();setStagePanelVisible(v=>!v)}}/>}
            {!audio&&!pk&&canApprove&&<RoomOption title={ui('طلبات الاتصال')+' · '+requests.length} onPress={()=>setRoomMenu('callRequests')}/>}
            {canApprove&&<RoomOption title={appText(membership.state?.shield?'إيقاف وضع الحماية':'تفعيل وضع الحماية')} disabled={roomActionPending}
              onPress={()=>updateRoomSettings({shield:!membership.state?.shield})}/>}
            {canApprove&&<>
              <RoomOption title={ui('المحظورون من الغرفة')} onPress={()=>setRoomMenu('bans')}/>
              {canAssignAdmin&&<RoomOption title={appText('تعيين أدمن')} onPress={()=>setRoomMenu('admins')}/>}
              {canEditCover&&<RoomOption title={appText('تغيير غلاف البث')} onPress={()=>setRoomMenu('cover')}/>}
              <RoomOption title={broadcast.invite} onPress={()=>setRoomMenu('friends')}/>
              {audio&&<MicFreedom label={broadcast.free} value={micFree} disabled={roomActionPending} onChange={value=>updateRoomSettings({micFree:value})}/>}
              <RoomOption title={ui('الكلمات المحظورة')} onPress={()=>{setFilterDraft((membership.state.words||[]).join('\n'));setRoomMenu('filter')}}/>
              <RoomOption title={ui('مهلة الدردشة')+' · '+(membership.state?.slow||0)+' '+ui('ثانية')}
                disabled={roomActionPending} onPress={()=>{const times=[0,5,15,30];const i=times.indexOf(membership.state?.slow||0);void updateRoomSettings({slow:times[(i+1)%times.length]})}}/>
              {!officialHelp&&<RoomOption title={ui("ثيمات الغرفة")} onPress={()=>{Keyboard.dismiss();setPin('');setRoomMenu('themes')}}/>}
              <RoomOption title={membership.state?.locked?ui("🔓 فتح المايكات"):ui("🔒 قفل المايكات")} disabled={roomActionPending} onPress={()=>updateRoomSettings({locked:!membership.state.locked})}/>
              {!officialHelp&&<><TextInput style={[S.input,{width:'100%'}]} value={pin} secureTextEntry keyboardType="number-pad" maxLength={4} placeholder={ui("رقم سري من أربع خانات")} onChangeText={value=>setPin(normalizeRoomPin(value))}/>
              <RoomOption title={ui("حفظ رمز الغرفة")} disabled={roomActionPending} onPress={()=>{
                if(!/^[0-9]{4}$/.test(pin))return Alert.alert(ui("أدخل أربعة أرقام"));
                void updateRoomSettings({pin},true)
              }}/>
              {membership.state?.protected&&<RoomOption title={ui("إلغاء قفل الغرفة")} disabled={roomActionPending} onPress={()=>updateRoomSettings({pin:''},true)}/>}</>}
              {isHost&&<RoomOption title={ui("إغلاق الغرفة للجميع")} onPress={()=>{closeRoomMenu();confirmCloseHostedRoom()}}/>}
            </>}
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>}
  </Modal>;
  const shareSheet=<Modal visible={shareOpen} transparent animationType="slide" onRequestClose={()=>setShareOpen(false)}>
    <View style={S.hostSettingsShade}><View style={S.hostSettingsPanel}>
      <Text style={S.title}>{ui("مشاركة الغرفة")}</Text>
      <Text style={S.muted}>{ui(room.type==='video'?'معرّف البث':'معرّف الغرفة')}</Text>
      {publicRoomNumber?<CopyableId key={publicRoomNumber} value={publicRoomNumber} textStyle={S.muted}/>:
        <Text style={S.muted}>{publicRoomNumber===null?appText('جارٍ تحميل الرقم…'):appText('الرقم غير متاح حاليًا')}</Text>}
      <TextInput ref={shareInput} accessibilityLabel={ui("رابط دعوة الغرفة")} value={inviteUrl}
        editable={false} selectTextOnFocus style={[S.input,{textAlign:'left',writingDirection:'ltr'}]}/>
      {!!shareStatus&&<Text accessibilityLiveRegion="polite" style={S.muted}>{shareStatus}</Text>}
      <View style={S.row}>
        <Small title={ui("نسخ الرابط")} onPress={async()=>{
          const copied=await copyRoomInvitation(navigator,document,shareInput.current,inviteUrl);
          setShareStatus(copied?ui("تم نسخ رابط الغرفة."):ui("اضغط مطوّلًا على الرابط أعلاه واختر «نسخ»."));
        }}/>
        {typeof navigator.share==='function'&&<Small title={ui("إرسال الرابط")} onPress={async()=>{
          const result=await shareRoomInvitation(navigator,{title:room.name,url:inviteUrl});
          setShareStatus(result==='unavailable'?ui("انسخ الرابط وأرسله من تطبيق المحادثة."):'');
        }}/>}
        <WindowControl icon="×" label={ui("إغلاق")} onPress={()=>setShareOpen(false)}/>
      </View>
    </View></View>
  </Modal>;
  const selectedTheme=membership.state?.theme;
  const roomTheme=selectedTheme&&selectedTheme!=='default'?selectedTheme:null;
  const headerOnImage=true;
  const roomSettingsButton=<TouchableOpacity accessibilityRole="button" accessibilityLabel={ui("إعدادات الغرفة")}
    testID="room-overflow" accessibilityState={{expanded:roomMenu!==null}} style={S.roomMenuTrigger}
    onPress={()=>{Keyboard.dismiss();setRoomMenu('settings')}}>
    <Text style={[S.roomControlGlyph,S.roomMenuDots,headerOnImage&&S.onVideo]}>⋮</Text>
  </TouchableOpacity>;
  const closeRoomButton=<TouchableOpacity accessibilityRole="button"
    accessibilityLabel={isHost?appText('إغلاق البث'):appText('مغادرة الغرفة')}
    testID="room-close" style={S.roomMenuTrigger} onPress={isHost?closeHostedRoom:exitRoomOnce}>
    <Text style={[S.roomCloseGlyph,headerOnImage&&S.onVideo]}>✕</Text>
  </TouchableOpacity>;
  if(!membership.state&&!membership.error&&!membership.pinRequired)
    return <OpeningRoomStage room={room} onBack={isHost?closeHostedRoom:exitRoomOnce}/>;
  if(!membership.state){
    const validPin=/^[0-9]{4}$/.test(pin);
    const submitPin=()=>{if(validPin&&!membership.joining)void membership.join(pin)};
    return <View style={[S.page,{justifyContent:'center',padding:24}]}>
      <Text style={S.title}>{room.name}</Text>
      {membership.pinRequired&&<>
        <Text style={S.gold}>🔒 {ui("أدخل رمز الغرفة")}</Text>
        <TextInput autoFocus accessibilityLabel={ui("رمز الغرفة")} style={S.input} value={pin} maxLength={4}
          inputMode="numeric" secureTextEntry onChangeText={value=>setPin(normalizeRoomPin(value))}
          onSubmitEditing={submitPin} placeholder={ui("رمز الغرفة")}/>
      </>}
      {!!membership.error&&<Text accessibilityLiveRegion="polite" style={S.white}>{membership.error}</Text>}
      {membership.pinRequired?<Btn title={ui("دخول")} disabled={!validPin||membership.joining} onPress={submitPin}/>:
        membership.error&&<Btn title={ui("دخول")} disabled={membership.joining} onPress={()=>membership.join()}/>}
      <Small title={ui("رجوع")} onPress={isHost?closeHostedRoom:exitRoomOnce}/>
    </View>;
  }
  const gameChatHeight=chatVisible?Math.max(44,Math.min(78,roomViewport*.12))
    :canApprove&&stagePanelVisible&&requests.length?88:22;
  return <KeyboardAvoidingView dataSet={{royalRoom:audio?'audio':'video'}} style={[S.room,{backgroundColor:'#0c2829'}]} behavior={Platform.OS==='ios'?'padding':undefined}>
    <StatusBar barStyle="light-content"/>
    {audio&&(!roomTheme||officialHelp)&&<div className="clipi-royal-room-backdrop" aria-hidden="true"><svg viewBox="0 0 400 540" preserveAspectRatio="none"><path d="M14 530V228Q14 100 200 26Q386 100 386 228V530M34 515V238Q34 120 200 54Q366 120 366 238V515M58 465V251Q58 142 200 86Q342 142 342 251V465" fill="none" stroke="#c4a963" strokeOpacity=".42" strokeWidth="1.2"/></svg></div>}
    {officialHelp&&<Image accessible={false} pointerEvents="none" source={helpCoverImage} resizeMode="contain" style={{position:'absolute',width:'72%',height:'45%',left:'14%',top:'33%'}}/>}
    {roomTheme&&!officialHelp&&<Image pointerEvents="none" resizeMode="cover" style={[StyleSheet.absoluteFillObject,{width:'100%',height:'100%'}]} source={{uri:MEDIA_ENDPOINT+'/themes/'+(['palace','aurora','dunes'].includes(roomTheme)?roomTheme+'.jpg':encodeURIComponent(room.id)+'/'+roomTheme)}}/>}
    {!audio&&<View style={split?{position:'absolute',top:0,left:0,width:'50%',height:pkHeight,overflow:'hidden'}:StyleSheet.absoluteFillObject}><RoomMedia onGiftPacket={onGiftPacket} musicControl={mediaMinimized?null:musicControl} onConnectionChange={setPrimaryConnected} onMediaControls={setMediaControls} room={room} userId={userId} canPublish={videoCanPublish} autoCamera={isHost?hostWantsCamera:onStage&&(guestWantsCamera??(guestCallMode!=='audio'))} onCameraIntent={isHost?setHostWantsCamera:setGuestWantsCamera} autoMic={videoMicWanted&&(isHost||onStage)} promptMic onMicIntent={setVideoMicWanted} guestMount={pk?null:guestMount} mutedSources={mutedSources} audio={audio} blocked={blocked} guests={guests} initialMedia={membership.state.media} resumeRevision={membership.resumeRevision} key={String(videoCanPublish)+String(!!self?.muted)} session={membership.session} people={people} lockedSlots={membership.state?.lockedSlots||[]} allMicsLocked={membership.state.locked} micFree={micFree} onSeat={onSeat} speakerMuted={speakerMuted} registerPlayback={registerPlayback}/></View>}
    {!audio&&split&&<View style={{position:'absolute',top:0,right:0,width:'50%',height:pkHeight,overflow:'hidden'}}><PkOpponent key={pk.id} pk={pk} request={mediaRequest} roomId={room.id} session={membership.session} blocked={blocked} speakerMuted={speakerMuted} registerPlayback={registerPlayback} onVisit={onVisitLive}/></View>}
    {!audio&&<div aria-hidden="true" className="clipi-royal-video-shade"/>}
    {!audio&&split&&!keyboardOn&&<View pointerEvents="none" style={{position:'absolute',top:pkHeight,left:0,right:0,zIndex:1}}><PkScore pk={pk} roomId={room.id}/></View>}
    <Modal visible={!!(report||messageMenu)&&!minimized} transparent animationType="fade"
      onRequestClose={()=>{setReport(null);setMessageMenu(null)}}>
      <View style={S.roomMenuOverlay}><View style={S.roomMenuPanel}>
        <Text accessibilityRole="header" style={S.title}>{report?ui(report.kind==='help'?'اترك طلب مساعدة':'سبب البلاغ'):messageMenu?.title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.roomMenuItems}>
          {report?.kind==='help'?<>
            <TextInput style={S.input} multiline maxLength={400} accessibilityLabel={ui('تفاصيل المشكلة')} placeholder={ui('تفاصيل المشكلة')} value={helpText} onChangeText={setHelpText}/>
            <RoomOption title={ui('إرسال الطلب')} disabled={!helpText.trim()} onPress={()=>helpText.trim()&&sendReport(helpText.trim())}/>
          </>:report?['إساءة أو تهديد','احتيال أو انتحال','انتهاك الخصوصية','سلامة طفل','محتوى غير مناسب'].map(reason=>
            <RoomOption key={reason} title={ui(reason)} onPress={()=>sendReport(reason)}/>)
            :messageMenu?.options.map(option=><RoomOption key={option.text} title={option.text} onPress={()=>{setMessageMenu(null);option.onPress()}}/>)}
          <RoomOption title={ui('إلغاء')} onPress={()=>{setReport(null);setMessageMenu(null)}}/>
        </ScrollView>
      </View></View>
    </Modal>
    {roomSettings}
    {!!room.entryNotice&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{room.entryNotice}</Text>}
    {shareSheet}
    {entrance.current&&!minimized&&!videoGiftRide&&!fx?.gift[7]&&<RoomEntrance key={entrance.current.uid+'/'+(entrance.current.entranceId||entrance.current.joined)}
      person={entrance.current} host={entrance.current.uid===room.ownerUid} muted={speakerMuted}
      endpoint={MEDIA_ENDPOINT} onDone={entrance.finish}/>}
    <div className={roomGameStage?'clipi-audio-game-flow':undefined} style={roomGameStage?undefined:{display:'contents'}}>
    <View collapsable={false} testID="room-mic-stage" onLayout={e=>setMicStageHeight(Math.round(e.nativeEvent.layout.height))}>
    <View style={S.roomTop} testID="room-header">
      <View style={S.roomTopRow}>
        {closeRoomButton}
        <View testID="room-viewers" style={S.roomViewerPill}><Text style={S.roomViewerText}>{audio?'♟':'◉'} {people.filter(p=>p.uid!==room.ownerUid&&!(p.seat>0)).length.toLocaleString(locale)}</Text></View>
        {!audio&&<View testID="room-live-badge" style={S.liveBadge}><Text style={S.liveBadgeText}>LIVE</Text></View>}
        <View style={S.roomIdentityCluster}>
        {!minimized&&roomSettingsButton}
        {!minimized&&onNotifications&&<NoticeBell compact unread={notificationUnread} onClick={onNotifications}/>}
        <View style={S.roomIdentity}>
          {!!room.name&&room.name.trim()!==displayHostName.trim()&&<Text style={[S.roomName,S.onVideo]} numberOfLines={1}>{room.name}</Text>}
          {!minimized&&(officialHelp?<Image accessible accessibilityLabel={appText(helpRoom.name)} source={helpCoverImage} resizeMode="contain" style={{width:38,height:38,borderRadius:10}}/>:
            <RoomHostCard textStyle={S.onVideo} hostName={displayHostName} portrait={hostPhoto} total={hostSummary.roomTotal}
              sessionTotal={hostSummary.sessionTotal} locale={locale} act={membership.act} lastGiftId={lastGiftId}
              onProfile={()=>openParticipantMenu({uid:room.ownerUid,name:hostSummary.profileName||displayHostName,avatar:hostPhoto})}/>)}
        </View>
        </View>
      </View>
      {!minimized&&<View style={S.roomHeaderDetails}>
        {officialHelp&&<Small plain title={ui('اترك طلب مساعدة')} onPress={()=>startReport('help',room.id)}/>}
        {userId.startsWith('pi:')&&<RoomMarketActions seller={room.ownerUid} uid={userId} request={mediaRequest} onOpen={onOpenMarket}/>}
        {(membership.state?.arenaEnabled||canChangeRoomType||audio&&roomGame)&&<TouchableOpacity testID="room-games-button" accessibilityRole="button" accessibilityLabel={ui('ألعاب الغرفة')} style={[S.small,S.compact,{backgroundColor:'#31564a',borderWidth:1,borderColor:'#e2cc8c'}]} onPress={()=>setRoomMenu('liveGames')}><Text style={[S.white,{fontWeight:'800'}]}>🎮 {ui('ألعاب')}</Text></TouchableOpacity>}
      </View>}
    </View>
    {audio&&<RoomMedia onGiftPacket={onGiftPacket} gameSeats={roomGame&&!roomGameFinished?{players:audioTable.players,show:showAudioSeats,toggle:()=>setShowAudioSeats(v=>!v)}:null} onMediaControls={setMediaControls} room={room} userId={userId} canPublish={audioCanPublish} autoMic={audioMicWanted??!mediaMinimized} onMicIntent={setAudioMicWanted} promptMic audio={audio} blocked={blocked} guests={guests} initialMedia={membership.state.media} resumeRevision={membership.resumeRevision} key={String(audioCanPublish)} session={membership.session} people={people} lockedSlots={membership.state?.lockedSlots||[]} allMicsLocked={membership.state.locked} micFree={micFree} onSeat={onSeat} speakerMuted={speakerMuted} registerPlayback={registerPlayback}/>}
    </View>
    {roomGameVisible&&<div data-testid="room-game-panel" data-game-kind={roomGame} className={roomGameFinished?undefined:'clipi-audio-game-panel'}><AudioRoomGame key={roomGame} table={audioTable} uid={userId} owner={room.ownerUid} people={people} act={membership.act} requestMic={requestGameMic} waiting={self?.waiting} renderSeat={gameMic}/></div>}
    {!audio&&<View pointerEvents="none" style={{height:Math.max(0,Math.min(200,roomViewport*.40-micStageHeight)),flexShrink:1}}/>}

    <VideoGuestLayout audio={audio||!!pk} attach={setGuestMount} controls={!audio&&!pk&&!minimized&&(guestId||mutedSources.includes(room.ownerUid))&&<>
      {canVisitParticipant(activeVideoGuest)&&<RoomParticipantButton key={activeVideoGuest.uid} person={activeVideoGuest}
        own={activeVideoGuest.uid===userId} act={membership.act} onPress={openParticipantMenu} testID="room-video-guest-profile"/>}
      {!isHost&&sourceButton(room.ownerUid,true)}
      {guestId&&guestId!==userId&&sourceButton(guestId,false)}
    </>}>
    <View style={{flex:roomGameStage?0:1,height:roomGameStage?gameChatHeight:undefined,minHeight:0,overflow:'hidden',justifyContent:'flex-end'}}>
    {audio&&canApprove&&stagePanelVisible&&requests.length>0&&!minimized&&<ScrollView accessibilityLiveRegion="polite" style={mediaStyles.requests}>
      <Text style={S.white}>{ui("طلبات المقاعد")} ({requests.length})</Text>
      {requests.map(item=><View key={item.uid} style={S.seatRequest}>
        <Text numberOfLines={2} style={[S.white,{flex:1}]}><Text selectable dataSet={{clipiSelectable:'true'}}>{item.name}</Text>{item.callMode?' · '+ui('اتصال بالمضيف')+' · '+ui(item.callMode==='video'?'صوت وكاميرا':'صوت فقط'):''}</Text>
        <Small title={ui("قبول")} onPress={()=>act('approve',{uid:item.uid})}/>
        <Small title={ui("رفض")} onPress={()=>act('reject',{uid:item.uid})}/>
      </View>)}
    </ScrollView>}
    {!keyboardOn&&!isHost&&<Text style={[S.tiny,S.onVideo,!audio&&S.videoTag]}>{ui('👤 أنت مشاهد')}</Text>}
    {chatVisible&&membership.state.pinned&&!blocked.includes(membership.state.pinned.userUid)&&
      <View style={S.royalPinned}>
        <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
          <TouchableOpacity dataSet={{clipiContentSurface:'true'}} style={{flex:1}} onLongPress={()=>moderateMessage(membership.state.pinned)}>
            <Text style={S.roomChatAuthor} numberOfLines={2}>{ui('رسالة مثبّتة')} · <Text selectable dataSet={{clipiSelectable:'true'}}>{membership.state.pinned.text||membership.state.pinned.userName}</Text></Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('المزيد')} onPress={()=>moderateMessage(membership.state.pinned)} style={{minWidth:36,minHeight:36,alignItems:'center',justifyContent:'center'}}>
            <Text style={S.roomChatAuthor}>⋮</Text>
          </TouchableOpacity>
        </View>
        {validSticker(membership.state.pinned.stickerId)&&<StickerImage id={membership.state.pinned.stickerId} size={48}/>}
        {membership.state.pinned.photoId&&<ChatPhoto key={membership.state.pinned.photoId} photoId={membership.state.pinned.photoId} cache={roomPhotoCache} compact/>}
      </View>}
    {chatVisible&&membership.state.slow>0&&<Text style={S.tiny}>{ui('مهلة الدردشة')} · {membership.state.slow} {ui('ثانية')}</Text>}
    {chatVisible&&!keyboardOn&&<ScrollView ref={chatRef} testID="room-chat-feed" style={[S.chat,audio&&S.royalChat]}
      contentContainerStyle={{padding:7,flexGrow:1,justifyContent:'flex-end'}}
      onContentSizeChange={()=>chatRef.current?.scrollToEnd?.({animated:false})}>
      <Text style={[S.roomChatMessage,{fontSize:11}]}>{ui("اضغط مطولًا للإبلاغ أو الحظر أو حذف رسالتك، ويستطيع المضيف حذف رسائل الغرفة.")}</Text>
      {roomChatRows(audio?legacyChat:[],membership.state.chat,giftComments,blocked).map(({key,message,text,trialReceipt})=>message?
        <View key={key} style={{paddingVertical:3}}>
          <TouchableOpacity dataSet={{clipiContentSurface:'true'}} onLongPress={()=>moderateMessage(message)}>
            <Text style={S.roomChatMessage}><Text selectable dataSet={{clipiSelectable:'true'}} style={S.roomChatAuthor}>{message.userName||ui("مستخدم")}: </Text><Text selectable dataSet={{clipiSelectable:'true'}}>{stickerCaption(message.text,message.stickerId)}</Text></Text>
            {validSticker(message.stickerId)&&<StickerImage id={message.stickerId} size={64}/>}
          </TouchableOpacity>
          {message.photoId&&<ChatPhoto key={message.photoId} photoId={message.photoId} cache={roomPhotoCache}/>}
        </View>:
        trialReceipt&&membership.state?.luckTest?<View key={key}>
          <Text accessibilityLiveRegion="polite" style={[S.roomChatMessage,S.roomChatGift]}>🎁 {text}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={()=>setLuckResult({...trialReceipt,details:true})} style={{alignSelf:'flex-start',paddingVertical:4}}>
            <Text style={[S.roomChatGift,{fontSize:11,textDecorationLine:'underline'}]}>{ui('تفاصيل التجربة')}</Text>
          </TouchableOpacity>
        </View>:<Text key={key} accessibilityLiveRegion="polite" style={[S.roomChatMessage,S.roomChatGift]}>🎁 {text}</Text>)}
    </ScrollView>}
    </View>
    </VideoGuestLayout>
    </div>
    <RoomGiftSheet recipientPicker={<GiftRecipients people={giftPeople} target={recipientUid} userId={userId} allowSelf={isHost}
        act={membership.act} onSelect={openGifts}/>} visible={giftOpen&&!minimized} recipientReady={recipientReady}
      gifts={membership.state?.luckTest?roomGiftsWithLuckPreview:roomVideoGifts} luckTest={membership.state?.luckTest} allLabel="الكل" translate={ui}
      copy={{title:ui("صندوق الهدايا"),close:ui("إغلاق"),balance:ui("الماس المشترى"),wallet:ui("المحفظة"),send:ui("إرسال")}}
      recipient={selectedPerson?.name||ui("اختر مستلمًا للهدية")} recipientId={recipientUid}
      balance={paidBalance} moralBalance={membership.moralBalance}
      onWallet={()=>{setGiftOpen(false);onWallet()}}
      onClose={()=>setGiftOpen(false)} onSend={sendRoomGift}>
      {!!selectedPerson&&!recipientEditionAllowed&&<Text accessibilityLiveRegion="polite" style={S.white}>{giftEditionMessage(locale)}</Text>}
      {!!giftTarget&&!selectedPerson&&<Text accessibilityLiveRegion="polite" style={S.white}>{ui("المستلم غير متاح")}</Text>}
      {!!giftIssue&&<Text accessibilityLiveRegion="polite" style={S.white}>{giftIssue}</Text>}
    </RoomGiftSheet>
    {practiceWheelOpen&&!minimized&&<Modal visible transparent animationType="fade" onRequestClose={()=>setPracticeWheelOpen(false)}>
      <View style={S.hostSettingsShade}><View style={S.hostSettingsPanel}>
        <Small title={ui('إغلاق')} onPress={()=>setPracticeWheelOpen(false)}/>
        <PracticeWheel/>
      </View></View>
    </Modal>}
    <View testID="room-bottom-controls" onLayout={event=>setRepeatDockHeight(event.nativeEvent.layout.height)} style={[S.roomBottom,!audio&&S.videoChrome]}>
      {!keyboardOn&&!minimized&&<View style={S.roomQuickLinks}>
        {!audio&&!pk&&canApprove&&requests.length>0&&<Small title={ui('طلبات الاتصال')+' · '+requests.length} onPress={()=>setRoomMenu('callRequests')}/>}
        <Small plain textStyle={S.onVideo} title={ui('شروط الخدمة')} onPress={()=>setRoomMenu('terms')}/>
        <Small plain textStyle={S.onVideo} title={ui('سياسة الخصوصية')} onPress={()=>setRoomMenu('privacy')}/>
      </View>}
      {!audio&&!pk&&!keyboardOn&&!minimized&&canApprove&&activeVideoGuest&&<View style={S.roomSeatAction}>
        <Small title={ui('إدارة الضيف')} onPress={()=>setRoomMenu('guest')}/>
      </View>}
      {!audio&&!pk&&!keyboardOn&&!isHost&&!minimized&&<View style={[S.roomSeatAction,{flexDirection:'row',alignItems:'center',gap:6}]}>
        {!self?.callMode&&!guestCallMode&&stagePanel()}
        {(!requested||self?.callMode||guestCallMode)&&<VideoHostCall choosing={callChooserOpen} setChoosing={setCallChooserOpen} waiting={!!requested} onStage={onStage} callMode={self?.callMode||guestCallMode}
          onRequest={requestHostCall} onCancel={()=>membership.act('cancel')} onEnd={()=>membership.act('stepDown')}
          openDirect={()=>{
            const url=new URL(roomInvitationUrl(location.origin,room.id));url.searchParams.set('hostCall','1');
            return openBroadcastOutsideFrame(url.href,true);
          }}/>}
      </View>}
      <View style={S.roomDock}>
        {!minimized&&!commentsLocked&&<StickerDraft id={messageSticker} disabled={sending} onRemove={()=>setMessageSticker(null)}/>}
        <View style={S.roomComment}>
          <ChatStickerPicker disabled={commentsLocked||sending||pickingPhoto} onEmoji={emoji=>{const quick=quickChatPayload('emoji',emoji);if(quick)void sendMessage(quick)}} onSticker={id=>{const quick=quickChatPayload('sticker',id);if(quick)void sendMessage(quick)}}/>
          {messagePhoto?<TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('حذف المرفق')}
            disabled={commentsLocked||sending||pickingPhoto} style={{width:36,height:39,alignItems:'center',justifyContent:'center',marginEnd:3}}
            onPress={()=>setMessagePhoto(null)}>
            <Image source={{uri:messagePhoto}} style={{width:30,height:30,borderRadius:6}} accessible={false}/><Text style={{position:'absolute',top:-1,right:-1,color:'#fff',backgroundColor:'#633',fontSize:12}}>×</Text>
          </TouchableOpacity>:<div className="clipi-room-photo-picker" data-clipi-control="true" aria-disabled={commentsLocked||sending||pickingPhoto}>
            <span aria-hidden="true">{pickingPhoto?'…':'🖼'}</span>
            <input type="file" accept="image/*" aria-label={ui('إرفاق صورة')} disabled={commentsLocked||sending||pickingPhoto} onChange={attachRoomPhoto}/>
          </div>}
          <TextInput style={S.messageInput} value={message} maxLength={500} onChangeText={setMessage} editable={!commentsLocked}
            accessibilityLabel={ui("تعليق الغرفة")} placeholder={ui(commentsLocked?"المضيف أوقف تعليقاتك في هذا البث":"اكتب تعليقًا...")} placeholderTextColor={'#b3d0c6'}
            onFocus={()=>setGiftOpen(false)} returnKeyType="send" onSubmitEditing={sendMessage}/>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui("إرسال التعليق")}
            style={[S.sendButton,(commentsLocked||sending||pickingPhoto||(!message.trim()&&!messagePhoto&&!messageSticker))&&{opacity:.5}]}
            disabled={commentsLocked||sending||pickingPhoto||(!message.trim()&&!messagePhoto&&!messageSticker)} onPress={sendMessage}><Text style={S.white}>➤</Text></TouchableOpacity>
          {audio&&stagePanel()}

        </View>
      </View>
      <View style={S.roomActions}>
        {!keyboardOn&&<>
          {mediaControls&&!self?.muted&&!micLocked&&<RoomAction icon={mediaControls.micOn?'🎙':'⊘'} label={ui(mediaControls.micOn?'كتم الميكروفون':'تشغيل الميكروفون')} active={mediaControls.micOn} disabled={mediaControls.busy} onPress={mediaControls.mic}/>}
          {!audio&&mediaControls&&!cameraLocked&&<RoomAction icon={mediaControls.cameraOn?'📹':'⊘'} label={ui(mediaControls.cameraOn?'إغلاق الكاميرا':'تشغيل الكاميرا')} active={mediaControls.cameraOn} disabled={mediaControls.busy} onPress={mediaControls.camera}/>}
          {canChangeRoomType&&<RoomAction icon="🎮" label={appText('نوع الغرفة')} active={!!roomGame} onPress={()=>setRoomMenu('roomGames')}/>}
          {audio&&!officialHelp&&<RoomAction icon="🍎" label={ui('عجلة الفواكه التدريبية')} onPress={()=>setPracticeWheelOpen(true)}/>}
          {!audio&&isHost&&<PkChallenges act={membership.act} uid={userId} count={membership.pkInvitationCount} activePk={pk}/>}
          {canApprove&&<RoomAction icon="👥" label={broadcast.invite} onPress={()=>setRoomMenu('friends')}/>}
          <RoomAction icon="▦" label={ui("إعدادات الغرفة")} onPress={()=>setRoomMenu('settings')}/>
          <RoomAction icon={speakerOff?'🔇':'🔊'} label={speakerOff?ui("تشغيل سماعة الغرفة"):ui("كتم سماعة الغرفة")}
            active={speakerOff} onPress={toggleSpeaker}/>
          <RoomAction icon="▤" label={chatVisible?ui("إخفاء الدردشة"):ui("إظهار الدردشة")} active={chatVisible}
            onPress={()=>setChatVisible(value=>!value)}/>
        </>}
        <RoomAction gold icon="🎁" label={ui("صندوق الهدايا")} active={giftOpen} onPress={()=>openGifts(null)}/>
      </View>
    </View>
    {membership.state?.arenaEnabled&&<ClipiArena key={room.id} roomId={room.id} act={membership.act} summary={membership.state.arena} visible={arenaOpen} roomHidden={minimized||keyboardOn} onOpen={()=>setArenaOpen(true)} onClose={()=>setArenaOpen(false)} isHost={isHost} speakerMuted={speakerMuted} voice={{eligible:audio?audioCanPublish:videoCanPublish,locked:micLocked,muted:!!self?.muted,mediaControls,waiting:!!requested,canRequest:!!self&&!isHost&&!onStage&&!pk,onRequest:()=>{if(audio){setAudioMicWanted(false);return membership.act('request',{permissionOnly:true});}setVideoMicWanted(false);return requestHostCall('audio');},onCancel:()=>membership.act('cancel'),onReturn:()=>setArenaOpen(false)}}/> }
    {fx?.gift[7]&&!minimized?<CustomGiftEffect key={fx.key} gift={fx.gift} inRoomGift
      endpoint={MEDIA_ENDPOINT} muted={speakerMuted} onDone={finishGift}/>:videoGiftRide&&!minimized?<RoomEntrance key={'gift:'+fx.key} gift person={{ride:videoGiftRide}}
      muted={speakerMuted} onDone={finishGift}/>:fx&&<div className="room-gift-effect" aria-hidden="true">
        <GiftFX key={fx.key} gift={fx.gift} moral={fx.moral} muted={speakerMuted||minimized} onDone={finishGift}/>
      </div>}
    {repeatNotice&&repeatLatest.current?.canRepeat&&<div className="clipi-repeat-notice" style={{bottom:repeatDockHeight+8}} role="status">{repeatNotice}</div>}
    <RepeatGiftShortcut offer={repeatOffer} busy={repeatBusy} bottom={repeatDockHeight+8} hidden={!repeatLatest.current?.canRepeat} issue={repeatIssue} translate={ui}
      onRepeat={repeatNormalGift} onDismiss={dismissRepeat} onExpire={expireRepeat}/>
    {!minimized&&membership.state?.luckTest&&luckResult?.roomId===room.id&&<LuckGiftTrialResult receipt={luckResult} translate={ui}/>}
    <View ref={roomSurface} collapsable={false} pointerEvents={seatMenu?'auto':'none'}
      style={[StyleSheet.absoluteFillObject,{direction:'ltr',zIndex:100,elevation:16}]}
      onLayout={()=>{menuRequest.current++;setSeatMenu(null)}}>
      {seatMenu&&menuPerson?.uid===seatMenu.uid&&<>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('إغلاق قائمة المايك')}
          style={StyleSheet.absoluteFillObject} onPress={()=>setSeatMenu(null)}/>
        <View accessibilityViewIsModal testID="room-mic-menu" style={[S.micPopover,
          {start:seatMenu.left,top:seatMenu.top,width:seatMenu.width,maxHeight:seatMenu.maxHeight}]}>
          <View pointerEvents="none" style={{position:'absolute',top:-3,start:seatMenu.tip-3,width:6,height:6,
            backgroundColor:GOLD,transform:[{rotate:'45deg'}]}}/>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <Text numberOfLines={1} style={S.micPopoverTitle}>{seatMenu.micName}{menuPerson&&<> · <Text selectable dataSet={{clipiSelectable:'true'}}>{menuPerson.name}</Text></>}</Text>
            {micOptions().map(option=><TouchableOpacity key={option.key||option.text} accessibilityRole="button"
              disabled={option.disabled} style={[S.micPopoverAction,option.disabled&&{opacity:.45}]}
              onPress={()=>{setSeatMenu(null);option.onPress()}}><Text style={S.white}>{option.text}</Text></TouchableOpacity>)}
          </ScrollView>
        </View>
      </>}
    </View>
  </KeyboardAvoidingView>;
}

const programTopics={social:'دردشة',games:'ألعاب',music:'موسيقى',help:'مساعدة',other:'أخرى'};
function ProgramButton({label,onPress,selected=false,disabled=false}){
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress}
    style={{paddingHorizontal:9,paddingVertical:8,minHeight:44,justifyContent:'center'}}><Text style={{color:theme.ink,fontWeight:selected?'800':'500'}}>{selected?'✓ ':''}{label}</Text></TouchableOpacity>;
}
function ProgramOptions({value,choose,all}){
  const [expanded,setExpanded]=useState(false);
  const [languagesOpen,setLanguagesOpen]=useState(false);
  const languages=Object.keys(accountLabels);
  const label=code=>accountLabels[code]?.languageName||code;
  const fields={flexDirection:'row',flexWrap:'wrap',alignItems:'center'};
  return <View>
    <ProgramButton label={appText(all?'فلترة الغرف':'لغة البث وموضوعه')} selected={expanded} onPress={()=>setExpanded(!expanded)}/>
    {expanded&&<View>
      <ProgramButton label={appText('اللغة')+' · '+(value.language?label(value.language):appText('الكل'))} onPress={()=>setLanguagesOpen(!languagesOpen)}/>
      {languagesOpen&&<View style={fields}>{(all?['',...languages]:languages).map(code=><ProgramButton key={code} label={code?label(code):appText('الكل')} selected={value.language===code} onPress={()=>{choose({...value,language:code});setLanguagesOpen(false)}}/>)}</View>}
      <View style={fields}>{(all?['',...Object.keys(programTopics)]:Object.keys(programTopics)).map(key=><ProgramButton key={key} label={appText(programTopics[key]||'الكل')} selected={value.topic===key} onPress={()=>choose({...value,topic:key})}/>)}</View>
    </View>}
  </View>;
}
function EventEditor({tags,request,onCreated,locale}){
  const [open,setOpen]=useState(false),[name,setName]=useState(''),[date,setDate]=useState(''),[time,setTime]=useState('20:00'),[type,setType]=useState('audio'),[error,setError]=useState('');
  const lock=useRef(false);
  function show(){
    const now=new Date();now.setDate(now.getDate()+1);
    setDate([now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'));setError('');setOpen(!open);
  }
  async function save(){
    if(lock.current)return;
    const stamp=new Date(date+'T'+time+':00');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)||!Number.isFinite(stamp.getTime())||stamp.getDate()!==Number(date.slice(-2))||!name.trim()){setError(appText('تحقّق من الموعد والعنوان'));return}
    lock.current=true;
    try{await request('/account-number',{op:'eventCreate',...tags,name,starts:stamp.getTime(),type});setOpen(false);setName('');onCreated()}
    catch(e){setError(uiError(e))}finally{lock.current=false}
  }
  const input={borderWidth:1,borderColor:theme.line,borderRadius:10,padding:8,color:theme.ink};
  return <View><ProgramButton label={appText('جدولة بث')} selected={open} onPress={show}/>
    {open&&<View style={{gap:6}}><TextInput accessibilityLabel={appText('اسم الغرفة')} placeholder={appText('اسم الغرفة')} style={input} value={name} maxLength={55} onChangeText={setName}/>
      <Text>{appText('التاريخ والوقت المحلي')}</Text>
      <TextInput accessibilityLabel={appText('التاريخ')} style={input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD"/>
      <TextInput accessibilityLabel={appText('الوقت')} style={input} value={time} onChangeText={setTime} placeholder="HH:mm"/>
      <View style={{flexDirection:'row'}}>{['audio','video'].map(t=><ProgramButton key={t} label={appText(t==='audio'?'غرفة صوتية':'بث فيديو')} selected={t===type} onPress={()=>setType(t)}/>)}</View>
      <ProgramButton label={appText('حفظ')} onPress={save}/>{!!error&&<Text accessibilityLiveRegion="polite">{error}</Text>}</View>}
  </View>;
}
function UpcomingRooms({events,uid,locale,onRemind,onStart,onCancel}){
  if(!events.length)return null;
  return <View><Text style={{fontWeight:'700',color:theme.ink}}>{appText('البث القادم')}</Text>
    {events.map(e=><View key={e.id} style={{paddingVertical:7,borderBottomWidth:1,borderColor:theme.line}}>
      <Text style={{color:theme.ink}}>{e.name}</Text><Text>{new Date(e.starts).toLocaleString(locale)}</Text>
      {e.owner===uid?<View style={{flexDirection:'row'}}><ProgramButton label={appText('بدء البث')} onPress={()=>onStart(e)}/><ProgramButton label={appText('إلغاء الموعد')} onPress={()=>onCancel(e)}/></View>:
      <ProgramButton label={appText(e.interested?'إلغاء التذكير':'ذكّرني')} selected={!!e.interested} onPress={()=>onRemind(e)}/>}
    </View>)}</View>;
}

function PiNotificationSettings({locale}){
  const [enabled,setEnabled]=useState(null),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false);
  const active=useRef(null),arabic=locale==='ar',t=(ar,en)=>arabic?ar:en;
  const valid=/^[A-F0-9]{20}$/.test(code.replace(/[\s-]/g,'').toUpperCase());
  useEffect(()=>{
    const instance={};active.current=instance;
    mediaRequest('/account-number',{op:'piPhoneStatus'})
      .then(result=>{if(active.current===instance)setEnabled(result.enabled===true);})
      .catch(()=>{if(active.current===instance)setError(true);});
    return ()=>{active.current=null;};
  },[]);
  async function change(op){
    if(busy)return;
    const instance=active.current;setBusy(true);setError(false);
    try{
      const input={op,...(op==='piPhonePair'?{code,consent:true}:{})};
      const result=await mediaRequest('/account-number',input);
      if(active.current===instance){setEnabled(result.enabled===true);setCode('');}
    }catch{if(active.current===instance)setError(true);}
    finally{if(active.current===instance)setBusy(false);}
  }
  return <View style={S.card} testID="pi-phone-relay-settings">
    <Text style={S.title}>{t('إشعارات نسخة Pi على الهاتف','Pi notifications on your phone')}</Text>
    <Text style={S.muted}>{t(
      'تصل إشعارات نسخة Pi عبر تطبيق كليبي من Google Play. لا يتم ربط الحسابات أو الأرصدة، فقط الإشعارات بعد موافقتك.',
      'Clipi from Google Play delivers Pi notifications. Accounts and balances stay separate; only notifications are linked with your consent.')}</Text>
    {enabled===true?<><Text style={S.muted}>{t('تم ربط إشعارات الهاتف.','Phone notifications are linked.')}</Text>
      <Btn disabled={busy} onPress={()=>change('piPhoneRevoke')} title={t('إلغاء ربط الهاتف','Disconnect phone')}/></>:
      <><Text style={S.muted}>{t(
        'من تطبيق كليبي للهاتف: حسابي ← إعدادات الرسائل ← إشعارات نسخة Pi. أنشئ رمز الربط ثم أدخله هنا خلال ٥ دقائق.',
        'In the Clipi Android app: Account → Message settings → Pi notifications. Generate a pairing code and enter it here within 5 minutes.')}</Text>
      <TextInput style={S.input} testID="pi-phone-code" accessibilityLabel={t('رمز الربط','Pairing code')} value={code} autoCapitalize="characters" autoCorrect={false}
        onChangeText={setCode} maxLength={30} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" editable={!busy}/>
      <Btn disabled={busy||!valid} onPress={()=>change('piPhonePair')} title={t('أوافق على إرسال الإشعارات إلى الهاتف','Agree to send notifications to this phone')}/>
      {enabled===null&&<Btn disabled={busy} onPress={()=>change('piPhoneStatus')} title={t('التحقق من حالة الربط','Check connection')}/>}</>}
    {error&&<Text accessibilityLiveRegion="polite" style={S.muted}>{t('تعذّر تحديث الربط. تحقق من الرمز أو أعد المحاولة.','Could not update the link. Check the code or try again.')}</Text>}
  </View>;
}

export default function App(){return <><AppContent/><FounderStepUpModal/></>}
function AppContent(){
  useEffect(()=>keepScreenAwake(document,navigator.wakeLock),[]);
  const [locale,setLocale]=useState(()=>readLocale(()=>window.localStorage)||'en');
  const words=languages[locale]||languages.en;
  const menu=accountLabels[locale]||accountLabels.en;
  useSyncExternalStore(subscribeInterface,interfaceRevision,interfaceRevision);
  function pickLocale(code){
    saveLocale(()=>window.localStorage,code);
    setInterfaceLanguage(code);
    setLocale(code);setAuthError('');
  }

  const previousPage=useRef('home');
  const [mini,setMini]=useState(false);
  const [page,setPage]=useState('loading');
  const registrationAge=useRegistrationAge(MEDIA_ENDPOINT);
  const [premiumView,setPremiumView]=useState({origin:'profile',service:'',viaCatalog:false});
  const [shortAuthor,setShortAuthor]=useState(null);
  const [dmPeer,setDmPeer]=useState(null);
  const dmOrigin=useRef('profile'),dmFromInbox=useRef(false);
  const [peopleList,setPeopleList]=useState(null);
  const profileTrail=useRef([]);
  const [roomProfileUid,setRoomProfileUid]=useState(null);
  const roomProfileOrigin=useRef(null);
  const [draftGame,setDraftGame]=useState(null);
  const [inviteAll,setInviteAll]=useState(false),[inviteRoomId,setInviteRoomId]=useState(null);
  const [broadcastName,setBroadcastName]=useState('');
  const [followRevision,setFollowRevision]=useState(0);
  const [reportComment,setReportComment]=useState(null);
  const [initialShort,setInitialShort]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('short'));
  const [user,setUser]=useState(null),[stoppedUid,setStoppedUid]=useState(null);
  const [restoringPi,setRestoringPi]=useState(false),[restoreRetry,setRestoreRetry]=useState(false);
  const notificationModel=useNotifications(user?.uid&&stoppedUid!==user.uid?user.uid:null,mediaRequest,page==='notifications');
  const notificationOrigin=useRef({page:'home',room:false}),[noticeHighlight,setNoticeHighlight]=useState(null),[noticeComments,setNoticeComments]=useState(null),[noticeEvent,setNoticeEvent]=useState(null);
  useEffect(()=>{
    const onStopped=event=>{if(event.detail&&auth().currentUser?.uid===event.detail)setStoppedUid(event.detail)};
    window.addEventListener('clipi-account-stopped',onStopped);
    return ()=>window.removeEventListener('clipi-account-stopped',onStopped);
  },[]);
  const {access:supervision,retry:retryAccess}=useSupervisorAccess(user?.uid,page,supportRequest);
  const [tableInvite,setTableInvite]=useState(null);
  const [welcomeSeen,setWelcomeSeen]=useState(()=>{try{return localStorage.getItem('clipi.welcome.user')||sessionStorage.getItem('clipi.welcome.user')}catch{return null}});
  function dismissTableInvite(){
    setTableInvite(null);
    const url=new URL(location.href);
    if(!gameInvitation(url))return;
    url.searchParams.delete('game');url.searchParams.delete('table');
    window.history.replaceState(window.history.state,'',url);
  }
  function finishWelcome(){
    setWelcomeSeen(user.uid);
    try{localStorage.setItem('clipi.welcome.user',user.uid)}catch{}
  }
  const [identity,setIdentity]=useState(null),[numberError,setNumberError]=useState('');
  async function numbers(op='read',number,days,cost){
    const who=auth().currentUser;
    if(!who)return;
    const token=await who.getIdToken();
    const res=await fetch(MEDIA_ENDPOINT+'/account-number',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op,number,days,cost,custom:cost!==undefined})});
    const data=await res.json();
    if(data.code==='ACCOUNT_SUSPENDED'&&auth().currentUser?.uid===who.uid)setStoppedUid(who.uid);
    if(!res.ok)throw Error(ui(data.error)||ui("تعذر فتح متجر الأرقام"));
    if(op==='customNumberQuote')return data.quote;
    if(auth().currentUser?.uid===who.uid)setStoppedUid(null);
    if(auth().currentUser?.uid===who.uid){setIdentity({...data,uid:who.uid});setNumberError('')}
  }
  useEffect(()=>{if(user?.uid)numbers().catch(e=>setNumberError(uiError(e)));else setIdentity(null)},[user?.uid,page]);
  useEffect(()=>{
    if(!user?.uid){setStoppedUid(null);return}
    const refresh=()=>{if(!document.hidden)void mediaRequest('/account-number',{op:'moderationStatus'}).then(()=>{
      if(auth().currentUser?.uid===user.uid)setStoppedUid(null);
    }).catch(()=>{})};
    const timer=setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[user?.uid]);
  const numberAction=(op,n,days,cost)=>numbers(op,n,days,cost).catch(e=>Alert.alert(ui("أرقام كليبي"),uiError(e)));

  const [name,setName]=useState(''),[phone,setPhone]=useState(''),[country,setCountry]=useState(0),[countriesOpen,setCountriesOpen]=useState(false),[accepted,setAccepted]=useState(false);
  const [confirmation,setConfirmation]=useState(null),[smsCode,setSmsCode]=useState(''),[busy,setBusy]=useState(false),[authError,setAuthError]=useState('');
  const loginInProgress=useRef(false);
  const inPiBrowser=/Pi\s*Browser/i.test(navigator.userAgent);
  const inPiNetFrame=insidePiNet();
  const showPiLogin=inPiBrowser||(window.top!==window.self&&!inPiNetFrame);
  async function loginWithPi(){
    if(loginInProgress.current)return;
    loginInProgress.current=true;
    setBusy(true);setAuthError('');
    try{
      const session=await piLogin(registrationAge.ask);
      if(session?.username&&auth().currentUser?.uid===session.uid)setName(current=>current||session.username);
    }catch(error){setAuthError(uiError(error))}
    finally{loginInProgress.current=false;setBusy(false)}
  }
  const [avatar,setAvatar]=useState('');
  const [policy,setPolicy]=useState(null);
  const pickingPhoto=useRef(false);
  const [emojiDraft,setEmojiDraft]=useState(null);
  const photoRevision=useRef(0);
  async function saveAccountPhoto(account,photo,label,thumbnail=photo){
    const displayName=(label||account.displayName||ui("مستخدم")).trim()||ui("مستخدم");
    if(auth().currentUser?.uid!==account.uid)return;
    const result=await mediaRequest('/account-number',{op:'profilePhotoSave',name:displayName,avatar:photo,thumbnail});
    if(!result.saved)throw Error(ui('تعذّر حفظ صورة الحساب'));
    if(auth().currentUser?.uid===account.uid){
      photoRevision.current++;
      setAvatar(photo);
      setEmojiDraft(null);
      setFollowRevision(current=>current+1);
    }
  }
  async function pickAccountPhoto(){
    const account=auth().currentUser;
    if(!account||pickingPhoto.current)return;
    pickingPhoto.current=true;
    try{
      const image=await choosePhoto(420,{withThumbnail:true});
      if(image)await saveAccountPhoto(account,image.avatar,name,image.thumbnail);
    }catch(error){
      if(auth().currentUser?.uid===account.uid)Alert.alert(ui("الصورة"),uiError(error));
    }finally{pickingPhoto.current=false}
  }
  const profileSetupRef=useRef(false);
  const currentSessionUidRef=useRef(undefined);
  // جميع هذه الأرصدة عرض محلي فقط، لا تُمنح فعليًا لكل حساب على Firebase.
  const [wallet,setBalance]=useState({welcome:WELCOME,purchased:0,owner:0});
  const ownerDemo=false;
  const [equipped,setEquipped]=useState({frame:'👑 إطار فاخر'});
  const [spent,setSpent]=useState(0),[received,setReceived]=useState(0),[supportLog,setSupportLog]=useState([]);
  const [payoutCountry,setPayoutCountry]=useState('JO');
  const [payoutOtherCountry,setPayoutOtherCountry]=useState('');
  const [payoutMethod,setPayoutMethod]=useState('wallet');
  const [payoutProvider,setPayoutProvider]=useState('Zain Cash الأردن');
  const [payoutOtherProvider,setPayoutOtherProvider]=useState('');
  const [payoutHolder,setPayoutHolder]=useState('');
  const [payoutAccount,setPayoutAccount]=useState('');
  const [payoutBankName,setPayoutBankName]=useState('');
  const [payoutSwift,setPayoutSwift]=useState('');
  const [payoutAmount,setPayoutAmount]=useState('');
  const [payoutDrafts,setPayoutDrafts]=useState([]);

  const [blockedUsers,setBlockedUsers]=useState([]),[roomSearch,setRoomSearch]=useState(''),[roomError,setRoomError]=useState('');
  const creatingRoom=useRef(null);
  const [openingRoom,setOpeningRoom]=useState(null);
  function leaveOpeningRoom(){
    if(creatingRoom.current){creatingRoom.current.cancelled=true;creatingRoom.current.cameraPreview?.stop();}
    setOpeningRoom(null);
  }
  const [discoveryFilter,setDiscoveryFilter]=useState('all');
  useEffect(()=>setInviteAll(false),[page,discoveryFilter]);
  const [draftCover,setDraftCover]=useState(null);
  const coverPicker=useRef(false);
  async function chooseDraftCover(){
    if(coverPicker.current)return;
    const uid=auth().currentUser?.uid;coverPicker.current=true;
    try{const photo=await choosePhoto(720);if(photo&&uid&&auth().currentUser?.uid===uid)setDraftCover(photo)}
    catch(error){Alert.alert(appText('غلاف البث'),uiError(error))}finally{coverPicker.current=false}
  }
  async function assignDraftCover(id){
    if(!draftCover)return;
    await mediaRequest('/account-number',{op:'roomCover',room:id,image:draftCover});
    setDraftCover(current=>current===draftCover?null:current);
  }
  const [tags,setTags]=useState({language:'',topic:'social'}),[searchTags,setSearchTags]=useState({language:'',topic:''});
  const [events,setEvents]=useState([]),[eventRevision,setEventRevision]=useState(0);
  const announced=useRef(new Set()),eventBusy=useRef(false);
  const myTags={...tags,language:tags.language||locale};
  useEffect(()=>{
    if(!user?.uid){setEvents([]);announced.current.clear();return}
    let active=true,loading=false;
    async function refresh(){
      if(loading)return;loading=true;
      try{
        const out=await mediaRequest('/account-number',{op:'eventList'});
        if(!active)return;
        setEvents(out.events||[]);
        if(activeRoomRef.current||creatingRoom.current)return;
        for(const e of out.alerts||[]){
          if(announced.current.has(e.id))continue;
          announced.current.add(e.id);
          Alert.alert(appText('بدأ البث'),e.name,[
            {text:appText('إغلاق'),onPress:()=>mediaRequest('/account-number',{op:'eventSeen',event:e.id}).catch(()=>{})},
            {text:appText('دخول'),onPress:async()=>{
              try{
                if(auth().currentUser?.uid!==user.uid)return;
                const snap=await firestore().collection('rooms').doc(e.room).get();
                if(!snap.exists||snap.data()?.status!=='open'){Alert.alert(appText('انتهى البث'));return}
                if(auth().currentUser?.uid!==user.uid)return;
                if(activeRoomRef.current?.ownerUid===user.uid&&activeRoomRef.current.id!==e.room){Alert.alert(appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'));return}
                enterRoom({...snap.data(),id:e.room});await mediaRequest('/account-number',{op:'eventSeen',event:e.id});
              }catch(err){Alert.alert(appText('تعذر الاتصال'),uiError(err))}
            }}]);break;
        }
      }catch{}finally{loading=false}
    }
    refresh();const timer=setInterval(refresh,20000);return()=>{active=false;clearInterval(timer)};
  },[user?.uid,eventRevision]);
  async function changeEvent(op,e,enabled){
    if(eventBusy.current)return;eventBusy.current=true;
    try{await mediaRequest('/account-number',{op,event:e.id,enabled});setEventRevision(v=>v+1)}
    catch(err){Alert.alert(appText('تعذر الاتصال'),uiError(err))}finally{eventBusy.current=false}
  }
  const [helpCover,setHelpCover]=useState(null);
  const helpCoverImage=helpCover?{uri:MEDIA_ENDPOINT+'/room-covers/'+helpRoom.id+'/'+helpCover+'.jpg'}:brandIcon;
  const [rooms,setRooms]=useState([]),[roomName,setRoomName]=useState('غرفتي'),[roomType,setRoomType]=useState('video'),[activeRoom,setActiveRoom]=useState(null);
  const arenaEntryOrigin=useRef('games');
  const [arenaStudioOrigin,setArenaStudioOrigin]=useState(false);
  useEffect(()=>{if(page!=='create'&&arenaStudioOrigin)setArenaStudioOrigin(false);},[page,arenaStudioOrigin]);
  const visitingRoomProfile=!!(mini&&activeRoom&&roomProfileUid);
  const activeRoomRef=useRef(null);activeRoomRef.current=activeRoom;
  const [paymentMethod,setPaymentMethod]=useState('usd'),[piRate,setPiRate]=useState('');
  const pageRef=useRef('loading');
  const [marketView,setMarketView]=useState(null);
  const visitingRoomMarket=!!activeRoom&&marketView?.roomId===activeRoom.id&&
    (page==='marketplace'||page==='messages'&&dmOrigin.current==='marketplace');
  const total=wallet.welcome+wallet.purchased+(ownerDemo?wallet.owner:0);
  const available=wallet.welcome+wallet.purchased+(ownerDemo?wallet.owner:0);
  function showPage(p){if(p!=='profileEdit')setEmojiDraft(null);pageRef.current=p;setPage(p)}
  function openMarket(seller,productId){
    const roomId=activeRoom&&!mini?activeRoom.id:null;
    setMarketView({seller,productId,origin:pageRef.current,roomId});
    if(roomId)setMini(true);
    showPage('marketplace');
  }
  function closeMarket(){
    showPage(marketView?.origin||'profile');
    if(marketView?.roomId&&activeRoom?.id===marketView.roomId)setMini(false);
  }
  const go=p=>{
    if(!SHOW_UNRELEASED_DEMOS&&['earnings','payout','gifts'].includes(p))return;
    profileTrail.current=[];setPeopleList(null);showPage(p);
  };
  function openNotifications(highlight=null){
    if(!user?.uid||stoppedUid===user.uid)return;
    if(pageRef.current!=='notifications'){
      notificationOrigin.current={page:['loading','login'].includes(pageRef.current)?'home':pageRef.current,room:!!activeRoom&&!mini};
      if(activeRoom&&!mini)setMini(true);
    }
    setNoticeHighlight(highlight);showPage('notifications');
  }
  function closeNotifications(){
    setNoticeHighlight(null);
    const origin=notificationOrigin.current;showPage(origin.page||'home');
    if(origin.room&&activeRoom)setMini(false);
  }
  function openNotice(destination){
    if(!destination||auth().currentUser?.uid!==user?.uid)return;
    const {page:kind,id}=destination;
    if((kind==='profile'||kind==='message')&&blockedUsers.includes(id))return;
    if(kind==='video'){
      if(activeRoom&&!mini)setMini(true);
      setInitialShort(id);setNoticeComments(destination.comments?{id,tab:destination.tab||'comments'}:null);
      go('home');return;
    }
    if(kind==='profile'){openListedPerson({uid:id,name:appText('مستخدم كليبي')});return;}
    if(kind==='message'){openMessages({uid:id});return;}
    if(kind==='room'){void visitLiveRoom(id);return;}
    if(kind==='event'){setDiscoveryFilter('all');setRoomSearch('');setSearchTags({language:'',topic:''});setNoticeEvent(id);go('rooms');}
  }
  function openArenaFromGames(){
    if(!user?.uid?.startsWith('pi:'))return;
    arenaEntryOrigin.current=pageRef.current==='profileGames'?'profileGames':'games';
    showPage('arenaEntry');
  }
  function returnToArenaGames(){
    setArenaStudioOrigin(false);go(arenaEntryOrigin.current||'games');
  }
  function enterArenaRoom(room){
    if(!isEligibleArenaRoom(room,user?.uid,blockedUsers,helpRoom.id))return;
    if(activeRoom?.ownerUid===user.uid&&activeRoom.id!==room.id)return Alert.alert(ui('ساحة كليبي'),ui('أنهِ بثك الحالي قبل فتح بث آخر أو الانضمام إلى غرفة أخرى.'));
    const token=crypto.randomUUID();
    if(activeRoom?.id===room.id){setActiveRoom(current=>current?.id===room.id?{...current,arenaMenuEntryToken:token}:current);setMini(false);return;}
    enterRoom({...room,arenaMenuEntryToken:token});
  }
  function prepareArenaBroadcast(){
    if(activeRoom?.ownerUid===user?.uid)return Alert.alert(ui('ساحة كليبي'),ui('أنهِ بثك الحالي قبل فتح بث آخر أو الانضمام إلى غرفة أخرى.'));
    setArenaStudioOrigin(true);go('create');
  }
  function openGames(){
    const url=new URL(location.href);
    url.searchParams.set('open','games');
    history.replaceState(history.state,'',url);
    go('games');
  }
  function closeGames(){
    const url=new URL(location.href);
    if(url.searchParams.get('open')==='games')url.searchParams.delete('open');
    history.replaceState(history.state,'',url);
    go('home');
  }
  function openBroadcastPage(destination){
    const url=new URL('/room',location.origin);
    url.searchParams.set('open',destination);
    if(!openBroadcastOutsideFrame(url.href,true))go(destination);
  }
  function openPremium(service=''){
    setPremiumView({origin:page,service,viaCatalog:false});
    go('premiumServices');
  }
  function backFromPremium(){
    if(premiumView.viaCatalog){
      setPremiumView({...premiumView,service:'',viaCatalog:false});
    }else go(premiumView.origin);
  }
  const payoutCountryInfo=PAYOUT_COUNTRIES.find(c=>c[0]===payoutCountry)||PAYOUT_COUNTRIES[0];
  const payoutOptions=PAYOUT_WALLETS[payoutCountry]||PAYOUT_WALLETS.OTHER;
  function choosePayoutCountry(code){
    setPayoutCountry(code);
    setPayoutProvider((PAYOUT_WALLETS[code]||PAYOUT_WALLETS.OTHER)[0]);
    setPayoutAccount('');setPayoutBankName('');setPayoutSwift('');
  }
  function createPayoutDraft(){
    // متعمد: لا يرسل بيانات بنكية لخادم ولا يسحب أموالًا.
    const amount=Number(payoutAmount.replace(',','.'));
    const provider=payoutProvider.includes('أخرى')||payoutProvider.includes('أخرى -')
      ?payoutOtherProvider.trim():payoutProvider;
    if(payoutCountry==='OTHER'&&!payoutOtherCountry.trim()){Alert.alert(appText('الدولة'),appText('اكتب اسم الدولة'));return;}
    if(!payoutHolder.trim()||payoutHolder.trim().length<3){
      Alert.alert(appText('اسم المستفيد'),appText('أدخل الاسم الحقيقي للمستفيد'));return;
    }
    if(!Number.isFinite(amount)||amount<=0){
      Alert.alert(appText('المبلغ'),appText('أدخل مبلغًا موجبًا بالدولار للمعاينة'));return;
    }
    if(payoutMethod==='wallet'&&(!provider||payoutAccount.replace(/\D/g,'').length<7)){
      Alert.alert(appText('بيانات المحفظة'),appText('اختر المحفظة وأدخل رقم هاتف صحيحًا'));return;
    }
    if(payoutMethod==='bank'&&(!payoutBankName.trim()||payoutAccount.trim().length<8)){
      Alert.alert(appText('بيانات البنك'),appText('أدخل اسم البنك ورقم الحساب/IBAN'));return;
    }
    // حفظ مسودة محلية فقط. لا نخزن أرقام حسابات كاملة في سجل المسودات.
    const masked=payoutAccount.length>4
      ?'••••'+payoutAccount.slice(-4):'••••';
    setPayoutDrafts(v=>[{
      id:String(Date.now()),country:payoutCountry==='OTHER'?payoutOtherCountry.trim():payoutCountryInfo[1],
      method:payoutMethod,provider:payoutMethod==='bank'?payoutBankName:provider,
      amount,masked,status:'مسودة فقط - غير مرسلة'
    },...v].slice(0,12));
    setPayoutAccount('');setPayoutSwift('');
    Alert.alert(appText('مسودة فقط'),appText('تم تجهيز معاينة طلب السحب، ولم يتم إرسال طلب أو تحويل أي مبلغ. الرصيد القابل للسحب حاليًا صفر.'));
  }


  useEffect(()=>{
    if(!GOOGLE_WEB_CLIENT_ID)return;
    try{GoogleSignin.configure({webClientId:GOOGLE_WEB_CLIENT_ID});}
    catch(error){console.warn('Google sign-in initialization failed',error);}
  },[]);
  useEffect(()=>{
    let active=true;
    let unsub;
    try{unsub=observePiSession(auth(),{
      onPending:pending=>{setRestoringPi(pending);if(pending){setRestoreRetry(false);setUser(null);go('loading')}},
      onRetry:()=>setRestoreRetry(true),
      onError:error=>{console.warn('Firebase authentication initialization failed',error.code);},
      onVerified:async(u,isCurrent)=>{
      if(!active||!isCurrent())return;
      // Local demo data must never leak between Firebase accounts on the same device.
      if(currentSessionUidRef.current!==u?.uid){
        currentSessionUidRef.current=u?.uid;
        setNoticeHighlight(null);setNoticeComments(null);setNoticeEvent(null);notificationOrigin.current={page:'home',room:false};
        leaveOpeningRoom();
        setName(u?.displayName||'');
        photoRevision.current++;setEmojiDraft(null);setAvatar('');
        setBalance({welcome:WELCOME,purchased:0,owner:0});

        setEquipped({frame:'👑 إطار فاخر'});
        setSpent(0);setReceived(0);setSupportLog([]);
        setPayoutDrafts([]);setPayoutAccount('');setPayoutHolder('');
        setPayoutBankName('');setPayoutSwift('');setPayoutAmount('');
      }
      setUser(u);
      setDraftCover(null);setRooms([]);setActiveRoom(null);setArenaStudioOrigin(false);setBroadcastName('');setInviteAll(false);setInviteRoomId(null);setRoomProfileUid(null);roomProfileOrigin.current=null;
      if(u){
        // Account creation or SMS confirmation owns profile creation and navigation until it finishes.
        if(profileSetupRef.current)return;
        const version=photoRevision.current;
        const [profile,photo]=await Promise.allSettled([
          firestore().collection('users').doc(u.uid).get(),
          mediaRequest('/account-number',{op:'profilePhotoRead'})
        ]);
        if(!active||!isCurrent())return;
        const saved=profile.status==='fulfilled'&&profile.value.exists?profile.value.data():null;
        if(saved?.displayName||u.displayName)setName(saved?.displayName||u.displayName);
        if(version===photoRevision.current&&photo.status==='fulfilled'){
          setAvatar(photo.value.avatar===null?(saved?.avatar||''):(photo.value.avatar||'👤'));
        }else if(version===photoRevision.current&&saved?.avatar){
          setAvatar(saved.avatar);
        }
        await openRoomInvitation(u,()=>active&&isCurrent());
      }else{
        setWelcomeSeen(null);setTableInvite(null);
        try{localStorage.removeItem('clipi.welcome.user');sessionStorage.removeItem('clipi.welcome.user')}catch{}
        setConfirmation(null);setSmsCode('');setAvatar('👤');setBlockedUsers([]);
        setName('');setRoomError('');
        go('login');
      }
    }});}catch(error){
      console.warn('Firebase authentication initialization failed',error);
      setAuthError(ui("تعذر بدء تسجيل الدخول. أغلق التطبيق وحاول مجددًا."));
      go('login');
    }
    return ()=>{active=false;unsub?.()};
  },[]);
  useEffect(()=>{
    if(!user?.uid||!['profile','profileEdit','hostCenter'].includes(page))return;
    const uid=user.uid;
    let active=true;
    async function refreshPhoto(){
      if(document.hidden)return;
      const version=photoRevision.current;
      try{
        const {avatar:saved}=await mediaRequest('/account-number',{op:'profilePhotoRead'});
        if(active&&version===photoRevision.current&&auth().currentUser?.uid===uid&&typeof saved==='string')
          setAvatar(saved||'👤');
      }catch{}
    }
    void refreshPhoto();
    document.addEventListener('visibilitychange',refreshPhoto);
    return ()=>{active=false;document.removeEventListener('visibilitychange',refreshPhoto)};
  },[user?.uid,page]);
  useEffect(()=>{
    if(!user?.uid)return;
    setRooms([]);setRoomError('');
    let candidates=[],live=new Set(),liveTags={},mounted=true,pending=false;
    const display=()=>setRooms(candidates.filter(r=>r.id!==helpRoom.id&&r.status==='open'&&live.has(r.id)).sort((a,b)=>Number(Boolean(liveTags[b.id]?.pinned))-Number(Boolean(liveTags[a.id]?.pinned))).map(r=>({...r,...liveTags[r.id],coverUrl:liveTags[r.id]?.cover?MEDIA_ENDPOINT+'/room-covers/'+encodeURIComponent(r.id)+'/'+liveTags[r.id].cover+'.jpg':null})));
    async function refresh(){
      if(pending)return;
      pending=true;
      try{
        const response=await fetch(MEDIA_ENDPOINT+'/active-rooms');
        if(!response.ok)throw Error(appText('تعذر التحقق من الغرف المفتوحة'));
        const data=await response.json();
        if(mounted){
          live=new Set(data.rooms);liveTags=data.tags||{};
          setHelpCover(data.supportRoom?.cover??null);
          display();setRoomError('');
        }
      }catch(e){if(mounted){live.clear();display();setRoomError(uiError(e))}}
      finally{pending=false}
    }
    void refresh();
    const interval=setInterval(refresh,10000);
    const unsub=firestore().collection('rooms').orderBy('createdAt','desc').limit(50).onSnapshot(snapshot=>{
      candidates=snapshot.docs.map(d=>({id:d.id,...d.data()}));display();
    },e=>{setRooms([]);setRoomError(ui("تعذر تحميل الغرف: ")+uiError(e))});
    return ()=>{mounted=false;clearInterval(interval);unsub()};
  },[user?.uid]);
  useEffect(()=>{
    if(!user?.uid){setBlockedUsers([]);return;}
    const synced=new Set();
    const unsub=firestore().collection('users').doc(user.uid).collection('blocked').onSnapshot(
      snapshot=>{
        const peers=snapshot.docs.map(doc=>doc.id);
        setBlockedUsers(peers);
        const fresh=peers.filter(peer=>!synced.has(peer)&&/^[A-Za-z0-9_:-]{1,128}$/.test(peer)&&peer!==user.uid);
        for(let i=0;i<fresh.length;i+=64){
          const batch=fresh.slice(i,i+64);
          for(const peer of batch)synced.add(peer);
          void mediaRequest('/account-number',{op:'dmBlockSync',peers:batch}).catch(()=>{for(const peer of batch)synced.delete(peer)});
        }
      },
      error=>console.warn('Blocked users:',error.message)
    );
    return unsub;
  },[user?.uid]);
  async function unblockUser(uid){
    if(!user?.uid||!uid)return;
    try{
      const record=firestore().collection('users').doc(user.uid).collection('blocked').doc(uid);
      await record.delete();
      try{await mediaRequest('/account-number',{op:'dmBlock',peer:uid,blocked:false});}
      catch(error){await record.set({createdAt:firestore.FieldValue.serverTimestamp()});throw error;}
      Alert.alert(ui("تم"),ui("أزلنا هذا الحساب من قائمة الحظر لديك"));
    }catch(error){Alert.alert(ui("تعذر إلغاء الحظر"),uiError(error))}
  }
  function deleteAccount(){go('deleteAccount')}
  async function saveProfile(u,label,editing=false){
    if(!u?.uid)throw new Error(ui("يرجى تسجيل الدخول أولًا"));
    if(!editing&&(await firestore().collection('users').doc(u.uid).get()).exists)return;
    const displayName=(label||u.displayName||ui("مستخدم")).trim();
    if(!displayName||displayName.length>35)throw new Error(ui("اسم المستخدم يجب أن يكون بين 1 و35 حرفًا"));
    const update={displayName,updatedAt:firestore.FieldValue.serverTimestamp()};
    await firestore().collection('users').doc(u.uid).set(update,{merge:true});
    if(auth().currentUser?.uid===u.uid)setName(displayName);
  }
  function phoneAuthMessage(e){
    if(/billing[-_ ]not/i.test(`${e?.code||''} ${e?.message||''}`)){
      return appText('رموز SMS غير متاحة حاليًا لأن الفوترة غير مفعّلة لدى مزوّد تسجيل الدخول.');
    }
    switch(e?.code){
      case 'auth/invalid-phone-number': return appText('رقم الهاتف غير صحيح. تحقق من رمز الدولة والرقم.');
      case 'auth/too-many-requests': return appText('محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.');
      case 'auth/quota-exceeded': return appText('تم تجاوز حد رسائل التحقق. حاول لاحقًا.');
      case 'auth/invalid-verification-code': return appText('رمز التحقق غير صحيح.');
      case 'auth/code-expired': return appText('انتهت صلاحية الرمز. اطلب رمزًا جديدًا.');
      case 'auth/network-request-failed': return appText('تعذر الاتصال بالشبكة. تحقق من الإنترنت.');
      default: return e?.message||'حدث خطأ في التحقق. حاول مرة أخرى.';
    }
  }
  async function phoneLogin(){
    if(busy)return;
    if(!accepted)return Alert.alert(appText('الشروط'),appText('وافق على الشروط أولاً'));
    if(!name.trim()||name.trim().length>35)return Alert.alert(ui("الاسم"),appText('أدخل اسمًا من 1 إلى 35 حرفًا'));
    const local=phone.replace(/\D/g,'').replace(/^0+/,'');
    if(local.length<7||local.length>15)return Alert.alert(appText('الهاتف'),appText('أدخل رقم هاتف صحيح من 7 إلى 15 رقمًا'));
    Keyboard.dismiss();
    setBusy(true);setAuthError('');
    try{const c=await auth().signInWithPhoneNumber(COUNTRIES[country][1]+local);setConfirmation(c);setSmsCode('');go('verify')}
    catch(e){const message=phoneAuthMessage(e);setAuthError(message);Alert.alert(appText('تعذر إرسال SMS'),uiError(message))}
    finally{setBusy(false)}
  }
  async function verifySms(){
    if(busy)return;
    if(!confirmation||!/^\d{6}$/.test(smsCode.trim()))return Alert.alert(appText('رمز SMS'),appText('أدخل ستة أرقام'));
    profileSetupRef.current=true;
    setBusy(true);setAuthError('');
    try{
      const credential=await confirmation.confirm(smsCode.trim());
      // A valid SMS code must not be reported as invalid if Firestore is unavailable.
      try{await saveProfile(credential.user,name.trim())}
      catch(e){console.warn('Profile save failed:',e.message);Alert.alert(appText('تعذر حفظ الملف الشخصي'),appText('تم تسجيل الدخول بنجاح، لكن تعذر حفظ الاسم مؤقتًا. يمكنك المحاولة لاحقًا.'));}
      setUser(credential.user);setConfirmation(null);
      await openRoomInvitation(credential.user);
    }
    catch(e){const message=phoneAuthMessage(e);setAuthError(message);Alert.alert(appText('فشل التحقق'),uiError(message))}
    finally{profileSetupRef.current=false;setBusy(false)}
  }
  async function googleLogin(){
    if(busy)return;
    if(!accepted)return Alert.alert(appText('الشروط'),appText('وافق على الشروط أولاً'));
    if(!GOOGLE_WEB_CLIENT_ID)return Alert.alert(appText('إعداد Google'),appText('أضف EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID في بيئة EAS، وفعّل Google في Firebase'));
    setBusy(true);setAuthError('');
    try{
      if(Platform.OS==='android')await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog:true});
      const result=await GoogleSignin.signIn();
      if(result.type==='cancelled')return;
      const token=result.data?.idToken||result.idToken;
      if(!token)throw new Error(appText('Google لم يرجع ID Token'));
      const credential=auth.GoogleAuthProvider.credential(token);
      const signed=await auth().signInWithCredential(credential);
      try{await saveProfile(signed.user,signed.user.displayName||name.trim())}
      catch(profileError){console.warn('Google profile sync:',profileError.message)}
      setUser(signed.user);await openRoomInvitation(signed.user);
    }catch(e){if(e?.code!=='SIGN_IN_CANCELLED'&&e?.code!=='12501'){
      const detail=e?.code==='10'?'تعذر التحقق من إعدادات Google لهذا الإصدار.':e?.message||'تعذر تسجيل الدخول باستخدام Google.';setAuthError(uiError(detail));Alert.alert(appText('فشل تسجيل Google'),uiError(detail))
    }}finally{setBusy(false)}
  }
  async function facebookLogin(){
    if(busy)return;
    if(!accepted)return Alert.alert(appText('الشروط'),appText('وافق على الشروط أولاً'));
    if(!FACEBOOK_CONFIGURED)return Alert.alert(appText('إعداد Facebook'),appText('أكمل EXPO_PUBLIC_FACEBOOK_APP_ID وEXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN وإعداد مزود Facebook في Firebase قبل تسجيل الدخول'));
    setBusy(true);setAuthError('');
    try{
      const {LoginManager,AccessToken,AuthenticationToken}=({});
      let credential;
      if(Platform.OS==='ios'){
        const rawNonce=Crypto.randomUUID();
        const hashedNonce=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,rawNonce);
        const response=await LoginManager.logInWithPermissions(['public_profile','email'],'limited',hashedNonce);
        if(response.isCancelled)return;
        const token=await AuthenticationToken.getAuthenticationTokenIOS();
        if(!token?.authenticationToken)throw new Error(appText('Facebook Limited Login لم يرجع رمزًا'));
        credential=auth.FacebookAuthProvider.credential(token.authenticationToken,rawNonce);
      }else{
        const response=await LoginManager.logInWithPermissions(['public_profile','email']);
        if(response.isCancelled)return;
        const token=await AccessToken.getCurrentAccessToken();
        if(!token?.accessToken)throw new Error(appText('Facebook لم يرجع Access Token'));
        credential=auth.FacebookAuthProvider.credential(token.accessToken);
      }
      const signed=await auth().signInWithCredential(credential);
      try{await saveProfile(signed.user,signed.user.displayName||name.trim())}
      catch(profileError){console.warn('Facebook profile sync:',profileError.message)}
      setUser(signed.user);await openRoomInvitation(signed.user);
    }catch(e){if(e?.code!=='SIGN_IN_CANCELLED'&&e?.code!=='12501'){
      const detail=e?.message||'راجع Facebook App ID وإعداد Firebase';setAuthError(uiError(detail));Alert.alert(appText('فشل تسجيل Facebook'),uiError(detail))
    }}
    finally{setBusy(false)}
  }
  async function logout(){
    try{await auth().signOut();if(FACEBOOK_CONFIGURED){try{({}).LoginManager.logOut()}catch(_e){}}setBalance({welcome:WELCOME,purchased:0,owner:0});setPayoutDrafts([]);setSupportLog([]);setReceived(0);setSpent(0);go('login')}
    catch(e){Alert.alert(ui("تعذر الخروج"),uiError(e))}
  }

  async function createRoom(kind,title,previous=null,event=null,reservedRef=null,arenaFromGames=false){
    if(creatingRoom.current)return;
    if(!user?.uid)return Alert.alert(ui("الحساب"),ui("سجّل الدخول أولًا"));
    const host=(broadcastName.trim()||name?.trim()||user.displayName?.trim()||'Clipi').slice(0,35);
    const label=(title.trim()||host).slice(0,55);
    const cameraPreview=kind==='video'&&!document.hidden?prepareRoomCamera(loadRoomMediaRuntime().createLocalVideoTrack):null;
    const opening={name:label,type:kind,cancelled:false,cameraPreview};
    const active=()=>!opening.cancelled&&auth().currentUser?.uid===user.uid;
    const ref=previous?null:(reservedRef||firestore().collection('rooms').doc());
    let handedOff=false;
    creatingRoom.current=opening;setOpeningRoom(opening);setBusy(true);
    try{
      await retryOpeningStep(()=>supportRequest('supervisorStart'),active);
      if(!active())return;
      let room;
      if(previous){
        room=await retryOpeningStep(()=>openPreviousBroadcast(firestore(),mediaRequest,previous,user.uid,host,firestore.FieldValue.serverTimestamp()),active);
      }else{
        const data={name:label,type:kind,ownerUid:user.uid,ownerName:host,createdAt:firestore.FieldValue.serverTimestamp(),status:'open'};
        room=await retryOpeningStep(()=>createReservedRoom(firestore(),ref,data),active);
      }
      if(!room)return;
      if(!active()){
        if(!previous&&auth().currentUser?.uid===user.uid)await firestore().collection('rooms').doc(room.id).update({status:'closed'});
        return;
      }
      setOpeningRoom(null);
      setInviteRoomId(inviteAll?room.id:null);setInviteAll(false);setBroadcastName('');
      if(arenaFromGames){setArenaStudioOrigin(false);showPage('arenaEntry');}
      handedOff=enterRoom({...room,cameraPreview,initialGame:kind==='audio'?draftGame:null,...(arenaFromGames?{arenaMenuEntryToken:crypto.randomUUID()}: {})})===true;setDraftGame(null);
      const notice=message=>setActiveRoom(current=>current?.id===room.id?{...current,entryNotice:message}:current);
      void assignDraftCover(room.id).catch(()=>notice(appText('تعذّر حفظ غلاف البث')));
      if(!previous){
        void mediaRequest('/account-number',{op:'roomTag',room:room.id,...(event?{language:event.language,topic:event.topic}:myTags),event:event?.id})
          .then(()=>setEventRevision(v=>v+1)).catch(()=>notice(appText('تعذّر حفظ إعدادات البث')));
      }
    }catch(e){
      if(!opening.cancelled&&auth().currentUser?.uid===user.uid)setOpeningRoom({...opening,error:uiError(e),retry:()=>createRoom(kind,title,previous,event,ref)});
    }finally{if(!handedOff)cameraPreview?.stop();creatingRoom.current=null;setBusy(false)}
  }
  useEffect(()=>{
    if(!user?.uid)return;
    let revision=0;
    function openChangedInvitation(){
      const attempt=++revision;
      const account=auth().currentUser;
      if(account?.uid===user.uid&&roomInvitationId(location)){
        void openRoomInvitation(account,()=>attempt===revision);
      }
    }
    window.addEventListener('hashchange',openChangedInvitation);
    return ()=>{
      revision++;
      window.removeEventListener('hashchange',openChangedInvitation);
    };
  },[user?.uid]);
  async function openRoomInvitation(account,isMounted=()=>true){
    const isCurrent=()=>isMounted()&&auth().currentUser?.uid===account.uid;
    if(!isCurrent())return;
    if(location.pathname==='/delete-account'){go('deleteAccount');return}
    const target=new URL(location.href);
    const open=target.searchParams.get('open');
    if(open==='games'){
      target.searchParams.delete('open');
      window.history.replaceState(window.history.state,'',target);
      showPage('games');
      return;
    }
    if(open==='liveOptions'||open==='rooms'){
      target.searchParams.delete('open');
      window.history.replaceState(window.history.state,'',target);
      go(open);
      return;
    }
    if(['account','entrances','vip','services'].includes(open)){
      target.searchParams.delete('open');
      window.history.replaceState(window.history.state,'',target);
      if(open!=='account'){
        setPremiumView({origin:open==='entrances'?'store':'profile',service:open==='entrances'?'collection':open==='vip'?'vip':'',viaCatalog:false});
        go('premiumServices');
      }else go('profile');
      return;
    }
    const publicGame=/^\/play\/(ludo|jackaroo|pool)\/?$/.exec(location.pathname)?.[1];
    const invite=gameInvitation(location)||(publicGame?{kind:publicGame,code:''}:null);
    if(invite){
      setTableInvite(invite);
      go('profileGames');return;
    }
    const id=roomInvitationId(location);
    const isCurrentInvite=()=>isCurrent()&&roomInvitationId(location)===id;
    if(id===helpRoom.id){enterRoom(helpRoom);return;}
    if(id){
      try{
        let target=id;
        let room=(await firestore().collection('rooms').doc(target).get()).data();
        if(room?.status!=='open'){
          const current=await mediaRequest('/room-control',{op:'currentBroadcast',roomId:id});
          if(current.session){target=current.session;room=(await firestore().collection('rooms').doc(target).get()).data()}
        }
        if(!isCurrentInvite())return;
        if(room?.status==='open'){
          const link=new URL(location.href);
          const offerHostCall=link.searchParams.get('hostCall')==='1';
          if(offerHostCall){link.searchParams.delete('hostCall');history.replaceState(history.state,'',link)}
          enterRoom({...room,id:target,offerHostCall});
          return;
        }
      }catch(error){
        console.warn('Room invitation could not be loaded:',error.code||error.message);
      }
      if(isCurrentInvite()){
        setActiveRoom(null);
        setMini(false);
        setDiscoveryFilter('audio');
        go('rooms');
        Alert.alert(ui('تعذر فتح الغرفة'),ui('قد تكون الغرفة مغلقة أو الرابط غير متاح الآن.'));
      }
      return;
    }
    if(isCurrent())go(pageRef.current==='profile'?'profile':'home');
  }
  function openRoomParticipantProfile(person){
    if(!activeRoom||!user||blockedUsers.includes(person.uid))return;
    roomProfileOrigin.current={page:pageRef.current,author:shortAuthor,list:peopleList};
    setRoomProfileUid(person.uid);
    setMini(true);
    if(person.uid===user.uid){go('profile');return}
    setShortAuthor({...person,name:person.name||ui('مستخدم كليبي')});
    go('shortAuthor');
  }
  function returnToRoom(){
    const origin=roomProfileOrigin.current;
    if(origin){
      roomProfileOrigin.current=null;
      profileTrail.current=[];
      setRoomProfileUid(null);
      setShortAuthor(origin.author);
      setPeopleList(origin.list);
      showPage(origin.page);
    }
    setMini(false);
  }
  async function enterRoomById(){
    const number=normalizeRoomNumber(roomSearch);
    if(!/^\d{7,15}$/.test(number))return;
    const uid=user.uid;
    try{
      const {room:id}=await mediaRequest('/account-number',{op:'findRoomNumber',number});
      const room=id===helpRoom.id?helpRoom:(await firestore().collection('rooms').doc(id).get()).data();
      if(auth().currentUser?.uid!==uid||pageRef.current!=='rooms')return;
      if(room?.status==='open'&&!blockedUsers.includes(room.ownerUid)){
        enterRoom({...room,id});
        return;
      }
      Alert.alert(appText('معرّف الغرفة'),appText('الغرفة أو البث غير متاح الآن.'));
    }catch(error){
      if(auth().currentUser?.uid===uid&&pageRef.current==='rooms'){
        Alert.alert(appText('تعذر البحث عن الغرفة'),uiError(error));
      }
    }
  }
  function enterRoom(room){
    if(room.ownerUid&&blockedUsers.includes(room.ownerUid))return Alert.alert(ui('المضيف ضمن قائمة الحظر لديك'));
    setRoomProfileUid(null);roomProfileOrigin.current=null;
    if(room.status==='closed')return Alert.alert(ui("غرفة مغلقة"),ui("هذه الغرفة مغلقة الآن"));
    previousPage.current=['room','loading','login'].includes(pageRef.current)?'home':pageRef.current;setMini(false);
    setActiveRoom({...room,host:room.ownerName||room.host||'مضيف',owner:room.ownerUid||room.owner});go(previousPage.current);
    return true;
  }
  function closeMyRoom(room){
    if(!user?.uid||room.ownerUid!==user.uid)return;
    Alert.alert(ui("إغلاق الغرفة"),ui("سيُمنع إرسال رسائل جديدة إلى الغرفة بعد إغلاقها، وتبقى الرسائل السابقة محفوظة للإشراف. هل توافق؟"),[
      {text:ui("إلغاء"),style:'cancel'},
      {text:ui("إغلاق"),style:'destructive',onPress:async()=>{
        try{await firestore().collection('rooms').doc(room.id).update({status:'closed'});
          if(MEDIA_CONFIGURED)void mediaRequest('/close-room',{roomId:room.id,session:crypto.randomUUID()}).catch(()=>Alert.alert(ui("تعذر إنهاء بث الغرفة على الخادم")));if(activeRoom?.id===room.id){setActiveRoom(null);go('rooms')}}
        catch(e){Alert.alert(ui("تعذر الإغلاق"),uiError(e))}
      }}]);
  }
  function purchase(pack){
    const usd=pack/DIAMONDS_PER_USD;
    if(paymentMethod==='usd')Alert.alert(ui("معاينة شراء"),fmt(pack)+ui(' ماسة بسعر $')+usd+ui('. الدفع الحقيقي غير مربوط.'));
    else{const rate=Number(piRate);if(!Number.isFinite(rate)||rate<=0)return Alert.alert(ui("سعر PI"),ui("أدخل سعر PI الحالي بالدولار"));Alert.alert(ui("معاينة PI"),fmt(Math.round(usd*DIAMONDS_PER_PI_USD))+ui(' ماسة مقابل ')+(usd/rate).toFixed(6)+ui(' PI وفق السعر المدخل. يتغير سعر PI من حين إلى آخر، ولا يتم تحصيل أي دفع.'))}
  }
  function header(title,back=()=>go('home')){return <View style={S.header}><TouchableOpacity onPress={back}><Text style={S.white}>{ui("❮ رجوع")}</Text></TouchableOpacity><Text style={S.headerTitle}>{title}</Text>{page!=='wallet'&&page!=='earningsWallet'&&<TouchableOpacity onPress={()=>go('wallet')}><Text style={S.gold}>{SHOW_UNRELEASED_DEMOS?'💎 '+fmt(total):'💎 '+ui('المحفظة')}</Text></TouchableOpacity>}</View>}
  function nav(){
    const items=[
      {id:'home',icon:'⌂',label:ui('الرئيسية')},
      {id:'rooms',icon:'◫',label:ui('الغرف')},
      {id:'create',icon:'+',label:ui('رفع فيديو')},
      {id:'myVideos',icon:'▤',label:ui('فيديوهاتي')},
      {id:'profile',icon:'◎',label:ui('حسابي')}
    ];
    const current=page.startsWith('profile')||['accountSettings','accountLanguage','earningsWallet'].includes(page)?'profile':page;
    return <ClipiDock items={items} page={page==='premiumServices'?premiumView.origin:current} onNavigate={destination=>{
      if(destination==='home'||destination==='rooms'){setDiscoveryFilter('all');setRoomSearch('')}
      if(destination==='notifications')openNotifications();
      else if(destination==='rooms')openBroadcastPage('rooms');
      else go(destination==='create'?'uploadShort':destination);
    }}/>;
  }
  function layout(title,children,back){return <View style={S.page}><StatusBar barStyle="dark-content"/>{header(title,back)}<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.content}>{children}</ScrollView>{nav()}</View>}
  const visibleNumber=identity?.uid===user?.uid?identity:null;
  const onFollowChange=()=>setFollowRevision(n=>n+1);
  function openListedPerson(person){
    if(!person.uid||blockedUsers.includes(person.uid))return;
    profileTrail.current.push({page,author:shortAuthor,list:peopleList});
    setPeopleList(null);
    if(person.uid===user.uid){showPage('profile');return}
    setShortAuthor(person);showPage('shortAuthor');
  }
  function backFromListedProfile(){
    const previous=profileTrail.current.pop();
    if(previous){
      setShortAuthor(previous.author);
      setPeopleList(previous.list);showPage(previous.page);
    }else if(visitingRoomProfile)returnToRoom();
    else go('home');
  }
  function openMessages(peer=null){
    dmOrigin.current=pageRef.current;
    dmFromInbox.current=false;
    setDmPeer(peer);
    showPage('messages');
  }
  const socialProfile=owner=>({request:mediaRequest,locale,fromRoom:!!activeRoom&&mini&&roomProfileUid===owner,
    owner,viewer:user?.uid,viewerName:name||user?.displayName,viewerAvatar:avatar,
    followRevision,onFollowChange,list:peopleList,onList:setPeopleList,onPerson:openListedPerson,onMessages:openMessages,blocked:blockedUsers});
  async function visitLiveRoom(roomId){
    const uid=user?.uid;
    if(!uid)return;
    if(activeRoom?.id===roomId){returnToRoom();return}
    if(activeRoom?.ownerUid===uid){Alert.alert(appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'));return}
    try{
      const snap=await firestore().collection('rooms').doc(roomId).get();
      if(auth().currentUser?.uid!==uid)return;
      if(!snap.exists||snap.data()?.status!=='open'){Alert.alert(appText('انتهى البث'));return}
      enterRoom({...snap.data(),id:roomId});
    }catch(e){Alert.alert(appText('تعذر الاتصال'),uiError(e))}
  }
  const shortPlayerProps={getCurrentViewer:()=>auth().currentUser?.uid,translate:appText,liveRooms:rooms.filter(r=>!blockedUsers.includes(r.ownerUid)),
    onVisitLive:room=>visitLiveRoom(room.id),followRevision,onFollowChange,followLabels:menu,
    viewer:{uid:user?.uid,name:name||user?.displayName||'مستخدم كليبي',avatar,canModeratePosts:supervision?.manage===true},
    playable:!activeRoom,gifts:roomVideoGifts,onWallet:()=>go('wallet'),onShop:()=>go('wallet'),
    onReport:(id,comment=null)=>{setReportComment(comment);setInitialShort(id);go('reportShort');}
  };
  const myProfile=(draft,style)=><View style={S.card}><AccountPhoto avatar={emojiDraft||avatar} onPress={pickAccountPhoto} label={ui("اختيار صورة من الاستوديو")}/><Text style={[S.title,{backgroundColor:"#28163F",padding:8,borderRadius:8},style]}><Text selectable={!!draft} dataSet={draft?{clipiSelectable:'true'}:undefined}>{draft||ui("مستخدم")}</Text> {ownerDemo?'👑':''}</Text><Text style={S.gold}>{appText('معرّف الحساب')}: {visibleNumber?.number?<Text selectable dataSet={{clipiSelectable:'true'}}>{visibleNumber.number}</Text>:'…'}</Text>{SHOW_UNRELEASED_DEMOS&&<Text style={S.big}>💎 {fmt(total)}</Text>}<Text style={S.white}>{ui(equipped.frame)}</Text><Text style={S.white}>{ui(equipped.ride)}</Text>{SHOW_UNRELEASED_DEMOS&&<Text style={S.muted}>{appText("دعم تجريبي تم إرساله: ")}{fmt(spent)}{ui(" ماسة")}</Text>}</View>;

  function policyLinks(privacy,terms){return <View style={S.row}>
    <Small title={privacy} onPress={()=>setPolicy('privacy')}/>
    <Small title={terms} onPress={()=>setPolicy('terms')}/>
  </View>}
  function signInFrame(children){
    return <div className="clipi-pearl-login" lang={locale} dir={appText(words.direction)} style={{flex:1,display:'flex',flexDirection:'column',overflow:'auto'}}>
      <style>{`
        .clipi-pearl-login {background:radial-gradient(ellipse at 15% 8%,#ffffff 0%,transparent 48%),radial-gradient(ellipse at 92% 70%,#d6f0e9 0%,transparent 52%),linear-gradient(145deg,#fff,#edf4f5 40%,#fff 64%,#e7f6f0);font-family:system-ui,sans-serif}
        .clipi-pearl-login .clipi-pearl-cover {border-radius:30px;overflow:hidden;box-shadow:0 10px 28px #47796e25,0 0 0 2px #fff,inset 0 0 15px #fff;position:relative}
        .clipi-pearl-cover::after {content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:linear-gradient(135deg,#ffffff80 0%,transparent 38%,#ffffff25 70%,transparent);box-shadow:inset 0 2px 5px #fff}
        .clipi-pearl-login .clipi-pearl-card {background:linear-gradient(150deg,#fff 8%,#f7fafb 42%,#fff 64%,#edf6f3 92%)!important;border:1px solid #fff;box-shadow:0 12px 32px #417d6f25,0 0 0 1px #d5e5df,inset 0 0 0 3px #ffffff99}
        .clipi-pearl-card [role=button]:not([role=checkbox]) {box-shadow:0 4px 10px #276e6026,inset 0 2px 3px #ffffff8c;border-radius:18px}
        .clipi-pearl-card .clipi-language-trigger {border:1px solid #b3dbd2}
      `}</style>
      <View style={{flexGrow:1,flexShrink:0,justifyContent:'center',backgroundColor:'transparent',padding:22}}><div className="clipi-pearl-cover"><LoginCover image={brandIcon}/></div><View style={{backgroundColor:'transparent',marginTop:14}}><div className="clipi-pearl-card" style={{display:'flex',flexDirection:'column',padding:18,borderRadius:30,gap:5}}>
        {location.pathname==='/delete-account'&&<Text style={S.white}>{ui('سجّل الدخول لطلب حذف حسابك وبياناته.')} · Liddawiw@gmail.com</Text>}
        {showPiLogin&&<TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:accepted}} onPress={()=>setAccepted(value=>!value)}>
          <Text style={S.white}>{accepted?'☑':'☐'} {ui('أوافق على شروط الخدمة وقواعد المجتمع')}</Text></TouchableOpacity>}
        {children}
        {!!authError&&<Text accessibilityLiveRegion="polite" style={S.white}>{uiError(authError,words.error)}</Text>}
        <LanguageDropdown selected={locale} onPick={pickLocale} label={appText(words.change)}/>
        {policyLinks(words.privacy,words.terms)}</div></View>
      </View>
    </div>;
  }
  const ownerContent=useOwnerPublicContent(mediaRequest,user?.uid);
  useEffect(()=>{
    if(!user?.uid||page==='loading'||page==='login'||registrationAge.form)return;
    const link=notificationLink(location);
    if(link){
      link.url.searchParams.delete('open');link.url.searchParams.delete('notification');
      history.replaceState(history.state,'',link.url);
      openNotifications(link.id);return;
    }
    const url=new URL(location.href);
    const kind=url.searchParams.get('notice'),target=url.searchParams.get('target');
    if(!['message','follow','audioLive','videoLive'].includes(kind))return;
    const destination=notificationDestination({kind,target});if(!destination)return;
    url.searchParams.delete('notice');url.searchParams.delete('target');
    window.history.replaceState(window.history.state,'',url);
    openNotice(destination);
  },[user?.uid,page,registrationAge.form]);
  function renderPage(){
    if(openingRoom&&user)return <OpeningRoomStage room={openingRoom} onBack={leaveOpeningRoom} error={openingRoom.error} onRetry={openingRoom.retry}/>;
  if(registrationAge.form)return registrationAge.form;
  if(page==='earningsWallet')return <EarningsWalletScreen key={user.uid} request={supportRequest} onBack={()=>go('wallet')}/>;
  if(page==='loading'||restoringPi)return <View style={[S.page,{justifyContent:'center',alignItems:'center'}]}><Text style={S.title}>clipi · {appText(words.wait)}</Text>{restoreRetry&&restoringPi&&<Text style={S.muted}>{appText('تعذر الاتصال')}</Text>}</View>;
  if(!user||page==='login')return signInFrame(<>
    <Text style={S.title}>{appText(words.intro)}</Text>
    {showPiLogin?
      <Btn color="#11685b" title={busy?words.wait:words.pi} disabled={busy||(!accepted&&location.pathname!=='/delete-account')} onPress={loginWithPi}/>:
      <>
        <a style={{textAlign:'center',padding:14,borderRadius:18,color:'white',background:'#11685b',fontWeight:700,textDecoration:'none'}} href={(inPiNetFrame?'pi://':'https://')+'clipi5129.pinet.com'+location.pathname+location.search+location.hash} target="_top">
          {localizeRaw('المتابعة عبر Pi Browser')}
        </a>
        {inPiNetFrame&&<Text style={S.muted}>{localizeRaw('إذا احتجت إلى تثبيت Pi Browser، اضغط زر التنزيل أعلى صفحة PiNet.')}</Text>}
      </>}
    {location.pathname!=='/delete-account'&&<PiAccountGuide locale={locale} inPiBrowser={inPiBrowser}/>}
  </>);
  if(page==='notifications')return <View style={{flex:1,minHeight:0}}>
    <NotificationCenter key={user.uid} uid={user.uid} request={mediaRequest} model={notificationModel} onBack={closeNotifications} onOpen={openNotice} highlight={noticeHighlight}
      consent={user.uid.startsWith('pi:')?<PiNotificationSettings key={user.uid} locale={locale}/>:null}/>
    {nav()}
  </View>;
  if(page==='home'&&welcomeSeen!==user.uid)return <WelcomeScreen onDone={finishWelcome}/>;
  if(page==='home')return <><ShortVideoHome roomLabels={menu} onOpenGames={openGames} onAuthor={(uid,authorName,clip,own,authorAvatar)=>{
    setInitialShort(clip);
    if(own || uid===user.uid){go('profile');return;}
    setRoomProfileUid(null);setShortAuthor({uid,name:authorName,avatar:authorAvatar});go('shortAuthor');
  }} {...shortPlayerProps} translate={ui} key={user?.uid} dock={nav()} initialId={initialShort} initialComments={noticeComments} onInitialCommentsOpened={()=>setNoticeComments(null)} request={mediaRequest} endpoint={MEDIA_ENDPOINT}
    onOpenLive={id=>{if(id)setInitialShort(id);openBroadcastPage('liveOptions');}}
    onOpenMarket={user.uid.startsWith('pi:')?id=>{if(id)setInitialShort(id);openMarket()}:undefined}/>
    <DailyLoginRewards key={user.uid} request={supportRequest}/></>;
  if(page==='arenaPublic'&&user?.uid?.startsWith('pi:'))return <ArenaPublicLobby key={user.uid} uid={user.uid} request={mediaRequest} onExit={()=>showPage('arenaEntry')}/>;
  if(page==='arenaEntry'&&user?.uid?.startsWith('pi:')){
    const current=isEligibleArenaRoom(activeRoom,user.uid,blockedUsers,helpRoom.id)?activeRoom:null;
    return <HubScreen title={ui('ساحة كليبي')} action={{label:menu.back,onPress:returnToArenaGames}} dock={nav()}><ArenaEntryLobby rooms={eligibleArenaRooms(rooms,user.uid,blockedUsers,helpRoom.id)} activeRoom={current} hostBlocked={!!activeRoom&&activeRoom.ownerUid===user.uid&&!current} roomError={roomError} onEnter={enterArenaRoom} onResume={()=>enterArenaRoom(current)} onStandalone={()=>showPage('arenaPublic')} onCreate={prepareArenaBroadcast}/></HubScreen>;
  }
  if(page==='games'||page==='game'||page==='profileGames')return <HubScreen title={menu.games}
    action={{label:menu.back,onPress:page==='games'?closeGames:()=>go('profile')}} dock={nav()}>
    {page==='profileGames'&&<HubRows items={[{label:ui('عجلة الفواكه التدريبية'),onPress:()=>go('practiceWheel')}]}/>}
    <ProfileGames invitation={tableInvite} onDismissInvitation={dismissTableInvite} key={user.uid}
      uid={user.uid} name={name||user.displayName} request={mediaRequest} onOpenArena={user.uid.startsWith('pi:')?openArenaFromGames:undefined}/>
  </HubScreen>;
  if(page==='liveOptions'){
    function openRooms(kind){
      setDiscoveryFilter(kind);setRoomSearch('');go('rooms');
    }
    return <HubScreen title={menu.startBroadcast} action={{label:menu.back,onPress:()=>go('home')}} dock={nav()}>
      <HubRows items={[
        {label:menu.voiceRooms,onPress:()=>openRooms('audio')},
        {label:menu.liveBroadcast,onPress:()=>openRooms('video')}
      ]}/>
    </HubScreen>;
  }
  if(page==='reportShort')return <HelpCenter key={user.uid+'report'+initialShort} request={supportRequest} newId={()=>crypto.randomUUID()} initialKind={reportComment?'comment':'video'} reportedComment={reportComment} initialSubject={reportComment?initialShort:MEDIA_ENDPOINT+'/#short='+initialShort} onBack={()=>go('home')}/>;
  if(page==='uploadShort')return <ShortUpload viewer={{uid:user?.uid,name:name||user?.displayName||'مستخدم كليبي',avatar}} key={user?.uid} endpoint={MEDIA_ENDPOINT} request={mediaRequest} getToken={()=>auth().currentUser.getIdToken()}
    onClose={()=>go('home')} onDone={id=>{if(id){setInitialShort(id);go('home');}else go('myVideos');}}/>;
  const hostField=<View>
    {(page==='create'?roomType:discoveryFilter)==='video'&&page!=='previousRooms'&&
      <Text style={{color:theme.ink,fontWeight:'700'}}>{locale==='ar'?liveCameraRule.ar:liveCameraRule.en}</Text>}
    {((page==='create'?roomType:discoveryFilter)==='audio'||page==='previousRooms')&&<RoomGamePicker preview kind={draftGame} choose={setDraftGame}/>}
    <TouchableOpacity disabled={busy} accessibilityRole="button" accessibilityLabel={appText('غلاف البث')} onPress={chooseDraftCover} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:10}}>
      {!!draftCover&&<Image accessible={false} source={{uri:draftCover}} style={{width:76,height:47,borderRadius:8}} resizeMode="cover"/>}
      <Text style={{color:theme.ink,fontWeight:'700'}}>{appText(draftCover?'تغيير غلاف البث':'اختيار غلاف البث')}</Text>
    </TouchableOpacity>
    {!!draftCover&&<ProgramButton disabled={busy} label={appText('إزالة الغلاف')} onPress={()=>setDraftCover(null)}/>}
    <ProgramOptions value={myTags} choose={setTags}/><EventEditor tags={myTags} request={mediaRequest} locale={locale} onCreated={()=>setEventRevision(v=>v+1)}/><BroadcastName label={menu.broadcasterName} value={broadcastName} onChange={setBroadcastName} disabled={busy}/>
    <CircleChoice label={broadcastWords(locale).friends} checked={inviteAll} disabled={busy} onPress={()=>setInviteAll(value=>!value)}/></View>;
  if(page==='previousRooms')return <HubScreen title={menu.previousRooms} action={{label:menu.back,onPress:()=>openBroadcastPage('rooms')}} dock={nav()}>
    <PreviousRooms db={firestore()} uid={user.uid} request={mediaRequest} hostField={hostField} menu={menu} locale={locale} busy={busy}
      onResume={room=>createRoom(room.type,room.name,room)}/>
  </HubScreen>;
  if(page==='rooms'){
    const query=roomSearch.trim().toLowerCase();
    const visibleRooms=rooms.filter(r=>(!searchTags.language||searchTags.language===r.language)&&(!searchTags.topic||searchTags.topic===r.topic)&&r.status==='open'&&!blockedUsers.includes(r.ownerUid)
      &&(discoveryFilter==='all'||(r.type==='video'?'video':'audio')===discoveryFilter)
      &&(!query||r.name?.toLowerCase().includes(query)||r.id.toLowerCase().includes(query)));
    const copy={
      all:menu.roomAll,voiceRooms:menu.voiceRooms,voice:ui('غرفة صوتية'),live:menu.liveBroadcast,
      create:discoveryFilter==='video'?menu.startBroadcast:menu.createRoom,
      createNote:discoveryFilter==='all'?menu.roomStudioNote:null,search:ui('ابحث بالاسم أو معرّف الغرفة'),
      empty:ui('لا توجد غرف مطابقة'),close:ui('إغلاق غرفتي'),untitled:ui('الغرفة'),
      welcome:ui('🎁 هدية ترحيبية'),welcomeNote:ui('👑 إطار ملكي فاخر · 🏎️ سيارة فاخرة')
    };
    return <HubScreen title={ui('الغرف')} dock={nav()}>
      <RoomDiscovery extraDiscovery={<View><ProgramOptions all value={searchTags} choose={setSearchTags}/>
        <UpcomingRooms uid={user.uid} locale={locale} events={events.filter(e=>!blockedUsers.includes(e.owner)&&(discoveryFilter==='all'||e.type===discoveryFilter)&&(!searchTags.language||e.language===searchTags.language)&&(!searchTags.topic||e.topic===searchTags.topic)&&(!query||e.name.toLowerCase().includes(query))).sort((a,b)=>Number(b.id===noticeEvent)-Number(a.id===noticeEvent))}
          onRemind={e=>changeEvent('eventRemind',e,!e.interested)} onCancel={e=>changeEvent('eventCancel',e)} onStart={e=>createRoom(e.type,e.name,null,e)}/></View>} helpRoom={helpRoom} helpImage={helpCoverImage} hostField={discoveryFilter==='all'?null:hostField} copy={copy} userId={user?.uid} rooms={visibleRooms} error={roomError}
        filter={discoveryFilter} onFilter={setDiscoveryFilter} search={roomSearch} onSearch={setRoomSearch} onSearchById={enterRoomById}
        busy={busy} onCreate={()=>{
          if(discoveryFilter==='all'){go('create');return;}
          createRoom(discoveryFilter,broadcastName);
        }} onEnter={room=>{if(!openBroadcastOutsideFrame(roomInvitationUrl(location.origin,room.id)))enterRoom(room)}} onClose={closeMyRoom}/>
      <HubRows items={[{label:menu.previousRooms,onPress:()=>go('previousRooms')}]}/>
    </HubScreen>;
  }
  if(page==='create')return <RoomStudio hostField={hostField} name={roomName} setName={setRoomName} kind={roomType} setKind={setRoomType} onStart={()=>createRoom(roomType,roomName,null,null,null,arenaStudioOrigin)} onClose={()=>{if(arenaStudioOrigin){setArenaStudioOrigin(false);go('arenaEntry');}else go('home')}} busy={busy} copy={{close:ui("رجوع"),title:ui("إنشاء غرفة"),name:ui("اسم الغرفة"),mode:ui("نوع الغرفة"),audio:ui("🎙 صوت"),video:ui("📹 فيديو"),start:ui("فتح الغرفة"),note:ui("الغرفة عامة للمستخدمين المسجلين.")}}/>;
  if(!SHOW_UNRELEASED_DEMOS&&['wallet','earningsWallet','diamondShop'].includes(page))return <HubScreen title={ui('المحفظة')} action={{label:ui('رجوع'),onPress:()=>go('profile')}} dock={nav()}><DiamondWallet key={user.uid} uid={user.uid} openPacks={page==='diamondShop'} onEarnings={()=>go('earningsWallet')} onHelp={()=>go('help')}/></HubScreen>;
  if(page==='wallet')return layout(ui("محفظة Clipi").replace(/Clipi/gi,'clipi'),<><View style={S.card}><Text style={S.title}>{ui("💎 الرصيد التجريبي")}</Text><Text style={S.big}>{fmt(total)}</Text><Text style={S.white}>{ui("هدية الترحيب: ")}{fmt(wallet.welcome)}</Text><Text style={S.white}>{ui("المشتَرى: ")}{fmt(wallet.purchased)}</Text>{ownerDemo&&<Text style={S.gold}>{ui("معاينة المالك: ")}{fmt(wallet.owner)}</Text>}</View><Text style={S.title}>{ui("طريقة الشراء")}</Text><View style={S.row}><Btn title={ui("💵 دولار")} color={paymentMethod==='usd'?PINK:theme.sea} onPress={()=>setPaymentMethod('usd')}/><Btn title="🪙 PI" color={paymentMethod==='pi'?PINK:theme.sea} onPress={()=>setPaymentMethod('pi')}/></View>{paymentMethod==='pi'&&<><Text style={S.label}>{ui("سعر PI بالدولار (يدوي للمعاينة)")}</Text><TextInput style={S.input} keyboardType="decimal-pad" value={piRate} onChangeText={setPiRate} placeholder={ui("مثال: 0.50")}/></>}{PACKS.map(pack=><View key={pack} style={S.shop}><View style={{flex:1}}><Text style={S.gold}>💎 {fmt(paymentMethod==='pi'?Math.round((pack/DIAMONDS_PER_USD)*DIAMONDS_PER_PI_USD):pack)}</Text><Text style={S.white}>{paymentMethod==='usd'?`${(pack/DIAMONDS_PER_USD).toFixed(2)}`:Number(piRate)>0?`${((pack/DIAMONDS_PER_USD)/Number(piRate)).toFixed(6)} PI`:ui("أدخل سعر PI")}</Text></View><Small title={ui("شراء")} color={PINK} onPress={()=>purchase(pack)}/></View>)}<Text style={S.muted}>{ui("الأسعار المرجعية: 1 دولار = 1,000 ماسة، وما يعادل 1 دولار من PI = 1,200 ماسة. يتغير سعر PI صعودًا وهبوطًا من حين إلى آخر؛ أدخل سعر PI الحالي بالدولار للمعاينة، ولا يُحدَّث السعر تلقائيًا. زر شراء للمعاينة فقط ولا يتم خصم أي أموال. الربط بمتجر Apple / Google ومعالجة PI يحتاجان إعدادات دفع فعلية.")}</Text></>);
  if(page==='earnings')return layout(appText('أرباح المضيف'),<><Btn title={appText("💼 فتح محفظة النقاط")} onPress={()=>go('earningsWallet')}/>
    <View style={S.card}>
      <Text style={S.title}>{appText("🎁 الدعم التجريبي: ")}{fmt(received)} 💎</Text>
      <Text style={S.big}>{appText("💰 القابل للسحب: $0.00")}</Text>
      <Text style={S.muted}>{appText("رصيد الهدايا لا يساوي أرباحًا ممولة. لن يكتمل السحب إلا بعد ربط خادم مالي، والتحقق من الهوية، ومزود تحويل معتمد.")}</Text>
      <Btn title={appText("🌍 اختيار قناة السحب")} onPress={()=>go('payout')}/>
    </View>
    <Text style={S.title}>{appText("سجل الدعم داخل المعاينة")}</Text>
    {supportLog.map(x=><View key={x.id} style={S.panel}>
      <Text style={S.white}>{x.gift} — {fmt(x.value)} 💎</Text>
      <Text style={S.muted}>{appText("المضيف: ")}{x.host}{appText(" · المصدر: ")}{x.source.owner?appText('رصيد مالك'):x.source.welcome?appText('ترحيبي'):appText('مدفوع')}</Text>
    </View>)}
  </>);

  if(page==='payout')return layout(appText('قنوات سحب الأرباح'),<>
    <View style={S.panel}>
      <Text style={S.gold}>{appText("التحويل المالي غير مفعّل")}</Text>
      <Text style={S.muted}>{appText("هذه شاشة اختيار وتجهيز طلب، لا تتم عبرها أي مدفوعات أو إيداعات. يجب التحقق من اعتماد المزود في دولة المستفيد أولًا.")}</Text>
      <Text style={S.white}>{appText("الرصيد القابل للسحب: $0.00")}</Text>
    </View>
    <Text style={S.label}>{appText("الدولة / البلد")}</Text>
    <View style={S.choiceWrap}>
      {PAYOUT_COUNTRIES.map(c=><TouchableOpacity key={c[0]} onPress={()=>choosePayoutCountry(c[0])} style={[S.choice,payoutCountry===c[0]&&S.choiceActive]}>
        <Text style={S.white}>{appText(c[1])}</Text>
      </TouchableOpacity>)}
    </View>
    {payoutCountry==='OTHER'&&<TextInput style={S.input} placeholder={appText("اسم الدولة")} value={payoutOtherCountry} onChangeText={setPayoutOtherCountry}/>}
    <Text style={S.muted}>{appText("البلد المختار: ")}{appText(payoutCountryInfo[1])}{appText(" · العملة المرجعية: ")}{payoutCountryInfo[2]}{appText(" (دون احتساب صرف فعلي)")}</Text>
    <Text style={S.label}>{appText("طريقة الاستلام")}</Text>
    <View style={S.row}>
      <Btn title={appText("📱 محفظة هاتف")} color={payoutMethod==='wallet'?PINK:theme.sea} onPress={()=>setPayoutMethod('wallet')}/>
      <Btn title={appText("🏦 بنك / IBAN")} color={payoutMethod==='bank'?PINK:theme.sea} onPress={()=>setPayoutMethod('bank')}/>
    </View>
    {payoutMethod==='wallet'?<>
      <Text style={S.label}>{appText("المحفظة")}</Text>
      <View style={S.choiceWrap}>{payoutOptions.map(option=><TouchableOpacity key={option} onPress={()=>setPayoutProvider(option)} style={[S.choice,payoutProvider===option&&S.choiceActive]}>
        <Text style={S.white}>{appText(option)}</Text>
      </TouchableOpacity>)}</View>
      {(payoutProvider.includes('أخرى')||payoutProvider.includes('أخرى -'))&&<TextInput style={S.input} placeholder={appText("اسم المحفظة الأخرى")} value={payoutOtherProvider} onChangeText={setPayoutOtherProvider}/>}
      <Text style={S.label}>{appText("رقم الهاتف المرتبط بالمحفظة (مع رمز الدولة)")}</Text>
      <TextInput style={S.input} value={payoutAccount} onChangeText={setPayoutAccount} keyboardType="phone-pad" placeholder={appText("مثال: +9627...")}/>
    </>:<>
      <Text style={S.label}>{appText("اسم البنك (أي بنك في الدولة المختارة)")}</Text>
      <TextInput style={S.input} value={payoutBankName} onChangeText={setPayoutBankName} placeholder={appText("أدخل اسم البنك كما هو رسميًا")}/>
      <Text style={S.label}>{appText("رقم الحساب / IBAN")}</Text>
      <TextInput style={S.input} value={payoutAccount} onChangeText={setPayoutAccount} autoCapitalize="characters" placeholder={appText("IBAN أو رقم الحساب")}/>
      <Text style={S.label}>{appText("SWIFT / BIC (اختياري في المعاينة)")}</Text>
      <TextInput style={S.input} value={payoutSwift} onChangeText={setPayoutSwift} autoCapitalize="characters" placeholder={appText("رمز البنك")}/>
    </>}
    <Text style={S.label}>{appText("الاسم القانوني للمستفيد")}</Text>
    <TextInput style={S.input} value={payoutHolder} onChangeText={setPayoutHolder} placeholder={appText("كما هو مسجل بالمحفظة أو البنك")}/>
    <Text style={S.label}>{appText("المبلغ المطلوب بالدولار (تجريبي)")}</Text>
    <TextInput style={S.input} keyboardType="decimal-pad" value={payoutAmount} onChangeText={setPayoutAmount} placeholder="0.00"/>
    <Btn title={appText("حفظ مسودة طلب السحب فقط")} onPress={createPayoutDraft}/>
    <Text style={S.muted}>{appText("لا تتاح الموافقة أو التحويل حتى يكون لديك رصيد مستحق تم تأكيده من الخادم، مع التحقق من الهوية والبلد والأهلية ورسوم التحويل.")}</Text>
    {payoutDrafts.length>0&&<Text style={S.title}>{appText("مسودات الطلبات في هذه الجلسة")}</Text>}
    {payoutDrafts.map(d=><View key={d.id} style={S.panel}>
      <Text style={S.white}>{d.country} · {d.provider} · ${d.amount.toFixed(2)}</Text>
      <Text style={S.muted}>{d.masked} · {d.status}</Text>
    </View>)}
  </>,()=>go('earnings'));

  const cosmeticStoreProps={
    request:mediaRequest,
    onClearLegacyRide:()=>setEquipped(v=>v.ride?{...v,ride:'',entryStyle:0}:v),
    onLookChange:()=>setFollowRevision(value=>value+1),
  };
  if(page==='inventory')return <HubScreen title={ui('مقتنياتي')} action={{label:ui("رجوع"),onPress:()=>go('profile')}} dock={nav()}>
    <Text accessibilityLiveRegion="polite" style={S.muted}>{ui('ما عندك مقتنيات في هذا القسم بعد.')}</Text>
  </HubScreen>;
  if(page==='premiumNumbers')return <HubScreen title={ui('أرقام مميزة')} action={{label:ui("رجوع"),onPress:()=>go('profile')}} dock={nav()}>
    <ClipiCollection copy={{store:ui("أرقام مميزة"),numbers:ui("أرقام مميزة"),owned:ui("مقتنياتي"),buy:ui("شراء"),equip:ui("تفعيل"),retry:ui("إعادة تحميل الأرقام"),translate:ui}}
      identity={visibleNumber} error={numberError} onNumber={numberAction}/>
  </HubScreen>;
  if(page==='store'||page==='royalPreviews')return <HubScreen title={ui(page==='royalPreviews'?'مؤثرات الدخول':'متجر كليبي')} action={{label:ui("رجوع"),onPress:()=>go('profile')}} dock={nav()}>
    <ClipiStore key={user.uid+'|'+page} uid={user.uid} name={name} avatar={avatar} {...cosmeticStoreProps}
      initialTab={page==='royalPreviews'?'entrances':'frames'} other={<HubRows items={[
        {label:ui('خدمات كليبي'),onPress:()=>openPremium('')},{label:ui('أرقام مميزة'),onPress:()=>go('premiumNumbers')},
      ]}/>}/>
  </HubScreen>;
  if(page==='ownerConsole'&&supervision?.manage===true)return <HubScreen title={ui('لوحة تحكم المالك')} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}>
    <OwnerConsole key={user.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} credentials={async()=>{
      const account=auth().currentUser;
      if(account?.uid!==user.uid)throw Error('انتهت جلسة الدخول');
      const token=await account.getIdToken();
      if(auth().currentUser?.uid!==user.uid)throw Error('انتهت جلسة الدخول');
      return token;
    }} translate={ui} links={[
      ...(user.uid.startsWith('pi:')?[['منح الألماس التجريبي','founderTestDiamondGrant']]:[]),['إدارة الحسابات','accountModeration'],['الإشراف والبلاغات','supervisors'],['الوكالات','agencies'],['مركز المضيف','hostCenter'],['مؤثرات الدخول','royalPreviews'],['VIP','vipBenefits'],['الحقيبة','inventory'],['الغرف','rooms'],
    ].map(([label,page])=>[label,()=>go(page)])}/>
  </HubScreen>;
  if(page==='gifts')return layout(ui("الهدايا"),<><Text style={S.muted}>{ui("الهدايا تُرسل من داخل غرفة صوت أو فيديو")}</Text><GiftCatalogPanel baseGifts={roomVideoGifts} translate={ui}>{gifts=><View style={S.giftGrid}>{gifts.map(g=><View key={g[3]} style={S.giftTile}><GiftMark gift={g} size={22}/><Text style={S.giftName}>{(locale==='ar'?g[7]?.nameAr:g[7]?.nameEn)||ui(g[1])}</Text><Text style={S.giftCost}>{g[2]} 💎</Text></View>)}</View>}</GiftCatalogPanel><Btn title={ui("استعراض الغرف")} onPress={()=>go('rooms')}/></>);
  if(page==='marketplace'&&user.uid.startsWith('pi:'))return <HubScreen title={ui('سوق كليبي')}
    action={{label:visitingRoomMarket?ui('العودة للغرفة'):menu.back,onPress:closeMarket}} dock={nav()}>
    <Marketplace uid={user.uid} seller={marketView?.seller} productId={marketView?.productId} request={mediaRequest}
      rooms={rooms.filter(room=>!blockedUsers.includes(room.ownerUid))} onMessage={openMessages} onLive={visitLiveRoom}/>
  </HubScreen>;
  if(page==='messages')return <DirectMessages key={user.uid+'|'+(dmPeer?.uid||'inbox')} uid={user.uid} peer={dmPeer}
    blocked={blockedUsers} request={mediaRequest} dock={dmPeer?null:nav()} onSelect={peer=>{dmFromInbox.current=true;setDmPeer(peer);}}
    onBack={()=>{
      if(dmPeer&&dmFromInbox.current)setDmPeer(null);
      else showPage(dmOrigin.current);
    }}/>;
  if(page==='shortAuthor' && shortAuthor)return <HubScreen title={shortAuthor.name} action={{label:visitingRoomProfile&&!profileTrail.current.length?ui('العودة للغرفة'):ui('رجوع'),onPress:backFromListedProfile}} dock={nav()}>
    <AccountHub socialProfile={socialProfile(shortAuthor.uid)} name={shortAuthor.name} avatar={shortAuthor.avatar} copy={menu} photoLabel={shortAuthor.name}
      numberActions={supervision?.manage&&shortAuthor.uid.startsWith('pi:')&&<OwnerProfileActions key={shortAuthor.uid} uid={shortAuthor.uid} request={mediaRequest}
      onNumberChanged={onFollowChange} onPhotoRemoved={()=>{
        setShortAuthor(current=>current?.uid===shortAuthor.uid?{...current,avatar:'👤'}:current);
        onFollowChange();
      }}/>}/>
    <HubRows items={[{label:ui('نبذة شخصية'),onPress:()=>go('authorDetails')},{label:ui('لحظات'),onPress:()=>go('authorMoments')},
      ...(shortAuthor.uid.startsWith('pi:')&&user.uid.startsWith('pi:')?[{label:ui('بيع وشراء محلي ودولي'),onPress:()=>openMarket(shortAuthor.uid)}]:[]),
      ...((supervision?.manage||supervision?.supervise)&&shortAuthor.uid!=='clipi:official'?
        [{label:ui('إدارة الحساب'),onPress:()=>go('authorModeration')}]:[])]}/>
    <ProfileCommunity key={'showcase|'+shortAuthor.uid} page="profileShowcase" uid={user.uid} owner={shortAuthor.uid} request={mediaRequest}/>
    <HubRows items={[{label:ui('الفيديوهات'),onPress:()=>showPage('authorClips')}]}/>
  </HubScreen>;
  if(page==='authorClips'&&shortAuthor)return <HubScreen title={shortAuthor.name} action={{label:menu.back,onPress:()=>showPage('shortAuthor')}} dock={nav()}>
    <ProfileShorts playerProps={shortPlayerProps} key={user.uid+'|'+shortAuthor.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} authorUid={shortAuthor.uid} translate={ui}/>
  </HubScreen>;
  if(page==='premiumGift'&&supervision?.manage)return <HubScreen title={ui('إهداء امتياز')} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}>
    <PremiumGift key={user.uid} uid={user.uid}/>
  </HubScreen>;
  if(page==='vipBenefits')return <HubScreen title={ui('VIP')} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}/>;
  if(page==='premiumServices'&&premiumView.service==='collection')return <HubScreen title={ui('متجر كليبي')} action={{label:menu.back,onPress:backFromPremium}} dock={nav()}>
    <ClipiStore key={user.uid} uid={user.uid} name={name} avatar={avatar} {...cosmeticStoreProps} other={<PremiumServices service="" onSelect={service=>setPremiumView({...premiumView,service,viaCatalog:true})}/>}/>
  </HubScreen>;
  if(page==='premiumServices')return <HubScreen key={premiumView.service} title={ui('خدمات كليبي')} action={{label:menu.back,onPress:backFromPremium}} dock={nav()}>
    <PremiumServices service={premiumView.service} onSelect={service=>setPremiumView({...premiumView,service,viaCatalog:true})}
      uid={user.uid} name={name||user.displayName} avatar={avatar} onExisting={id=>go(id==='equipment'?'profileGames':id==='tickets'?'hostCenter':'store')}/>
  </HubScreen>;
  if(page==='practiceWheel')return <HubScreen title={menu.games} action={{label:menu.back,onPress:()=>go('profileGames')}} dock={nav()}><PracticeWheel/></HubScreen>;
  if(page==='agencies')return <HubScreen title={menu.agencies} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}><AgencyScreen key={user.uid} request={mediaRequest}/></HubScreen>;
  if(page==='myAgency')return <HubScreen title={ui('وكالتي')} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}>
    <MyAgencyScreen key={user.uid} request={mediaRequest}/>
  </HubScreen>;
  const profileSections={family:['profileFamily','عائلتي'],profileDetails:['profileDetails','نبذة شخصية'],
    authorDetails:['profileDetails','نبذة شخصية'],profileBadges:['profileBadges','شاراتي'],profileDaily:['profileDaily','تسجيل الحضور اليومي'],
    profileGifts:['profileGifts','ميداليات الهدايا']};
  if(profileSections[page]){
    const [section,title]=profileSections[page];
    const isOwn=page!=='authorDetails';
    return <HubScreen title={ui(title)} action={{label:menu.back,onPress:()=>go(isOwn?'profile':'shortAuthor')}} dock={nav()}>
      <ProfileCommunity key={page+'|'+user.uid+'|'+(isOwn?'':shortAuthor?.uid)} page={section} uid={user.uid}
        owner={isOwn?user.uid:shortAuthor?.uid} request={mediaRequest} isOwn={isOwn} rooms={rooms.filter(room=>!blockedUsers.includes(room.ownerUid))}
        enterRoom={enterRoom} edit={()=>go('profileEdit')} openFamily={()=>go('family')} openBadges={()=>go('profileBadges')}
        openInventory={()=>go('inventory')} onMoments={()=>go(isOwn?'profileMoments':'authorMoments')}/>
    </HubScreen>;
  }
  if(page==='profileMoments'||(page==='authorMoments'&&shortAuthor)){
    const isOwn=page==='profileMoments';
    const back=()=>go(isOwn?'profile':'shortAuthor');
    return <HubScreen title={ui('لحظات')} action={{label:menu.back,onPress:back}} dock={nav()}>
      <ProfileMoments key={page+'|'+(isOwn?user.uid:shortAuthor.uid)} uid={user.uid} owner={isOwn?undefined:shortAuthor.uid}
        request={mediaRequest} openClips={isOwn?()=>go('profileClips'):back} openUpload={()=>go('uploadShort')}/>
    </HubScreen>;
  }
  if(page==='myVideos'||page==='profileClips')return <HubScreen title={ui('فيديوهاتي')} action={{label:menu.back,onPress:()=>go(page==='myVideos'?'home':'profile')}} dock={nav()}>
    <ProfileShorts playerProps={shortPlayerProps} key={user.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} translate={ui}/>
  </HubScreen>;
  if(page==='profilePrivacy'||page==='profileMessageSettings'||page==='accountLanguage'||page==='profileAbout')return <HubScreen
    title={page==='accountLanguage'?menu.changeLanguage:ui(({profilePrivacy:'إعدادات الخصوصية',profileMessageSettings:'إعدادات الرسائل',profileAbout:'عن كليبي'})[page])}
    action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}>
    {page==='accountLanguage'&&<LanguageDropdown selected={locale} onPick={pickLocale} label={menu.changeLanguage}/>}
    {page==='profileAbout'&&<><Text style={S.title}>clipi · Live &amp; Clips</Text><HubRows items={[
      {label:ui('شروط الخدمة'),onPress:()=>setPolicy('terms')},
      {label:ui('سياسة الخصوصية'),onPress:()=>setPolicy('privacy')},
    ]}/></>}
    {page==='profileMessageSettings'&&<HubRows items={[{label:ui('الرسائل'),onPress:()=>openMessages()}]}/>}
    {page==='profileMessageSettings'&&<HubRows items={[{label:ui('الإشعارات'),onPress:()=>openNotifications()}]}/>}
    {page==='profileMessageSettings'&&user.uid.startsWith('pi:')&&<PiNotificationSettings key={user.uid} locale={locale}/>}
    {['profilePrivacy','profileMessageSettings'].includes(page)&&<View style={S.card}>
      <Text style={S.title}>{ui('الحسابات المحظورة')} · {blockedUsers.length}</Text>
      {!blockedUsers.length&&<Text style={S.muted}>{ui('لا توجد حسابات محظورة')}</Text>}
      {blockedUsers.map(uid=><View key={uid} style={S.panel}>
        <Text style={S.muted}>{uid.slice(0,14)}…</Text><Small title={ui('إلغاء الحظر')} onPress={()=>unblockUser(uid)}/>
      </View>)}
      {page==='profilePrivacy'&&<Small title={ui('سياسة الخصوصية')} onPress={()=>setPolicy('privacy')}/>}
    </View>}
  </HubScreen>;
  if(page==='profile')return <HubScreen title={menu.account} backAction={profileTrail.current.length||visitingRoomProfile?{label:profileTrail.current.length?menu.back:ui('العودة للغرفة'),onPress:backFromListedProfile}:null}
    action={{label:menu.settings,onPress:()=>go('accountSettings')}} dock={nav()}>
    <AccountHub onPhoto={pickAccountPhoto} photoLabel={ui('اختيار صورة من الاستوديو')} name={name||user?.displayName||ui('مستخدم')} avatar={avatar} number={visibleNumber?.number}
      socialProfile={socialProfile(user.uid)} copy={menu} nativeProfileBrand
      numberActions={supervision?.manage&&<OwnerProfileActions key={user.uid} uid={user.uid} request={mediaRequest} onNumberChanged={({number})=>{
        setIdentity(current=>current?.uid===user.uid?{...current,number}:current);
        onFollowChange();
      }}/>}/>
    <ProfileCommunity key={'showcase|'+user.uid} page="profileShowcase" uid={user.uid} owner={user.uid} request={mediaRequest}/>
    <HubRows items={[
      ...(user.uid.startsWith('pi:')?[{label:ui('بيع وشراء محلي ودولي'),onPress:()=>openMarket()}]:[]),
      {label:ui('مؤثرات الدخول'),onPress:()=>go('royalPreviews')},
      {label:ui('أرقام مميزة'),onPress:()=>go('premiumNumbers')},
      {label:ui('تفاصيل الملف الشخصي'),onPress:()=>go('profileDetails')},
    ]}/>
    <ClipiProfileMenu key={user.uid} uid={user.uid} onNavigate={destination=>{
      if(destination==='profileFriends')setPeopleList('friends');
      else if(destination==='messages')openMessages();
      else if(destination==='premium')openPremium();
      else if(destination==='profileFamily')go('family');
      else if(destination==='notifications')openNotifications();
      else if(destination==='rooms')openBroadcastPage('rooms');
      else go(destination);
    }} adminItems={[
      ...(supervision?.manage===true?[{label:ui('لوحة تحكم المالك'),onPress:()=>go('ownerConsole')}]:[]),
      ...(supervision?.manage||supervision?.supervise?[{label:ui(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')+(supervision.unread?' · '+supervision.unread:''),onPress:()=>go('supervisors')}]:[]),
      ...(supervision?.manage?[{label:ui('إهداء امتياز'),onPress:()=>go('premiumGift')}]:[]),
    ]}/>
  </HubScreen>;
  if(page==='hostCenter')return <HubScreen title={menu.host} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}>
    <AccountHub onPhoto={pickAccountPhoto} photoLabel={ui("اختيار صورة من الاستوديو")} name={name||user?.displayName||ui("مستخدم")} avatar={avatar} number={visibleNumber?.number}
      balance={rooms.filter(r=>r.status==='open'&&r.ownerUid===user?.uid).length} copy={{balance:ui("غرفي المفتوحة"),photo:ui("الصورة الشخصية")}} unit="♫"
      shortcuts={[{icon:'＋',label:ui("إنشاء غرفة"),onPress:()=>go('create')},{icon:'◇',label:ui("المحفظة"),onPress:()=>go('wallet')}]}
      settings={[{label:ui("استعراض الغرف"),onPress:()=>openBroadcastPage('rooms')},{label:ui("الإعدادات"),onPress:()=>go('accountSettings')},
        ...[['audio','بيانات البث الصوتي'],['video','بيانات البث الحي'],['gifts','ألماس Pi المستلم من الهدايا']].map(([key,label])=>
          ({label:ui(label),onPress:()=>go('hostReport-'+key)}))]}/>
  </HubScreen>;
  if(['hostReport-audio','hostReport-video','hostReport-gifts'].includes(page))return <HubScreen title={menu.host} action={{label:menu.back,onPress:()=>go('hostCenter')}} dock={nav()}>
    <HostCenterReport key={page+'|'+user.uid} request={mediaRequest} section={page.slice('hostReport-'.length)}/>
  </HubScreen>;
  if(page==='founderTestDiamondGrant'&&supervision?.manage===true&&user.uid.startsWith('pi:'))return <HubScreen title={ui('منح الألماس التجريبي')} action={{label:menu.back,onPress:()=>go('ownerConsole')}} dock={nav()}>
    <FounderTestDiamondGrant key={user.uid} request={mediaRequest} newId={()=>crypto.randomUUID()}/>
  </HubScreen>;
  if(['accountModeration','authorModeration'].includes(page)&&(supervision?.manage||supervision?.supervise)){
    const target=page==='authorModeration'?shortAuthor:undefined;
    return <HubScreen title={ui('إدارة الحساب')} action={{label:menu.back,onPress:()=>go(target?'shortAuthor':'accountSettings')}} dock={nav()}>
      <AccountModeration key={target?.uid??user.uid} target={target} request={mediaRequest} newId={()=>crypto.randomUUID()}
        onPhotoRemoved={uid=>{setShortAuthor(current=>current?.uid===uid?{...current,avatar:'👤'}:current);onFollowChange();}}/>
    </HubScreen>;
  }
  if(page==='supervisors'&&(supervision?.manage||supervision?.supervise))return <HubScreen title={appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')} action={{label:menu.back,onPress:()=>go('accountSettings')}} dock={nav()}>
    <Supervisors key={user.uid} request={supportRequest} manage={supervision.manage} newId={()=>crypto.randomUUID()} preview={clip=><video controls playsInline preload="none" style={{width:'100%',maxHeight:250}} src={'/shorts/media/'+encodeURIComponent(clip)}/>}/>
  </HubScreen>;
  if(page==='help'||page==='deleteAccount')return <HelpCenter key={user.uid+page} request={supportRequest}
    newId={()=>crypto.randomUUID()} lang={locale} initialKind={page==='deleteAccount'?'deletion':null} onBack={()=>go('accountSettings')}/>;
  if(page==='accountSettings'||page==='supervisors'){
    return <HubScreen title={menu.settings} action={{label:menu.back,onPress:()=>go('profile')}} dock={nav()}>
      <LanguageDropdown selected={locale} onPick={pickLocale} label={menu.changeLanguage}/>
      <HubRows items={[
        ...(supervision?.manage||supervision?.supervise?[{label:appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')+(supervision.unread?' · '+supervision.unread:''),onPress:()=>go('supervisors')}]:[]),
        ...(supervision?.manage||supervision?.supervise?[{label:ui('إدارة الحسابات'),onPress:()=>go('accountModeration')}]:[]),
        ...(supervision?.failed?[{label:appText('تحديث صلاحيات الحساب'),onPress:retryAccess}]:[]),
        {label:menu.edit,onPress:()=>go('profileEdit')},

        {label:ui('صندوق الوارد والدعم'),onPress:()=>go('help')},
        {label:ui('طلب حذف الحساب'),destructive:true,onPress:deleteAccount},
        {label:ui('سياسة الخصوصية'),onPress:()=>setPolicy('privacy')},
        {label:ui('شروط الخدمة'),onPress:()=>setPolicy('terms')},
        {label:ui('مشاركة Clipi').replace(/Clipi/gi,'clipi'),onPress:()=>Share.share({message:location.origin+'/'}).catch(()=>Alert.alert(ui('تعذرت المشاركة')))},
        ...(SHOW_UNRELEASED_DEMOS?[
          {label:ui('الألعاب'),onPress:()=>go('profileGames')},
          {label:ui('الهدايا'),onPress:()=>go('gifts')},
          {label:ui('أرباح المضيف'),onPress:()=>go('earnings')}
        ]:[]),
        {label:ui('تسجيل الخروج'),destructive:true,onPress:logout},
      ]}/>
    </HubScreen>;
  }
  if(page==='profileEdit')return layout(menu.edit,<><ProfileNameEditor key={user?.uid} uid={user?.uid} initialName={name||user?.displayName||''} ui={ui} preview={myProfile} onSave={async(label,style)=>{
    await saveProfile(user,label,true);
    if(emojiDraft)await saveAccountPhoto(user,emojiDraft,label);
    await mediaRequest('/account-number',{op:'shortProfileSocial',owner:user.uid,profile:{name:label},nameStyle:style});
  }}><Text style={S.label}>{ui("الصورة الرمزية")}</Text><View style={S.giftGrid}>{AVATARS.map(a=><TouchableOpacity key={a} style={S.avatarChoice} onPress={()=>{if(!pickingPhoto.current)setEmojiDraft(a)}}><Text style={{fontSize:29}}>{a}</Text></TouchableOpacity>)}</View></ProfileNameEditor><View style={S.panel}><Text style={S.title}>{ui("🚫 الحسابات المحظورة (")}{blockedUsers.length})</Text>{blockedUsers.length===0?<Text style={S.muted}>{ui("لا توجد حسابات محظورة")}</Text>:blockedUsers.map(uid=><View key={uid} style={{marginBottom:9}}><Text style={S.muted}>{ui("المستخدم: ")}{uid.slice(0,14)}...</Text><Btn title={ui("إلغاء الحظر")} color={theme.sea} onPress={()=>unblockUser(uid)}/></View>)}</View><Text style={S.muted}>{ui("حذف الحساب في هذه النسخة غير شامل للمحادثات والبلاغات القديمة، ويجب تشغيل خدمة حذف بيانات كاملة قبل إطلاق التطبيق للعامة.")}</Text><Btn title={ui("حذف حسابي")} color={theme.peach} onPress={deleteAccount}/><Btn title={ui("تسجيل الخروج")} color={theme.secondary} onPress={logout}/></>,()=>go('accountSettings'));
  return <View style={S.page}><Btn title={ui("الرئيسية")} onPress={()=>go('home')}/></View>;
  }
  if(user&&stoppedUid===user.uid)return <View style={[S.page,{padding:28,justifyContent:'center'}]}>
    <Text accessibilityRole="header" style={S.title}>{ui('حسابك موقوف بقرار من إدارة كليبي')}</Text>
    <Btn title={ui('تحديث')} onPress={()=>numbers().catch(e=>Alert.alert(ui('الحساب'),uiError(e)))}/>
    <Btn title={ui('تسجيل الخروج')} onPress={logout}/>
  </View>;
  return <GiftCatalogProvider auth={auth} endpoint={MEDIA_ENDPOINT} request={mediaRequest} userId={user?.uid} owner={supervision?.manage===true}>
    <View style={{flex:1}}>
    <div key={page} data-clipi-page={page} inert={Boolean(activeRoom&&!mini)} aria-hidden={Boolean(activeRoom&&!mini)} style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',overflow:'hidden',isolation:'isolate',zIndex:0,visibility:activeRoom&&!mini?'hidden':'visible',pointerEvents:activeRoom&&!mini?'none':'auto',backgroundColor:theme.canvas}}>
      {page==='home'&&!activeRoom&&user?.uid&&<OwnerHomeContent key={user.uid} content={ownerContent} endpoint={MEDIA_ENDPOINT} locale={locale}/>}
      {(!activeRoom||mini)&&renderPage()}
    </div>
    <PolicyModal page={policy} endpoint={MEDIA_ENDPOINT} onClose={()=>setPolicy(null)}/>
    {activeRoom&&user&&<View style={mini?{position:'absolute',width:1,height:1,overflow:'hidden',opacity:0,pointerEvents:'none'}:[StyleSheet.absoluteFillObject,{zIndex:10,backgroundColor:theme.canvas,overflow:'hidden'}]}><Room key={activeRoom.id} helpCoverImage={helpCoverImage} onHelpCoverChange={setHelpCover} inviteFriends={inviteRoomId===activeRoom.id} room={activeRoom} onParticipantProfile={openRoomParticipantProfile} onVisitLive={visitLiveRoom} onOpenMarket={openMarket} locale={locale} userId={user.uid} username={name||'مستخدم'} avatar={avatar} equipped={equipped} diamonds={available} onWallet={()=>{setMini(true);go("wallet")}} minimized={mini} visitingProfile={visitingRoomProfile||visitingRoomMarket} onMinimize={()=>setMini(true)} onNotifications={()=>openNotifications()} notificationUnread={notificationModel.unread} onExit={()=>{roomProfileOrigin.current=null;setRoomProfileUid(null);setActiveRoom(null);setMini(false)}}/></View>}
    {user?.uid&&<InviteInbox key={user.uid} roomId={activeRoom?.id} locale={locale} blocked={blockedUsers} request={mediaRequest} onJoin={async (id,arenaInviteRound)=>{
      if(activeRoom?.ownerUid===user.uid)throw Error(locale==='ar'?appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'):appText('End your current broadcast before joining another room.'));
      if(id===helpRoom.id){enterRoom(helpRoom);return;}
      const doc=await firestore().collection('rooms').doc(id).get();
      if(auth().currentUser?.uid!==user.uid)throw Error(menu.retry);
      if(!doc.exists||doc.data()?.status!=='open')throw Error(ui('انتهى البث'));
      enterRoom({...doc.data(),id,...(arenaInviteRound?{arenaInviteRound}: {})});
    }}/>}
    {mini&&activeRoom&&<WindowControl label={ui("تكبير الغرفة")} icon="⤢" style={{position:"absolute",right:12,bottom:72}} onPress={returnToRoom}/>}
    {supervision?.manage!==true&&<OwnerMaintenance content={ownerContent?.maintenance} locale={locale}/>}
    </View>
  </GiftCatalogProvider>;
}

const S=StyleSheet.create({
  roomChatMessage:{color:'#fff',fontSize:14,lineHeight:21,fontWeight:'500',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  roomChatAuthor:{color:'#c3ffe4',fontSize:15,fontWeight:'800',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  roomChatGift:{color:'#ffe27d',fontWeight:'900'},
  hostSeat:{alignSelf:'stretch',width:'100%',alignItems:'center',paddingVertical:5},

  micCaption:{color:'#e6e8d8',backgroundColor:'transparent',borderRadius:6,overflow:'hidden',paddingHorizontal:4},
  hostSeatName:{fontWeight:'900',color:'#ffdf93',marginTop:2,fontSize:15},
  videoTag:{backgroundColor:'rgba(14,43,43,.68)',paddingHorizontal:8,borderRadius:12,alignSelf:'center',marginVertical:2},
  videoChrome:{backgroundColor:'rgba(7,26,29,.88)'},
  roomTop:{direction:'ltr',paddingLeft:'max(8px, env(safe-area-inset-left, 0px))',paddingRight:'max(8px, env(safe-area-inset-right, 0px))',paddingTop:'env(safe-area-inset-top, 0px)',paddingBottom:3,backgroundColor:'transparent'},
  onVideo:{color:'#FFF',textShadowColor:'#10241D',textShadowOffset:{width:0,height:1},textShadowRadius:3},
  roomHeaderDetails:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:6,minWidth:0},
  roomTopRow:{direction:'ltr',flexDirection:'row',alignItems:'center',gap:2},roomIdentityCluster:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:4},roomIdentity:{flexShrink:1,minWidth:0,alignItems:'flex-end',paddingHorizontal:3},roomViewerPill:{paddingHorizontal:9,paddingVertical:7,borderRadius:18,borderWidth:1,borderColor:'#8b805b',backgroundColor:'rgba(13,43,44,.85)'},roomViewerText:{color:'#f7f5e8',fontWeight:'800',fontSize:13},liveBadge:{paddingHorizontal:7,paddingVertical:5,borderRadius:7,backgroundColor:'#e64c5a'},liveBadgeText:{color:'#fff',fontWeight:'900',fontSize:11},royalPinned:{marginHorizontal:8,paddingHorizontal:8,paddingVertical:4,borderRadius:12,borderWidth:1,borderColor:'#82744c',backgroundColor:'rgba(14,43,43,.84)'},royalChat:{maxHeight:180,borderRadius:16,borderWidth:1,borderColor:'rgba(197,169,101,.35)',backgroundColor:'rgba(12,42,43,.58)'},roomName:{fontSize:19,fontWeight:'900',color:theme.ink},roomType:{color:theme.secondary,fontSize:11},
  compact:{alignSelf:"center",maxWidth:"100%",paddingVertical:8,paddingHorizontal:13,borderRadius:12},
  orangeInk:{color:theme.ink,textAlign:"center"},
  roomMenuTrigger:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(15,43,43,.84)',borderWidth:1,borderColor:'#766b4c'},
  roomControlGlyph:{fontSize:23,color:theme.ink,fontWeight:'800',},
  roomCloseGlyph:{fontSize:22,color:theme.ink,fontWeight:'800'},
  roomMenuDots:{color:theme.ink,fontSize:30,fontWeight:'700'},
  roomMenuOverlay:{flex:1,alignItems:'flex-end',paddingHorizontal:10,paddingTop:12,backgroundColor:theme.scrim},
  roomMenuPanel:{width:'92%',maxWidth:360,maxHeight:'88%',backgroundColor:theme.glass,padding:18,borderRadius:22,borderWidth:1,borderColor:theme.line},
  roomMenuItems:{flexDirection:'column',flexWrap:'nowrap',justifyContent:'flex-start',gap:0,paddingBottom:8,alignItems:'stretch'},
  roomBottom:{backgroundColor:'rgba(7,29,32,.94)',paddingHorizontal:7,paddingTop:6,paddingBottom:Platform.OS==='ios'?16:9,borderTopLeftRadius:16,borderTopRightRadius:16},
  micPopover:{position:'absolute',width:156,padding:6,borderWidth:1,borderColor:theme.line,borderRadius:16,backgroundColor:theme.glass,elevation:3},
  micPopoverTitle:{color:theme.accent,textAlign:'center',fontSize:13,padding:6,fontWeight:'800'},
  micPopoverAction:{minHeight:40,justifyContent:'center',alignItems:'center',borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:theme.line,backgroundColor:'transparent'},
  joinButton:{width:44,height:44,justifyContent:'center',alignItems:'center',borderRadius:22,marginLeft:4,backgroundColor:'rgba(0,0,0,0.48)'},
  roomActions:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:3,flexWrap:'wrap',paddingTop:4},roomDock:{flexDirection:'row',alignItems:'center',gap:4,paddingBottom:2},
  roomComment:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',paddingEnd:3},
  roomQuickLinks:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center'},
  roomSeatAction:{alignSelf:'flex-end',marginBottom:5},

  choiceWrap:{flexDirection:'row',flexWrap:'wrap',marginVertical:5},choice:{paddingHorizontal:10,paddingVertical:10,borderRadius:12,backgroundColor:theme.paper,margin:3,borderWidth:1,borderColor:theme.line},choiceActive:{backgroundColor:theme.mint,borderColor:GOLD},
  page:{flex:1,backgroundColor:theme.canvas},content:{padding:16,paddingBottom:40},white:{color:theme.ink,fontWeight:'700'},gold:{color:GOLD,fontWeight:'900'},muted:{color:theme.secondary,marginVertical:8,lineHeight:19},title:{color:theme.ink,fontSize:19,fontWeight:'900',marginVertical:10},label:{color:theme.secondary,fontWeight:'800',marginTop:13,marginBottom:6},big:{color:GOLD,fontSize:28,fontWeight:'900',marginVertical:9},input:{backgroundColor:theme.paper,color:theme.ink,padding:13,borderRadius:12,marginVertical:5,borderColor:theme.line,borderWidth:1},btn:{padding:13,borderRadius:12,alignItems:'center',marginVertical:6,minWidth:82},small:{paddingVertical:8,paddingHorizontal:10,borderRadius:10,marginHorizontal:3,alignItems:'center',justifyContent:'center'},header:{paddingTop:48,paddingBottom:15,paddingHorizontal:12,backgroundColor:theme.paper,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomColor:theme.line,borderBottomWidth:1},headerTitle:{color:theme.ink,fontWeight:'900',fontSize:19},card:{backgroundColor:theme.paper,padding:18,borderRadius:16,alignItems:'center',marginVertical:9,borderColor:theme.line,borderWidth:1},panel:{backgroundColor:theme.paper,padding:14,borderRadius:13,marginVertical:9,borderColor:theme.line,borderWidth:1},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',flexWrap:'wrap'},shop:{backgroundColor:theme.paper,padding:12,borderRadius:12,marginBottom:8,flexDirection:'row',alignItems:'center'},avatarChoice:{backgroundColor:theme.paper,padding:10,margin:5,borderRadius:10},hostSettingsShade:{flex:1,backgroundColor:theme.scrim,justifyContent:'flex-end'},hostSettingsPanel:{backgroundColor:theme.paper,padding:18,paddingBottom:34,borderTopLeftRadius:24,borderTopRightRadius:24},hostSettingsHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12,borderBottomColor:theme.line,borderBottomWidth:1,paddingBottom:5},room:{flex:1,minWidth:0,overflow:'hidden'},tiny:{color:theme.secondary,fontSize:10,textAlign:'center',fontWeight:'600'},seatGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',paddingHorizontal:12},seatItem:{width:'24%',alignItems:'center',marginBottom:10},seatRequest:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',backgroundColor:theme.paper,padding:8,marginHorizontal:12,marginBottom:5,borderRadius:12},chat:{flex:1,minHeight:0,overflow:'hidden',marginHorizontal:9,marginBottom:5,borderRadius:10},bubble:{backgroundColor:theme.glass,borderRadius:10,padding:8,alignSelf:'flex-start',marginTop:4},messageInput:{flex:1,minWidth:0,height:42,borderRadius:22,backgroundColor:'rgba(32,65,63,.83)',color:'#f5f6eb',paddingHorizontal:14,textAlign:'right',borderWidth:1,borderColor:theme.line},sendButton:{width:34,height:39,borderRadius:12,backgroundColor:theme.mint,justifyContent:'center',alignItems:'center',marginLeft:7},giftGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',paddingBottom:10},giftTile:{width:'19%',height:72,marginBottom:7,borderRadius:9,backgroundColor:theme.sea,alignItems:'center',justifyContent:'center',padding:2},giftName:{color:theme.ink,fontSize:9,fontWeight:'800',textAlign:'center'},giftCost:{color:GOLD,fontSize:9},
});

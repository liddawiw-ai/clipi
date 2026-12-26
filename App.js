import FounderStepUpModal from './FounderStepUpModal';
import {withFounderStepUp} from './founder-step-up-client.mjs';
import AndroidArenaInvites from './AndroidArenaInvites';
import AndroidArcade,{androidArcadeAvailable} from './AndroidArcade';
import {NotificationBell,NotificationList,NotificationPreferences,useNotificationInbox} from './NotificationCenter';
import PhonePiLinkSettings from './PhonePiLinkSettings';
import {notificationDestination} from './notification-model.mjs';
import {applyRoomReceiveVolume,restoreRoomOutput} from './room-audio-output.mjs';
import ChatStickerPicker,{StickerImage,StickerDraft} from './ChatStickers';
import {quickChatPayload,stickerCaption,validSticker} from './chat-stickers.mjs';
import {retryOpening,createReservedRoom,transientOpeningError} from './android-room-opening.mjs';
import {canRetryAdmission,definitivelyInvalidAccount,observePlayAuthSession,recoverableAdmission,verifyWithRecovery} from './android-admission-retry.mjs';
import {GiftCatalogPanel,GiftCatalogProvider} from './GiftCatalog';
import CustomGiftEffect from './CustomGiftEffect';
import {giftRepeatMs,repeatSeconds,repeatMatches,repeatCatalogueGift,repeatPollBalance,repeatEffectOverlaps,activateRepeat} from './gift-repeat.mjs';
import {roomChatRows,roomGiftLabel,giftQuantityCost,verifiedTrialGiftOutcome} from './room-gift-presentation.mjs';
import LanguageDropdown from './LanguageDropdown';
import SecretInput from './SecretInput';
import {useSocialNotifications} from './SocialNotifications';
import {useMicrophoneRecovery} from './room-microphone';
import {enforceAccountSuspension} from './account-suspension';
import AccountModeration from './AccountModeration';
import AndroidAppUpdate,{getAndroidUpdates,useAutomaticAndroidUpdates} from './AndroidAppUpdate';
import AndroidRoomsBanner from './AndroidRoomsBanner';
import {startVideoPreview} from './video-broadcast-startup.mjs';
import {switchAndroidLiveCamera} from './live-camera-switch.mjs';
import {ClipiSearch,ActivityList} from './DiscoveryScreens';
import {stopShortPlayback} from './short-playback.mjs';
import {communityPath} from './community-path.mjs';
import {createRoundClock} from './greedy-clock.mjs';
import {roomWheelFoods, trainingWheelFoods, trainingWheelAmounts, trainingWheelStartingBalance, trainingWheelTiming, trainingWheelRoundAt, roomWheelPayout, roomWheelPrizeBudget, selectRoomWheelResult, wheelLandingAngle, wheelSectorAngle} from './greedy-room-rules.mjs';
import VegetableWheel,{vegetableWheelSlots} from './VegetableWheel';
import TrialDice,{trialDiceCover} from './TrialDice';
import {uiError,setInterfaceLanguage} from './interface-language.mjs';
import {ui as appText,interfaceLocale,isRTL,subscribeInterface,interfaceRevision,configureInterface} from './interface-language.mjs';
import {useStartInvites,broadcastWords,CircleChoice,RoomAdmins,RoomBans,FriendPicker,InviteInbox,MicFreedom} from './BroadcastFriends';
import RoomHostCard,{useRoomHost} from './RoomHostCard';
import {BroadcastName,PreviousRooms,openPreviousBroadcast} from './BroadcastRooms';
import * as FileSystem from 'expo-file-system';
import {accountLabels} from './AccountLabels';
import PkChallenges from './PkChallenges';
import DirectMessages from './DirectMessages';
import {defaultNameStyle,nameColors,nameSizes,validNameStyle} from './profile-name-style.mjs';
import {PkCameraOff,PkOpponent,PkScore,PkVideoStage,useActivePk} from './PkStage';
import AudioRoomGame,{RoomGamePicker} from './AudioRoomGame';
import WelcomeScreen from './WelcomeScreen';
import ProfileGames from './ProfileGames';
import TrialWallet from './TrialWallet';
import AgencyScreen from './AgencyScreen';
import MyAgencyScreen from './MyAgencyScreen';
import HostCenterReport from './HostCenterReport';
import ClipiProfileMenu from './ClipiProfileMenu';
import ProfileCommunity from './ProfileCommunity';
import ProfileMoments from './ProfileMoments';
import {ProfilePeople} from './ProfilePeople';
import CopyableId from './CopyableId';
import {RoomEntrance,useRoomEntrances} from './RoomEntrance';
import {roomLuckGifts,roomVideoGifts,roomVideoGiftByName} from './room-video-gifts.mjs';
import {ShortVideoHome,ShortUpload} from './ShortVideoHome';
import ProfileShorts from './ProfileShorts';
import GiftMark from './GiftMark';
import GiftFX from './GiftMotion';
import {MusicPicker,MusicPlayback,musicSource} from './AndroidMusic';
import {theme} from './ClipiTheme';
import MicFace from './MicFace';
import {useRegistrationAge} from './RegistrationAge';
import {Supervisors,LiveSupervision,useSupervisorAccess} from './Supervisors';
import OwnerDiamondRecharge from './OwnerDiamondRecharge';
import RechargeAgentAccess from './RechargeAgentAccess';
import RechargeAgents from './RechargeAgents';
import {HelpCenter} from './HelpCenter';
import {LoginCover,RoomStudio,BalanceCard} from './ClipiSurfaces';
import ClipiStore from './ClipiStore';
import PremiumBenefits from './PremiumBenefits';
import ClipiCollection from './ClipiCollection';
import {GiftRecipients, RoomAction, RoomGiftSheet, RoomOption, OwnerTrialGiftResult, RepeatRoomGift} from './RoomControls';
import {RoyalHeaderRow,RoyalVoiceBackdrop,RoyalVideoShade} from './RoyalRoomChrome';
import {royalRoom as royal,roomViewerCount,roomSessionGiftTotal,micSlots} from './royal-room-ui.mjs';
import {giftEditionAllowed,giftEditionPeople,giftRoomRecipient,oppositeEditionGift,phoneOnlyGiftMessage,phoneOnlyGiftNotice} from './gift-edition-policy.mjs';
import {PolicySheet,PolicyModal} from './PolicySheet';
import RoomLiveChat from './RoomLiveChat';
import {liveCameraRule} from './RoomTermsNotice';
import {normalizeRoomNumber,AccountPhoto, AccountHub, ClipiDock, HubRows, HubScreen, RoomDiscovery} from './ClipiHub';
import {choosePhoto,chooseChatPhoto} from './photo';
import {ChatPhotoDraft,ProtectedChatPhoto} from './ChatPhoto';
import {chatDraftValid,isChatPhotoId} from './chat-photo.mjs';
import {Image} from 'react-native';
import {useRoomSession} from './useRoomSession';
import React,{useEffect,useRef,useState,useSyncExternalStore,useCallback} from 'react';
import {AppState,View,TextInput,ScrollView,StyleSheet,Alert,Animated,BackHandler,Keyboard,KeyboardAvoidingView,Platform,SafeAreaView,StatusBar,Dimensions,useWindowDimensions,Easing,Share,Clipboard,Modal,InteractionManager,Linking,PermissionsAndroid} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import {SafeAreaProvider, SafeAreaView as InsetsView} from 'react-native-safe-area-context';
import DiamondShop from './DiamondShop';
import EarningsWalletScreen from './EarningsWalletScreen';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
// Load the native media stack only when a room needs it.
let roomMediaRuntime;
function loadRoomMediaRuntime(){
  if(!roomMediaRuntime){
    const livekit=require('@livekit/react-native');
    livekit.registerGlobals();
    const {AudioPresets,ConnectionQuality,ConnectionState,RoomEvent,Track,createLocalVideoTrack}=require('livekit-client');
    const {RTCView}=require('@livekit/react-native-webrtc');
    roomMediaRuntime={...livekit,RTCView,ConnectionQuality,ConnectionState,RoomEvent,Track,createLocalVideoTrack,voiceRoomOptions:{publishDefaults:{audioPreset:AudioPresets.speech,red:true,dtx:false}}};
  }
  return roomMediaRuntime;
}

const helpRoom=Object.freeze({id:'clipi-admin-help',type:'audio',status:'open',ownerUid:'',name:'غرفة أدمن كليبي',ownerName:'غرفة المساعدة الرسمية'});
const MAINNET_MEDIA_ENDPOINT='https://clipi-mainnet.liddawiw.workers.dev';
const PLAY_STORE_TEST=Platform.OS==='android'&&Constants.expoConfig?.extra?.playStore===true;
// The standalone voice Worker does not implement mobile room control or account admission.
const MEDIA_ENDPOINT=PLAY_STORE_TEST?MAINNET_MEDIA_ENDPOINT:
  process.env.EXPO_PUBLIC_CLIPI_MEDIA_URL?.trim().replace(/\/+$/,'')||MAINNET_MEDIA_ENDPOINT;
configureInterface(MEDIA_ENDPOINT,'ar',{
  read:code=>FileSystem.readAsStringAsync(FileSystem.cacheDirectory+'clipi-ui-v1-'+code+'.json'),
  write:(code,data)=>FileSystem.writeAsStringAsync(FileSystem.cacheDirectory+'clipi-ui-v1-'+code+'.json',data)
},accountLabels);
const MEDIA_CONFIGURED=/^https:\/\//i.test(MEDIA_ENDPOINT);

const {width:WIDTH,height:HEIGHT}=Dimensions.get('window');
const PINK=theme.peach,GOLD=theme.gold;
const WELCOME=100,OWNER_DEMO=100000000;
// Hide financial/game/gift simulations in release builds. They remain available for development testing.
const SHOW_UNRELEASED_DEMOS=__DEV__;
const DIRECT_ANDROID=Platform.OS==='android'&&Constants.expoConfig?.extra?.internalAndroidApk===true;
const nativeAndroidChannel=getAndroidUpdates()?.channel;
const ANDROID_TRIAL_DIAMONDS=DIRECT_ANDROID||PLAY_STORE_TEST||['production','facebook-direct-63'].includes(nativeAndroidChannel);
const SHOW_GREEDY_STAR=SHOW_UNRELEASED_DEMOS||ANDROID_TRIAL_DIAMONDS;
const roomWheelTitle=(rtl,practice)=>PLAY_STORE_TEST
  ?(rtl?'كريدي ستار · لعبة الخضار':'Greedy Star · Vegetable Wheel')
  :rtl?'لعبة الخضار':practice?'Vegetable Wheel':'Greedy Star';
// Initialize Firestore only when an authenticated feature needs it.
// ضع Web OAuth Client ID من Firebase/Google Cloud بعد تفعيل Google.
const GOOGLE_WEB_CLIENT_ID=Constants.expoConfig?.extra?.googleWebClientId||'';
const FACEBOOK_CONFIGURED=Constants.expoConfig?.extra?.facebookConfigured===true;
const roomGiftsWithLuckPreview=[...roomVideoGifts,...roomLuckGifts];
// Decorative luck previews only: no paid stakes, prizes, points, wallet changes or cash value.

const GOODS=[['👑','👑 إطار فاخر',0,'frame'],['✈️','دخول بطائرة',0,'ride'],['🖼️','إطار فضي',250,'frame'],['💜','إطار بنفسجي',1200,'frame'],['👑','إطار أسطوري',5000,'frame'],['🚀','دخول بصاروخ',9000,'ride']];
const greedyStarCover=require('./assets/greedy-star.jpg');
const FOOD=[['🥕','جزر',5],['🦐','جمبري',10],['🥦','بروكلي',5],['🥩','لحم',15],['🥬','خضار',5],['🍗','دجاج',25],['🌽','ذرة',5],['🐟','سمك',45]];
const COUNTRIES=[['🇯🇴 الأردن','+962'],['🇸🇦 السعودية','+966'],['🇦🇪 الإمارات','+971'],['🇵🇸 فلسطين','+970'],['🇪🇬 مصر','+20'],['🇱🇧 لبنان','+961'],['🇸🇾 سوريا','+963'],['🇮🇶 العراق','+964']];
const AVATARS=['👤','😎','👩','👨','🧑','👸','🤴','🦁','🐼','🦊','🌸','⭐'];
// Pricing preview: USD 1 = 1,000 diamonds; Pi USD-equivalent 1 = 1,200 diamonds.
// Pi market quote is entered manually and is NOT a live price feed.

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
  IQ:['ZainCash العراق','FastPay','محفظة عراقية أخرى'],
  SA:['STC Bank','barq','محفظة سعودية أخرى'],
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
function Btn({title,onPress,color=ORANGE,disabled=false}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[S.btn,{backgroundColor:disabled?theme.line:color},color===ORANGE&&S.compact]}>
    <Text selectable={false} style={[S.white,color===ORANGE&&!disabled&&S.orangeInk]}>{title}</Text>
  </TouchableOpacity>;
}
async function facebookCredential(){
  const {LoginManager,AccessToken,AuthenticationToken,Settings}=require('react-native-fbsdk-next');
  if(Platform.OS==='ios'){
    const rawNonce=Crypto.randomUUID();
    const hashedNonce=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,rawNonce);
    const response=await LoginManager.logInWithPermissions(['public_profile','email'],'limited',hashedNonce);
    if(response.isCancelled)return;
    const token=await AuthenticationToken.getAuthenticationTokenIOS();
    if(!token?.authenticationToken)throw new Error(appText('Facebook Limited Login لم يرجع رمزًا'));
    return auth.FacebookAuthProvider.credential(token.authenticationToken,rawNonce);
  }else{
    Settings.initializeSDK();
    const response=await LoginManager.logInWithPermissions(['public_profile','email']);
    if(response.isCancelled)return;
    const token=await AccessToken.getCurrentAccessToken();
    if(!token?.accessToken)throw new Error(appText('Facebook لم يرجع Access Token'));
    return auth.FacebookAuthProvider.credential(token.accessToken);
  }
}

function AuthField({label,placeholder=label,secureTextEntry,...input}){
  const Field=secureTextEntry?SecretInput:TextInput;
  return <View style={{marginBottom:6}}>
    <Text style={[S.label,{color:theme.ink,textAlign:isRTL()?'right':'left'}]}>{label}</Text>
    <Field {...input} accessibilityLabel={label} placeholder={placeholder}
      placeholderTextColor={theme.secondary} style={[S.input,{backgroundColor:theme.canvas}]}/>
  </View>;
}

function AccountLinks({uid,locale}){
  const [form,setForm]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [phone,setPhone]=useState('');
  const [code,setCode]=useState('');
  const [verification,setVerification]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const lock=useRef(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
  const t=(ar,en)=>locale==='ar'?ar:appText(en);
  const current=auth().currentUser;
  const providers=new Set(current?.providerData?.map(provider=>provider.providerId));
  function account(){
    const active=auth().currentUser;
    if(!mounted.current||active?.uid!==uid)throw Error(t('تغير الحساب. افتح الإعدادات من جديد.','Reopen settings for your current account.'));
    return active;
  }
  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{account();await action()}
    catch(error){
      const used=['auth/credential-already-in-use','auth/email-already-in-use','auth/account-exists-with-different-credential'].includes(error.code);
      if(mounted.current)setMessage(used?t('هذه الوسيلة مرتبطة بحساب آخر.','Already linked to another account.'):uiError(error));
    }finally{lock.current=false;if(mounted.current)setBusy(false)}
  }
  function toggle(next){
    setForm(form===next?'':next);setMessage('');setPassword('');setVerification(null);setCode('');
  }
  async function link(credential){
    const result=await account().linkWithCredential(credential);
    account();setForm('');setPassword('');setCode('');setVerification(null);
    setMessage(t('تم الربط بحسابك.','Linked to your account.'));
    return result.user;
  }
  async function verifyEmail(){
    await account().sendEmailVerification();
    setMessage(t('أرسلنا رابط التأكيد إلى بريدك.','Check your email for the verification link.'));
  }
  async function linkEmail(){
    const linked=await link(auth.EmailAuthProvider.credential(email.trim(),password));
    if(!linked.emailVerified){
      try{await verifyEmail()}catch{setMessage(t('تم ربط البريد. أعد إرسال رابط التأكيد.','Email linked. Please resend the verification link.'))}
    }
  }
  async function beginPhone(){
    const number=phone.trim().replace(/[ ()-]/g,'');
    if(!/^\+[1-9]\d{6,14}$/.test(number))throw Error(t('أدخل الرقم مع رمز الدولة مثل ‎+962.','Include your country code, for example +962.'));
    const snapshot=await new Promise((resolve,reject)=>{
      auth().verifyPhoneNumber(number).on('state_changed',event=>{
        if(event.error)reject(event.error);
        else if(event.state==='verified'||event.verificationId)resolve(event);
      },reject);
    });
    account();
    if(snapshot.state==='verified'){
      await link(auth.PhoneAuthProvider.credential(snapshot.verificationId,snapshot.code));
    }else{
      setVerification(snapshot.verificationId);
      setMessage(t('أدخل رمز التحقق المرسل إلى هاتفك.','Enter the code sent to your phone.'));
    }
  }
  const button=(title,onPress,disabled=false)=><Btn title={title} onPress={onPress} disabled={busy||disabled}/>;
  return <View style={S.panel}>
    {button(providers.has('password')?t('البريد مرتبط','Email linked')+' · '+current.email:t('ربط البريد','Link email'),()=>toggle('email'),providers.has('password'))}
    {providers.has('password')&&!current.emailVerified&&button(t('إعادة إرسال رابط التأكيد','Resend verification email'),()=>run(verifyEmail))}
    {form==='email'&&<View>
      <AuthField label={t('البريد الإلكتروني','Email address')} editable={!busy} keyboardType="email-address"
        autoCapitalize="none" autoCorrect={false} autoComplete="email" value={email} onChangeText={setEmail}/>
      <AuthField label={t('كلمة مرور كليبي الجديدة','New Clipi password')} placeholder={t('كلمة المرور','Password')}
        editable={!busy} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password"
        value={password} onChangeText={setPassword}/>
      {button(t('تأكيد ربط البريد','Confirm email linking'),()=>run(linkEmail),!email.trim()||!password)}
    </View>}
    {button(providers.has('facebook.com')?'Facebook linked':'Link Facebook',()=>run(async()=>{
      if(!FACEBOOK_CONFIGURED)throw Error(t('ربط فيسبوك غير متاح في هذه النسخة.','Facebook linking is unavailable in this build.'));
      const credential=await facebookCredential();
      if(credential)await link(credential);
    }),providers.has('facebook.com'))}
    {button(providers.has('phone')?t('الهاتف مرتبط','Phone linked')+' · '+current.phoneNumber:t('ربط رقم الهاتف','Link phone number'),()=>toggle('phone'),providers.has('phone'))}
    {form==='phone'&&<View>
      <AuthField label={t('رقم الهاتف مع رمز الدولة','Phone number with country code')}
        placeholder={t('رقم الهاتف (+962…)','Phone number (+962…)')} editable={!busy&&!verification}
        keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone}/>
      {verification?<><AuthField label={t('رمز التحقق','Verification code')} keyboardType="number-pad"
        autoComplete="sms-otp" editable={!busy} value={code} onChangeText={setCode} maxLength={6}/>
        {button(t('تأكيد رقم الهاتف','Confirm phone number'),()=>run(()=>link(auth.PhoneAuthProvider.credential(verification,code))),!/^\d{6}$/.test(code))}
        {button(t('تغيير الرقم أو إعادة المحاولة','Change number or retry'),()=>{setVerification(null);setCode('');setMessage('')})}</>:
        button(t('إرسال رمز التحقق','Send verification code'),()=>run(beginPhone),!phone.trim())}
    </View>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={S.muted}>{message}</Text>}
  </View>;
}

function Small({title,onPress,color=ORANGE,plain=false,textColor}){
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[S.small,S.compact,{backgroundColor:plain?'transparent':color}]}>
    <Text selectable={false} style={[S.white,color===ORANGE&&S.orangeInk,textColor&&{color:textColor}]}>{title}</Text>
  </TouchableOpacity>;
}
function WindowControl({label,icon,onPress,style}){
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[S.roomMenuTrigger,style]}>
    <Text selectable={false} style={S.roomControlGlyph}>{icon}</Text>
  </TouchableOpacity>;
}

// Shared wheel timing. Wallet-funded rounds get their balance and result from the server.
const GLOBAL_BET_MS=30000;
const GLOBAL_SPIN_MS=6000;
const GLOBAL_ROUND_MS=GLOBAL_BET_MS+GLOBAL_SPIN_MS+4000;
const AUDIO_GUEST_SEATS=8;
function globalRoundAt(now){
  const round=Math.floor(now/GLOBAL_ROUND_MS);
  const elapsed=now%GLOBAL_ROUND_MS;
  // Deterministic display result shared across devices with synchronized clocks.
  let hash=(Math.imul(round,1664525)+1013904223)>>>0;
  hash^=hash>>>16;
  const phase=elapsed<GLOBAL_BET_MS?'betting':elapsed<GLOBAL_BET_MS+GLOBAL_SPIN_MS?'spinning':'result';
  const deadline=phase==='betting'?GLOBAL_BET_MS:phase==='spinning'?GLOBAL_BET_MS+GLOBAL_SPIN_MS:GLOBAL_ROUND_MS;
  return {round,elapsed,winner:(hash>>>0)%FOOD.length,phase,betting:phase==='betting',
    remaining:Math.ceil((deadline-elapsed)/1000)};
}
function RoomWheelFood({index,size}){
  return <View pointerEvents="none" style={[S.roomWheelCenterContent,{width:size,height:size,overflow:'hidden'}]}>
    <Image accessible={false} source={require('./assets/room-wheel-foods.webp')}
      style={{alignSelf:'center',width:size*4,height:size*2,
        transform:[{translateX:(1.5-index%4)*size},{translateY:(.5-Math.floor(index/4))*size}]}}/>
  </View>;
}
function GlobalGreedyPreview({visible,inRoom=false,topEdge=0,onClose,onShop,onRestoreRoom,roomName,diamonds,onBet,onCredit,practice=false,walletWheel=false}){
  const training=inRoom&&practice;
  const roomWheel=inRoom&&(practice||walletWheel);
  const vegetableWheel=roomWheel&&!training;
  const foods=training?trainingWheelFoods:roomWheel?roomWheelFoods:FOOD;
  const clock=useRef(null);
  const [trainingSeed]=useState(()=>training?Crypto.getRandomValues(new Uint32Array(1))[0]:0);
  const timing=training?trainingWheelTiming:{bet:GLOBAL_BET_MS,spin:GLOBAL_SPIN_MS,round:GLOBAL_ROUND_MS};
  const roundAt=training?time=>trainingWheelRoundAt(time,trainingSeed):globalRoundAt;
  if(!clock.current){
    const started=performance.now();
    clock.current=training?{now:()=>performance.now()-started}:createRoundClock();
  }
  const roundClock=clock.current;
  const [now,setNow]=useState(roundClock.now());
  const {height,width}=useWindowDimensions();
  const rotation=useRef(new Animated.Value(0)).current;
  const [selection,setSelection]=useState({round:null,stakes:{}});
  const roundBets=useRef({round:null,stakes:{},settled:false});
  const [practicePoints,setPracticePoints]=useState(trainingWheelStartingBalance);
  const practiceBalance=useRef(practicePoints);
  function changePracticeBalance(delta){
    practiceBalance.current+=delta;
    setPracticePoints(practiceBalance.current);
  }
  const creditRef=useRef(onCredit);
  creditRef.current=practice?changePracticeBalance:onCredit;
  const [amount,setAmount]=useState(10);
  const [roundHistory,setRoundHistory]=useState([]);
  const [walletRound,setWalletRound]=useState(null);
  const [wheelIssue,setWheelIssue]=useState('');
  const [wheelBetPending,setWheelBetPending]=useState(false);
  const wheelSession=useRef(null);
  const walletBetRetry=useRef(null);
  const lastRound=useRef(roundAt(roundClock.now()).round);
  useEffect(()=>{
    if(!visible){
      if(walletWheel)return;
      const bet=roundBets.current;
      if(bet.round===null||bet.settled)return;
      const resultAt=bet.round*timing.round+timing.bet+timing.spin;
      const timer=setTimeout(()=>setNow(roundClock.now()),Math.max(0,resultAt-roundClock.now())+50);
      return ()=>clearTimeout(timer);
    }
    setNow(roundClock.now());
    const tick=setInterval(()=>setNow(roundClock.now()),200);
    return ()=>clearInterval(tick);
  },[visible,roundClock,walletWheel]);
  useEffect(()=>{
    if(!visible||walletWheel||training)return;
    const controller=new AbortController();
    async function sample(){
      try{
        await roundClock.sync(async()=>{
          const response=await fetch(MEDIA_ENDPOINT+'/game-clock',{signal:controller.signal});
          if(!response.ok)return null;
          return (await response.json()).now;
        });
        if(!controller.signal.aborted)setNow(roundClock.now());
      }catch{}
    }
    sample();
    const interval=setInterval(sample,30000);
    return ()=>{controller.abort();clearInterval(interval)};
  },[visible,roundClock,walletWheel,training]);
  useEffect(()=>{
    if(!visible||!walletWheel)return;
    const controller=new AbortController();
    wheelSession.current=controller;
    setWalletRound(null);
    setWheelIssue('');
    let timer;
    async function sync(){
      let retry=true,delay=3500,lastResponse;
      try{
        await roundClock.sync(async()=>{
          const next=await supportRequest('phoneWheelState',{},undefined,controller.signal);
          lastResponse=next;
          if(!controller.signal.aborted){
            setWalletRound(current=>!current||next.now>=current.now?next:current);
            setWheelIssue('');
          }
          return next.now;
        });
        if(!controller.signal.aborted){
          const estimated=roundClock.now();
          setNow(estimated);
          const {elapsed}=globalRoundAt(estimated);
          const boundary=elapsed<GLOBAL_BET_MS?GLOBAL_BET_MS:GLOBAL_ROUND_MS;
          const outcomeWaiting=elapsed>=GLOBAL_BET_MS&&!lastResponse?.outcomes.some(result=>result.round===lastResponse.round);
          delay=Math.max(250,Math.min(outcomeWaiting?800:delay,boundary-elapsed+100));
        }
      }catch(error){
        if(!controller.signal.aborted)setWheelIssue(uiError(error));
        retry=error.status!==403;
      }finally{
        if(retry&&!controller.signal.aborted)timer=setTimeout(sync,delay);
      }
    }
    void sync();
    return()=>{controller.abort();clearTimeout(timer);};
  },[visible,walletWheel,roundClock]);
  const state=roundAt(now);
  const chosen=walletWheel?Object.fromEntries((walletRound?.bets??[]).filter(bet=>bet.round===state.round)
    .map(bet=>[bet.sector,bet.stake])):selection.round===state.round?selection.stakes:{};
  const availablePoints=training?practicePoints:walletWheel?walletRound?.diamonds:null;
  const canAfford=availablePoints===null||availablePoints===undefined||amount<=availablePoints;
  const canBet=state.betting&&(!walletWheel||walletRound?.round===state.round&&!wheelIssue&&!wheelBetPending);
  function outcomeFor(round){
    const {winner}=roundAt(round*timing.round);
    const bets=roundBets.current;
    const stakes=bets.round===round?bets.stakes:{};
    return roomWheel&&!training?selectRoomWheelResult(winner,stakes,roomWheelPrizeBudget):
      {winner,payout:roomWheelPayout(stakes[winner]||0,foods[winner][2])};
  }
  const officialOutcome=walletRound?.outcomes.find(outcome=>outcome.round===state.round);
  const result=state.betting?null:walletWheel
    ?(officialOutcome?.winner>=0?officialOutcome:null):outcomeFor(state.round);
  const winner=result?.winner??null;
  const payout=winner===null?0:walletWheel?roomWheelPayout(chosen[winner]||0,foods[winner][2]):training?result.payout:0;
  function settle(current){
    if(walletWheel)return;
    const bets=roundBets.current;
    if(bets.round===null||bets.settled||current.round<bets.round||
      (current.round===bets.round&&current.phase!=='result'))return;
    bets.settled=true;
    const {payout}=outcomeFor(bets.round);
    if(payout>0)creditRef.current(payout);
  }
  useEffect(()=>{
    if(walletWheel)return;
    settle(state);
    if(state.round!==lastRound.current){
      const previousRound=state.round-1;
      const previous=outcomeFor(previousRound);
      if(previous.winner!==null)setRoundHistory(h=>[{round:previousRound,winner:previous.winner},...h].slice(0,8));
      lastRound.current=state.round;
    }
  },[state.round,state.phase,walletWheel]);
  useEffect(()=>()=>settle(roundAt(roundClock.now())),[]);
  const placingTrialBet=useRef(false);
  const choose=async i=>{
    if(placingTrialBet.current||!canBet||!canAfford)return;
    const current=roundAt(roundClock.now());
    if(!current.betting||current.round!==state.round)return;
    if(walletWheel){
      const signal=wheelSession.current?.signal;
      if(!signal||signal.aborted)return;
      const key=[current.round,i,amount].join(':');
      if(walletBetRetry.current?.key!==key)walletBetRetry.current={key,nonce:Crypto.randomUUID()};
      const {nonce}=walletBetRetry.current;
      placingTrialBet.current=true;
      setWheelBetPending(true);
      try{
        const next=await supportRequest('phoneWheelBet',{round:current.round,sector:i,stake:amount,nonce},undefined,signal);
        if(next.receipt?.nonce!==nonce)throw Error(appText('تعذّر تأكيد الرهنة.'));
        walletBetRetry.current=null;
        if(!signal.aborted)setWalletRound(previous=>!previous||next.now>=previous.now?next:previous);
      }catch(error){
        if(error.status&&error.status<500)walletBetRetry.current=null;
        if(!signal.aborted)Alert.alert(appText('لعبة الخضار'),uiError(error));
      }finally{placingTrialBet.current=false;setWheelBetPending(false);}
      return;
    }
    settle(current);
    if(roundBets.current.round!==current.round)roundBets.current={round:current.round,stakes:{},settled:false};
    const {stakes}=roundBets.current;
    if(!stakes[i]&&Object.keys(stakes).length>=6)return Alert.alert(appText('الحد الأقصى'),appText('اختر حتى ست خانات'));
    placingTrialBet.current=true;
    try{
      const accepted=practice?practiceBalance.current>=amount:await onBet(amount,i,current.round);
      if(!accepted)return Alert.alert(appText('اللعب التجريبي'),appText('تعذّر تسجيل الاختيار. تحقق من الرصيد وتوقيت الجولة.'));
    }finally{placingTrialBet.current=false;}
    if(roundAt(roundClock.now()).round!==current.round)return;

    if(practice)changePracticeBalance(-amount);
    const updated={...stakes,[i]:(stakes[i]||0)+amount};
    roundBets.current.stakes=updated;
    setSelection({round:current.round,stakes:updated});
  };
  const landingSlot=vegetableWheel&&winner!==null?vegetableWheelSlots.indexOf(winner):winner;
  const landingAngle=wheelLandingAngle(landingSlot,foods.length);
  useEffect(()=>{
    const current=roundAt(roundClock.now());
    if(!visible||state.phase!=='spinning'){
      rotation.setValue(state.phase==='result'?landingAngle:0);
      return;
    }
    const elapsed=current.round===state.round?Math.min(timing.spin,Math.max(0,current.elapsed-timing.bet)):0;
    const targetAngle=winner===null?2160:landingAngle;
    const progress=elapsed/timing.spin;
    rotation.setValue(targetAngle*progress);
    const animation=Animated.timing(rotation,{
      toValue:targetAngle,duration:timing.spin-elapsed,easing:Easing.linear,useNativeDriver:true
    });
    animation.start();
    return()=>animation.stop();
  },[visible,state.round,state.phase,rotation,roundClock,winner,landingAngle]);
  const sheetHeight=inRoom ? height-topEdge : Math.round(height*.52);
  const size=Math.min(width-28,roomWheel?306:250,Math.max(142,sheetHeight-(roomWheel?176:155)));
  const foodSize=size*.225,radius=size*.374,mid=size/2,centerSize=size*.34;
  const spinAngle=rotation.interpolate({inputRange:[0,2160],outputRange:['0deg','2160deg']});
  const angle=state.phase==='spinning'?spinAngle:state.phase==='result'?landingAngle+'deg':'0deg';
  const label=state.phase==='betting'?'المراهنة':state.phase==='spinning'?'الدوران':'الجولة التالية';
  const resultLabel=walletWheel&&!officialOutcome
    ? appText('بانتظار نتيجة الجولة')
    : winner===null
    ? (isRTL()?'الجولة بلا فائز':'No winner this round')
    : appText('الفائز: ')+appText(foods[winner][1])+' ×'+foods[winner][2]+(payout?' · +'+fmt(payout)+(training?' 🎮':' 💎'):'');
  if(!visible)return null;
  const panel=<View testID="greedy-panel" style={[S.gameSheet,roomWheel&&S.roomWheelPanel,inRoom ? [S.roomGameLayer,{top:topEdge}] : {height:sheetHeight}]} accessibilityViewIsModal={!inRoom}>
        <View style={S.sheetHandle}/>
        <View style={S.gameBar}>
          <WindowControl icon="×" label={appText("إغلاق اللعبة")} onPress={onClose}/>
          <View style={S.gameHeading}>
            <Text style={[S.gameTitle,roomWheel&&S.roomWheelLight]}>{training?(isRTL()?'تدريب · عجلة الفواكه':'Practice · Fruit Wheel'):roomWheel?roomWheelTitle(isRTL(),true):appText("Greedy Star")}</Text>
            <Text style={[S.gameMeta,roomWheel&&S.roomWheelLight]} numberOfLines={1}>{roomName} · {label} · {state.remaining}{appText(" ث")}</Text>
          </View>
          {!roomWheel&&onShop&&<Small title={appText("شراء الماس")} onPress={onShop}/>}<Text style={[S.gameBalance,roomWheel&&S.roomWheelLight]}>{walletWheel?'💎':'🎮'} {walletWheel?(walletRound?appText('ألماس تجريبي')+' · '+fmt(walletRound.diamonds):'—'):practice?(isRTL()?'ماس التدريب':'Practice diamonds')+' · '+fmt(practicePoints):fmt(diamonds)}</Text>
        </View>
        <ScrollView style={S.gameScroller} contentContainerStyle={S.gameWheelContent}>
          {vegetableWheel?<VegetableWheel size={Math.min(width-12,330,Math.max(182,(sheetHeight-146)*.75))}
            angle={angle} foods={foods} stakes={chosen} enabled={canBet&&canAfford}
            onChoose={choose} label={appText} format={fmt}/>:<>
          <View style={[S.starWheel,{width:size,height:size,direction:'ltr'}]}>
            {!roomWheel&&<View style={[S.starWheelRing,{width:size*.75,height:size*.75,left:size*.125,top:size*.125,borderRadius:size*.375}]}/>}
            <Animated.View style={[StyleSheet.absoluteFillObject,roomWheel&&[S.roomWheelRim,{borderRadius:mid}],{transform:[{rotate:angle}]}]}>
            {roomWheel&&foods.map((food,i)=><View key={food[0]} pointerEvents="none" style={[StyleSheet.absoluteFillObject,S.roomWheelSector,{transform:[{rotate:wheelSectorAngle(i,foods.length)+'deg'}]}]}>
              <View style={{width:0,height:0,borderTopWidth:mid,borderLeftWidth:size*.21,borderRightWidth:size*.21,borderLeftColor:'transparent',borderRightColor:'transparent',borderTopColor:state.phase==='result'&&winner===i||state.betting&&chosen[i]?'#FFC269':i%2?'#F6D49D':'#FFE9BF'}}/>
            </View>)}
            {foods.map((food,i)=>{
              const position=(wheelSectorAngle(i,foods.length)-90)*Math.PI/180;
              const stake=chosen[i]||0;
              return <View key={i} pointerEvents="box-none" style={[StyleSheet.absoluteFillObject,S.roomWheelCenterContent]}>
              <TouchableOpacity testID={roomWheel?'room-wheel-food-'+i:undefined} accessibilityRole="button"
                accessibilityLabel={appText(food[1])+' ×'+food[2]+(stake?' · '+fmt(stake):'')} disabled={!canBet||!canAfford} onPress={()=>choose(i)}
                style={[S.starFood,{position:'relative',width:foodSize,height:foodSize,borderRadius:foodSize/2,
                  transform:[{translateX:Math.cos(position)*radius},{translateY:Math.sin(position)*radius}]},
                  roomWheel?S.roomWheelFood:(state.phase==='result'&&winner===i||Boolean(stake))&&S.starFoodLit]}>
                <Text style={S.gameFood}>{food[0]}</Text>
                <Text style={S.starFoodLabel}>{roomWheel?'×'+food[2]:stake?fmt(stake)+' 💎':'×'+food[2]}</Text>
                {roomWheel&&stake>0&&<Text testID={'room-wheel-stake-'+i} adjustsFontSizeToFit numberOfLines={1} style={S.roomWheelStake}>{fmt(stake)}</Text>}
              </TouchableOpacity>
              </View>;
            })}
            </Animated.View>
            {roomWheel&&<View pointerEvents="none" style={[StyleSheet.absoluteFillObject,S.roomWheelOutline,{borderRadius:mid}]}/>}
            <View pointerEvents="none" style={[S.starCenter,roomWheel&&S.roomWheelCenter,{width:centerSize,height:centerSize,borderRadius:centerSize/2,
              left:mid-centerSize/2,top:mid-centerSize/2}]}>
              <Text style={S.gameClock}>{state.phase==='result'?(winner===null?'—':foods[winner][0]):state.remaining+appText(' ث')}</Text>
            </View>
            {(roomWheel||state.phase!=='betting')&&<View pointerEvents="none" style={S.roomWheelPointerAnchor}>
              <Text style={[S.gamePointer,{position:'relative'},roomWheel&&S.roomWheelLight]}>▼</Text>
            </View>}
          </View>
          {roomWheel?<View style={[S.roomWheelStand,{width:size*.78}]}>
            <View style={S.roomWheelLegs}>
              <View style={[S.roomWheelLeg,{transform:[{rotate:'23deg'}]}]}/>
              <View style={[S.roomWheelLeg,{transform:[{rotate:'-23deg'}]}]}/>
            </View>
            <View style={S.roomWheelBase}/>
          </View>:roundHistory.map(h=><Text key={h.round} style={S.gameHistory}>#{h.round} · {appText(foods[h.winner][1])}</Text>)}
          </>}
        </ScrollView>
        <View style={S.gameFooter}>
          {!!wheelIssue&&<Text style={S.roomWheelLight} accessibilityRole="alert">{wheelIssue}</Text>}
          <Text style={[S.gameMeta,roomWheel&&S.roomWheelLight]} accessibilityLiveRegion="polite">
            {wheelBetPending?appText('جارٍ تأكيد الرهان…'):state.phase==='result'?resultLabel:state.betting&&roomWheel?
              (!canAfford?(isRTL()?'الرصيد أقل من المبلغ المختار.':'Your balance is below the selected amount.'):walletWheel?appText('اختر المبلغ واضغط على الصنف للعب بالألماس التجريبي.'):
                isRTL()?'اختر ماس التدريب واضغط على فاكهة':'Choose practice diamonds and tap a fruit'):
              state.betting?appText('اختر حتى 6 خانات · ألماس تجريبي'):appText('العجلة تدور · المراهنة مغلقة')}
          </Text>
          <View style={S.gameAmounts}>{(training?trainingWheelAmounts:[10,100,500,1000,10000]).map(n=>{
            const disabled=!canBet||(availablePoints!=null&&n>availablePoints);
            return <TouchableOpacity key={n} accessibilityRole="button" accessibilityState={{disabled,selected:amount===n}}
              disabled={disabled} onPress={()=>setAmount(n)} style={[S.gameAmount,amount===n&&S.gameAmountSelected,disabled&&{opacity:.55}]}>
              <Text style={S.gameAmountText} adjustsFontSizeToFit numberOfLines={1}>{fmt(n)}</Text>
            </TouchableOpacity>})}</View>
          {walletWheel&&!!walletRound?.recentPlays?.length&&<View style={S.roomWheelHistory}>
            {walletRound.recentPlays.filter(play=>play.round!==state.round||!state.betting).slice(0,3).map(play=>
              <Text key={play.round} style={S.roomWheelLight}>
                {'#'+play.round+' · '+fmt(play.stake)+' 💎 · '+(play.payout===null?appText('بانتظار نتيجة الجولة'):
                  appText(foods[play.winner]?.[1]??'الجولة بلا فائز')+' · '+(play.payout?appText('المكسب')+' '+fmt(play.payout)+' 💎':appText('لم يفز رهانك')))}
              </Text>)}
          </View>}
          {roomWheel&&!walletWheel&&!!roundHistory.length&&<View style={S.roomWheelHistory}>
              <Text style={S.roomWheelLight}>{isRTL()?'آخر الجولات':'Recent rounds'}</Text>
              {roundHistory.map(h=>training?<Text key={h.round}>{foods[h.winner][0]}</Text>:<RoomWheelFood key={h.round} index={h.winner} size={23}/>)}
            </View>}
        </View>
      </View>;
  if(inRoom)return panel;
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={S.gameOverlay}>
      <TouchableOpacity accessibilityLabel={appText("إغلاق اللعبة")} style={StyleSheet.absoluteFillObject} onPress={onClose}/>
      {onRestoreRoom&&<WindowControl label={appText("تكبير الغرفة")} icon="⤢" style={{position:"absolute",right:12,bottom:sheetHeight+8}} onPress={onRestoreRoom}/>}
      {panel}
    </View>
  </Modal>;
}

function indexPublicName(name){
  if(name)void mediaRequest('/account-number',{op:'shortIndexProfile',name}).catch(()=>{});
}
async function mediaRequest(path,body,signal,appCheckToken){
  if(!MEDIA_CONFIGURED)throw new Error(appText('عنوان خدمة البث غير مضبوط'));
  const user=auth().currentUser;
  const requireSameAccount=()=>{
    if(!user||auth().currentUser?.uid!==user.uid)throw new Error(appText('انتهت جلسة الدخول'));
  };
  requireSameAccount();
  async function request(payload,refresh=false){
    const idToken=await user.getIdToken(refresh);
    requireSameAccount();
    if(signal?.aborted)throw Object.assign(Error('Request cancelled'),{name:'AbortError'});
    return fetch(MEDIA_ENDPOINT+communityPath(path,body),{
      method:'POST',signal,
      headers:{Authorization:'Bearer '+idToken,'Content-Type':'application/json',
        ...(appCheckToken?{'X-Firebase-AppCheck':appCheckToken}:{})},
      body:JSON.stringify(payload?.op?.startsWith('short')?{...payload,includePhotos:true}:payload),
    });
  }
  let response=await withFounderStepUp(request,body,requireSameAccount,signal);
  if(path==='/token'&&response.status===401)response=await request(body,true);
  const result=await (response.ok?response.json():response.json().catch(()=>({})));
  requireSameAccount();
  if(!response.ok)enforceAccountSuspension(result,user);
  if(!response.ok)throw Object.assign(new Error(appText(result.error)||appText('تعذّر الاتصال بالخدمة (')+response.status+')'),{status:response.status});
  return result;
}

class RoomFailureBoundary extends React.Component {
  state={failed:false,attempt:0,details:''};
  static getDerivedStateFromError(error){
    const kind=['ReferenceError','TypeError','RangeError'].includes(error?.name)?error.name:'Audio/Video';
    const message=String(error?.message??'');
    const identifier=message.match(/^(?:Property |Cannot read property )['"]([\w$]{1,48})['"]/)?.[1]
      ??message.match(/^([\w$]{1,48}) is (?:not defined|not a function)/)?.[1];
    return {failed:true,details:identifier?kind+' · '+identifier:kind};
  }
  componentDidCatch(error){console.warn('Clipi screen rendering failed',error?.message)}
  render(){
    if(this.state.failed){
      const panel=<View style={[S.panel,this.props.dock&&{flex:1}]}><Text style={S.white}>{appText("تعذّر تشغيل ")}{this.props.label}</Text>
        {this.props.showDetails&&<Text selectable style={S.tiny}>{this.state.details}</Text>}
        <Small title={appText("إعادة المحاولة")} onPress={()=>this.setState(({attempt})=>({attempt:attempt+1,failed:false,details:''}))}/>
        {this.props.onExit&&<Small title={appText("رجوع")} onPress={this.props.onExit}/>}</View>;
      return this.props.dock?<View style={{flex:1}}>{panel}{this.props.dock}</View>:panel;
    }
    return <React.Fragment key={this.state.attempt}>{this.props.children}</React.Fragment>;
  }
}

const isCurrentStoreUser=uid=>auth().currentUser?.uid===uid;

function supportRequest(op,fields={},appCheckToken,signal){
  return mediaRequest('/account-number',{...fields,op},signal,appCheckToken);
}
function audioSlot(person,ownerUid){
  if(!person)return null;
  if(person.seat===9||(person.uid===ownerUid&&person.seat===0))return 0;
  return person.seat>0&&person.seat<=8?person.seat:null;
}

function RoomMicrophones({room,people=[],participants=[],lockedSlots=[],allMicsLocked,micFree,onSeat,toggleMic,micOn,gameSeats,activeSpeakers}){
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
    const micName=main?appText('المايك الرئيسي'):appText('المايك');
    const caption=person?.name||(main?micName:locked?appText('مقفل'):micFree===false?appText('طلب مايك'):onSeat?appText('انضم'):'');
    const live=participants.find(p=>p.identity===person?.uid);
    const press=showMenu=>onSeat({slot,person,anchor:seatRefs.current[slot],micName,showMenu,
      toggleMic,micOn});
    return <TouchableOpacity key={slot} ref={node=>{seatRefs.current[slot]=node}}
      testID={'room-mic-'+slot} accessibilityRole="button" accessibilityLabel={micName+(person?' · '+person.name:locked?' · '+appText('مقفل'):micFree===false?' · '+appText('طلب مايك'):' · '+appText('انضم'))}
      style={compact?{alignItems:'center',width:54}:main?S.hostSeat:S.seatItem} disabled={!onSeat} onPress={()=>press(false)} onLongPress={()=>press(true)}>
      <MicFace compact={compact} main={main} person={person} host={!!person&&person.uid===room.ownerUid}
        locked={locked} approvalOnly={micFree===false} muted={!!person?.muted||live?.isMicrophoneEnabled===false}
        speaking={!!person&&!!activeSpeakers?.has(person.uid)&&!person.muted&&live?.isMicrophoneEnabled!==false}/>
      <Text numberOfLines={1} style={[!compact&&main?S.hostSeatName:S.tiny,S.micCaption,compact&&{fontSize:10},!caption&&{opacity:0}]}>{caption||'\u00A0'}</Text>
    </TouchableOpacity>;
  }
  if(gameSeats){
    const slots=Array.from({length:AUDIO_GUEST_SEATS+1},(_,slot)=>slot).filter(slot=>
      !gameSeats.players.includes(seats.get(slot)?.uid)&&(seats.has(slot)||gameSeats.show));
    return <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:6,gap:4}}>
      <ScrollView horizontal style={{flex:1}} contentContainerStyle={{alignItems:'center',gap:4}}>
        {slots.map(slot=>renderMic(slot,true))}
      </ScrollView>
      <Small title={appText(gameSeats.show?'إخفاء المايكات الفارغة':'المايكات')} onPress={gameSeats.toggle}/>
    </View>;
  }
  return <>{renderMic(micSlots[0])}<View style={S.seatGrid}>{micSlots.slice(1,5).map(slot=>renderMic(slot))}</View><View style={S.seatGrid}>{micSlots.slice(5).map(slot=>renderMic(slot))}</View></>;
}

async function androidVideoPermissions(){
  const {CAMERA,RECORD_AUDIO}=PermissionsAndroid.PERMISSIONS;
  const result=await PermissionsAndroid.requestMultiple([CAMERA,RECORD_AUDIO]);
  const granted=PermissionsAndroid.RESULTS.GRANTED;
  return {camera:result[CAMERA]===granted,mic:result[RECORD_AUDIO]===granted};
}

async function androidMicrophonePermission(){
  const mic=PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
  return await PermissionsAndroid.check(mic)||
    await PermissionsAndroid.request(mic)===PermissionsAndroid.RESULTS.GRANTED;
}

function BroadcastPreview({startup}){
  const track=useSyncExternalStore(startup.subscribe,startup.getSnapshot);
  if(!track)return null;
  const {VideoView}=loadRoomMediaRuntime();
  return <VideoView videoTrack={track} style={StyleSheet.absoluteFillObject}/>;
}

function OpeningRoomStage({room,onBack,error,onRetry}){
  const audio=room.type==='audio';
    return <View testID="room-opening-stage" style={[S.room,{backgroundColor:royal.canvas}]}>
      <StatusBar barStyle="light-content" translucent={Platform.OS==='android'} backgroundColor="transparent"/>
      {audio&&<RoyalVoiceBackdrop/>}
      {room.startup&&<BroadcastPreview startup={room.startup}/>}
      <RoomHeader style={S.royalRoomTop}>
        <RoyalHeaderRow audio={audio} count={null} live={false} closeButton={<TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('رجوع')} style={S.royalClose} onPress={onBack}><Text style={S.royalCloseGlyph}>✕</Text></TouchableOpacity>}>
          <Text selectable numberOfLines={1} style={S.royalOpeningTitle}>{room.name}</Text>
        </RoyalHeaderRow>
      </RoomHeader>
      {audio&&<RoomMicrophones room={room}/>}
      {(error||!audio)&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{error||appText('جارٍ الاتصال بالبث…')}</Text>}
      {error&&onRetry&&<Small title={appText('إعادة المحاولة')} onPress={onRetry}/>}
    </View>;
}

function RoomMedia(props){
  const [runtime,setRuntime]=useState(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const {audio}=props;
  const audioIntent=useRef(null),cameraIntent=useRef(null),startupAttempted=useRef(false);
  useEffect(()=>{
    if(!MEDIA_CONFIGURED)return;
    let mounted=true,startedAudio=null;
    const start=()=>{
      void scheduleAudioSession(async()=>{
        if(!mounted)return;
        const media=loadRoomMediaRuntime();
        if(Platform.OS==='android'){
          const outputs=['bluetooth','headset','speaker'];
          if(!audio)outputs.push('earpiece');
          await media.AudioSession.configureAudio({android:{
            preferredOutputList:outputs,
            audioTypeOptions:{...media.AndroidAudioTypePresets.communication,forceHandleAudioRouting:audio}
          }});
        }
        if(!mounted)return;
        startedAudio=media.AudioSession;
        await startedAudio.startAudioSession();
        if(mounted)setRuntime(media);
      }).catch(()=>{if(mounted)setError(appText('تعذر بدء جلسة الصوت'));});
    };
    const task=Platform.OS!=='android'?InteractionManager.runAfterInteractions(start):null;
    if(!task)start();
    return()=>{
      mounted=false;
      task?.cancel();
      if(startedAudio)void scheduleAudioSession(()=>startedAudio.stopAudioSession());
    };
  },[attempt,audio]);
  const seats=audio?<RoomMicrophones {...props}/>:null;
  if(!MEDIA_CONFIGURED)return <Text style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{appText("عنوان خدمة البث غير مضبوط")}</Text>;
  if(error)return <>{seats}<View style={mediaStyles.notice}><Text style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{error}</Text>
    <Small title={appText("إعادة الاتصال")} onPress={()=>{setError('');setAttempt(value=>value+1)}}/></View></>;
  return <>
    {props.canPublish&&props.room.startup&&<BroadcastPreview startup={props.room.startup}/>}
    {runtime?<RoomFailureBoundary label={appText("الصوت والفيديو")} showDetails={PLAY_STORE_TEST}>
      <RoomMediaSession key={String(props.canPublish)+':'+String(props.mediaRevision)} {...props} runtime={runtime} audioIntent={audioIntent} cameraIntent={cameraIntent} startupAttempted={startupAttempted}/>
    </RoomFailureBoundary>:seats}
  </>;
}

// Seat changes replace the LiveKit connection while preserving the native audio route.
let audioSessionTasks=Promise.resolve();
function scheduleAudioSession(action){
  const task=audioSessionTasks.then(action);
  audioSessionTasks=task.catch(()=>{});
  return task;
}
function RoomMediaSession({audioIntent,cameraIntent,startupAttempted,onGiftPacket,room,userId,canPublish,guestMedia,audio,blocked,guests,runtime,session,onSeat,lockedSlots,allMicsLocked,micFree,people,initialMedia,speakerMuted,onMediaControls,gameSeats,pkHost}){
  const {LiveKitRoom,voiceRoomOptions}=runtime;
  const [credentials,setCredentials]=useState(()=>initialMedia?.canPublish===canPublish?initialMedia:null);
  const firstToken=useRef(credentials);
  const wasBackgrounded=useRef(false);
  const everConnected=useRef(false);
  useEffect(()=>{
    const mark=state=>{if(state==='background'||state==='inactive')wasBackgrounded.current=true;};
    mark(AppState.currentState);
    const app=AppState.addEventListener('change',mark);
    return ()=>app.remove();
  },[]);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!MEDIA_CONFIGURED)return;
    if(firstToken.current&&attempt===0){firstToken.current=null;return}
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>{
      controller.abort();
      if(active){
        active=false;
        setError(appText('انتهت مهلة الاتصال بالبث'));
      }
    },12000);
    (async()=>{
      if(auth().currentUser?.uid!==userId)throw new Error(appText('انتهت جلسة الدخول'));
      const result=await mediaRequest('/token',{roomId:room.id,session},controller.signal);
      if(typeof result.token!=='string'||!/^wss:\/\//i.test(result.serverUrl))throw new Error(appText('إعدادات البث غير صالحة'));
      if(active)setCredentials({...result,canPublish});
    })().catch(e=>{
      if(active)setError(e.name==='AbortError'?appText('انتهت مهلة الاتصال بالبث'):e.message);
    }).finally(()=>clearTimeout(timeout));
    return()=>{
      active=false;
      controller.abort();
      clearTimeout(timeout);
    };
  },[room.id,userId,attempt,canPublish]);
  const failures=useRef(0);
  const reconnect=useCallback(()=>{
    setCredentials(null);setError('');setAttempt(value=>value+1);
  },[]);
  useEffect(()=>{
    const videoResume=Platform.OS==='android'&&everConnected.current&&wasBackgrounded.current;
    if((!audio&&!videoResume)||!error||failures.current>=3)return;
    let timer=null;
    const retry=()=>{
      if(timer!==null||AppState.currentState==='background'||AppState.currentState==='inactive')return;
      timer=setTimeout(()=>{
        timer=null;
        if(AppState.currentState==='background'||AppState.currentState==='inactive')return;
        failures.current++;reconnect();
      },[900,2400,5000][failures.current]);
    };
    retry();
    const app=AppState.addEventListener('change',retry);
    return ()=>{app.remove();clearTimeout(timer);};
  },[audio,error,reconnect]);
  useEffect(()=>{setError('');},[canPublish]);

  const seats=audio?<RoomMicrophones {...{room,people,lockedSlots,allMicsLocked,micFree,onSeat,gameSeats}}/>:null;
  if(error)return <>{seats}<View style={mediaStyles.notice}><Text style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{appText(error)}</Text><Small title={appText("إعادة الاتصال")} onPress={()=>{failures.current=0;reconnect();}}/></View></>;
  if(!credentials||credentials.canPublish!==canPublish)return audio?seats:
    <Text accessibilityLiveRegion="polite" style={[mediaStyles.status,mediaStyles.videoStatus]}>{appText('جارٍ تجهيز اتصال البث…')}</Text>;

  return <LiveKitRoom serverUrl={credentials.serverUrl} token={credentials.token} connect audio={false} video={false}
    options={audio&&Platform.OS==='android'?voiceRoomOptions:undefined}
    onConnected={()=>{failures.current=0;everConnected.current=true;wasBackgrounded.current=false;}}
    onError={()=>setError(appText('تعذر الاتصال بالبث'))}
    onDisconnected={()=>setError(appText('انقطع اتصال البث'))}>
    <ConnectedMedia audioIntent={audioIntent} cameraIntent={cameraIntent} startupAttempted={startupAttempted} onGiftPacket={onGiftPacket} gameSeats={gameSeats} onMediaControls={onMediaControls} runtime={runtime} room={room} guestMedia={guestMedia} canPublish={canPublish} audio={audio} blocked={blocked} guests={guests} people={people} lockedSlots={lockedSlots} allMicsLocked={allMicsLocked} micFree={micFree} onSeat={onSeat} speakerMuted={speakerMuted} pkHost={pkHost}/>
  </LiveKitRoom>;
}

function ConnectedMedia({audioIntent,cameraIntent,startupAttempted,onGiftPacket,onMediaControls,room,canPublish,guestMedia,audio,blocked,guests,runtime,onSeat,lockedSlots,allMicsLocked,micFree,people,speakerMuted,gameSeats,pkHost}){
  const {useDataChannel,useRoomContext,RoomEvent,VideoTrack,isTrackReference,useConnectionState,useLocalParticipant,useLocalParticipantPermissions,useParticipants,useTracks,ConnectionQuality,ConnectionState,Track}=runtime;
  useDataChannel('clipi.gift',onGiftPacket);
  const voiceRoom=useRoomContext();
  const state=useConnectionState();
  const {localParticipant,isMicrophoneEnabled,isCameraEnabled}=useLocalParticipant();
  const localSeat=people.find(p=>p.uid===localParticipant?.identity);
  const permissions=useLocalParticipantPermissions();
  const guestOnStage=!audio&&canPublish&&localParticipant?.identity!==room.ownerUid;
  const sources=permissions?.canPublishSources;
  const micLocked=!!localSeat?.videoMicLocked||guestOnStage&&!!permissions&&
    (!permissions.canPublish||!!sources?.length&&!sources.includes(Track.sourceToProto(Track.Source.Microphone)));
  const cameraLocked=!!localSeat?.videoCameraLocked||guestOnStage&&!!permissions&&
    (!permissions.canPublish||!!sources?.length&&!sources.includes(Track.sourceToProto(Track.Source.Camera)));
  const micAllowed=!localSeat?.muted&&!micLocked;
  const cameraAllowed=!cameraLocked;
  const [connectionQuality,setConnectionQuality]=useState(null);
  useEffect(()=>{
    if(audio||!localParticipant)return;
    const update=()=>setConnectionQuality(localParticipant.connectionQuality);
    update();
    localParticipant.on('connectionQualityChanged',update);
    return()=>{localParticipant.off('connectionQualityChanged',update);};
  },[audio,localParticipant]);
  const [keepMicrophone,setKeepMicrophone]=useState(()=>audioIntent.current);
  const canKeepMicrophone=canPublish&&micAllowed&&state===ConnectionState.Connected;
  const micPermissionCurrent=useRef(false);micPermissionCurrent.current=canKeepMicrophone;
  const [microphoneReady,retryMicrophone]=useMicrophoneRecovery({
    participant:localParticipant,source:Track.Source.Microphone,
    enabled:canKeepMicrophone&&isMicrophoneEnabled,
    shouldPublish:canKeepMicrophone&&keepMicrophone!==false&&(isMicrophoneEnabled||keepMicrophone===true),
    canRestore:keepMicrophone===true
  });
  const tracks=useTracks([Track.Source.Camera],{onlySubscribed:true});
  const participants=useParticipants();
  const [activeSpeakers,setActiveSpeakers]=useState(()=>new Set());
  useEffect(()=>{
    if(!audio||!RoomEvent.ActiveSpeakersChanged)return;
    const update=speakers=>setActiveSpeakers(new Set((speakers||[]).map(person=>person.identity)));
    update(voiceRoom.activeSpeakers||[]);
    voiceRoom.on(RoomEvent.ActiveSpeakersChanged,update);
    return ()=>{voiceRoom.off(RoomEvent.ActiveSpeakersChanged,update);};
  },[audio,voiceRoom,RoomEvent]);
  useEffect(()=>{
    const refresh=()=>applyRoomReceiveVolume(voiceRoom,participants,localParticipant,speakerMuted,blocked,Track.Source);
    refresh();
    const subscribed=(track)=>{if(track.kind===Track.Kind.Audio)refresh();};
    const unmuted=(publication)=>{if(publication.kind===Track.Kind.Audio)refresh();};
    voiceRoom.on(RoomEvent.TrackSubscribed,subscribed).on(RoomEvent.TrackUnmuted,unmuted).on(RoomEvent.Reconnected,refresh);
    const app=AppState.addEventListener('change',state=>{if(state==='active')refresh();});
    return ()=>{
      voiceRoom.off(RoomEvent.TrackSubscribed,subscribed).off(RoomEvent.TrackUnmuted,unmuted).off(RoomEvent.Reconnected,refresh);
      app.remove();
    };
  },[audio,participants,localParticipant,speakerMuted,blocked,Track,RoomEvent,voiceRoom]);
  const previousSpeakerMuted=useRef(speakerMuted);
  useEffect(()=>{
    const enabling=previousSpeakerMuted.current&&!speakerMuted;
    previousSpeakerMuted.current=speakerMuted;
    if(Platform.OS!=='android'||!enabling||state!==ConnectionState.Connected)return;
    let active=true;
    void restoreRoomOutput(runtime.AudioSession,()=>active).catch(()=>{});
    return()=>{active=false;};
  },[speakerMuted,state,runtime.AudioSession,ConnectionState.Connected]);
  const guestCamera=tracks.find(track=>Object.prototype.hasOwnProperty.call(guests,track.participant.identity)&&!blocked.includes(track.participant.identity)
    &&!people.some(person=>person.uid===track.participant.identity&&person.videoCameraLocked)&&isTrackReference(track));
  const camera=tracks.find(track=>track.participant.identity===room.ownerUid&&isTrackReference(track));
  const hostBlocked=blocked.includes(room.ownerUid);
  const showingHost=!!camera&&!hostBlocked&&!camera.publication.isMuted;
  const [busy,setBusy]=useState(false);
  const [deviceIssue,setDeviceIssue]=useState('');
  const pending=useRef(false);
  const started=useRef(false);
  const initialMedia=useRef({guestMedia,micAllowed,cameraAllowed});
  initialMedia.current={guestMedia,micAllowed,cameraAllowed};
  useEffect(()=>{
    if(!canPublish||state!==ConnectionState.Connected||started.current)return;
    started.current=true;
    pending.current=true;
    setBusy(true);
    let active=true;
    const startup=room.startup;
    const {guestMedia,micAllowed,cameraAllowed}=initialMedia.current;
    if(startup&&!startupAttempted.current){
      startupAttempted.current=true;
      const startMic=async()=>{
        if(!micAllowed||audioIntent.current===false)return;
        if(!(await startup.permissions).mic)throw Error('Microphone permission denied');
        if(active){await localParticipant.setMicrophoneEnabled(true);audioIntent.current=true;setKeepMicrophone(true);}
      };
      const startCamera=async()=>{
        if(!cameraAllowed||cameraIntent.current===false){startup.close();return;}
        if(!(await startup.permissions).camera)throw Error('Camera permission denied');
        await startup.ready;
        if(!active)return;
        const preview=startup.getSnapshot();
        if(!preview){await localParticipant.setCameraEnabled(true,{facingMode:'user'});cameraIntent.current=true;return;}
        try{
          await localParticipant.publishTrack(preview,{source:Track.Source.Camera});
          startup.close({published:true});
          cameraIntent.current=true;
        }catch(error){
          startup.close();
          throw error;
        }
      };
      void Promise.allSettled([startMic(),startCamera()]).then(results=>{
        pending.current=false;
        setBusy(false);
        if(active&&results.some(result=>result.status==='rejected'))setDeviceIssue(appText('تحقق من أذونات الكاميرا والميكروفون.'));
      });
      return()=>{active=false;};
    }
    void (async()=>{
      const wantsMic=micAllowed&&audioIntent.current!==false&&(!guestMedia||guestMedia.mic);
      const wantsCamera=!audio&&cameraAllowed&&cameraIntent.current!==false&&(!guestMedia||guestMedia.camera);
      let permissions={mic:true,camera:true};
      if(Platform.OS==='android'&&(wantsMic||wantsCamera)){
        try{
          const camera=PermissionsAndroid.PERMISSIONS.CAMERA;
          permissions=wantsCamera&&wantsMic?await androidVideoPermissions():wantsCamera
            ?{mic:false,camera:await PermissionsAndroid.check(camera)||await PermissionsAndroid.request(camera)===PermissionsAndroid.RESULTS.GRANTED}
            :{...permissions,mic:await androidMicrophonePermission()};
        }
        catch{permissions={mic:false,camera:!wantsCamera};}
      }
      if(!active)return;
      const results=await Promise.allSettled([
        wantsMic&&initialMedia.current.micAllowed&&permissions.mic?localParticipant.setMicrophoneEnabled(true).then(()=>{if(active){audioIntent.current=true;setKeepMicrophone(true)}}):null,
        wantsCamera&&initialMedia.current.cameraAllowed&&permissions.camera?localParticipant.setCameraEnabled(true,{facingMode:'user'}).then(()=>{if(active)cameraIntent.current=true;}):null
      ]);
      const failed=(wantsMic&&!permissions.mic)||(wantsCamera&&!permissions.camera)||
        results.some(result=>result.status==='rejected');
      if(active&&failed)setDeviceIssue(appText(audio?'تحقق من أذونات الميكروفون.':'تحقق من أذونات الكاميرا والميكروفون.'));
    })().finally(()=>{
      pending.current=false;
      setBusy(false);
    });
    return()=>{active=false;};
  },[canPublish,state,audio,localParticipant,room.startup,Track,audioIntent,cameraIntent,startupAttempted]);
  async function toggle(source, enabled){
    if(state!==ConnectionState.Connected||pending.current||(source==='camera'?(!cameraAllowed||flipping.current):!micAllowed))return;
    if(source==='microphone'&&enabled!==false&&isMicrophoneEnabled&&!microphoneReady){
      pending.current=true;setBusy(true);
      try{
        if(Platform.OS==='android'&&!await androidMicrophonePermission())return;
        if(!mediaMounted.current||!micPermissionCurrent.current)return;
        audioIntent.current=true;setKeepMicrophone(true);
        await retryMicrophone();
      }finally{pending.current=false;setBusy(false);}
      return;
    }
    pending.current=true;
    setBusy(true);
    setDeviceIssue('');
    try{
      if(source==='camera'){
        const enable=!isCameraEnabled;
        if(!enable)cameraIntent.current=false;
        await localParticipant.setCameraEnabled(enable);
        if(enable)cameraIntent.current=true;
      }else{
        const enable=enabled??!isMicrophoneEnabled;
        if(enable&&Platform.OS==='android'&&!await androidMicrophonePermission())
          throw Error('Microphone permission denied');
        if(!enable){audioIntent.current=false;setKeepMicrophone(false);}
        await localParticipant.setMicrophoneEnabled(enable);
        if(enable){audioIntent.current=true;setKeepMicrophone(true);}
      }
    }catch{
      Alert.alert(appText('تعذر تشغيل الوسائط'),appText('تحقق من أذونات الكاميرا والميكروفون.'));
    }finally{
      pending.current=false;
      setBusy(false);
    }
  }
  // Hardware capture recovery happens only after return to the foreground,
  // only for a camera that the broadcaster previously enabled. Android 74
  // does not embed a camera/mic foreground service; this cannot grant one.
  useEffect(()=>{
    if(Platform.OS!=='android'||audio||!canPublish||!cameraAllowed||state!==ConnectionState.Connected)return;
    let stopped=false;
    async function recoverCamera(){
      if(stopped||AppState.currentState!=='active'||pending.current||cameraIntent.current!==true)return;
      try{
        const publication=localParticipant.getTrackPublication(Track.Source.Camera);
        if(publication?.isMuted)return;
        const track=publication?.track;
        if(track?.mediaStreamTrack?.readyState!=='ended'&&track)return;
        if(!await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA))return;
        if(stopped||AppState.currentState!=='active'||pending.current||cameraIntent.current!==true)return;
        pending.current=true;
        try{
          if(track?.restartTrack)await track.restartTrack();
          else await localParticipant.setCameraEnabled(true);
        }finally{pending.current=false;}
      }catch{/* Keep the room and its explicit user controls available. */}
    }
    const app=AppState.addEventListener('change',next=>{if(next==='active')void recoverCamera();});
    voiceRoom.on(RoomEvent.Reconnected,recoverCamera);
    return ()=>{stopped=true;app.remove();voiceRoom.off(RoomEvent.Reconnected,recoverCamera);};
  },[audio,canPublish,cameraAllowed,state,ConnectionState.Connected,localParticipant,Track,RoomEvent,voiceRoom,cameraIntent]);
  const facing=useRef('user');
  const flipping=useRef(false);
  const [cameraBusy,setCameraBusy]=useState(false);
  const [cameraProbe,setCameraProbe]=useState(null);
  const probeRef=useRef(null);
  const cameraAvailable=useRef(false);
  cameraAvailable.current=canPublish&&cameraAllowed&&state===ConnectionState.Connected;
  function waitForCameraFrames(stream){
    return new Promise(resolve=>{
      const probe={url:stream.toURL(),resolve};
      probeRef.current=probe;
      setCameraProbe(probe);
    });
  }
  const mediaMounted=useRef(false);
  useEffect(()=>{
    mediaMounted.current=true;
    return()=>{mediaMounted.current=false;};
  },[]);
  useEffect(()=>{
    if(state!==ConnectionState.Connected||!localParticipant)return;
    if(!cameraAllowed&&isCameraEnabled)void localParticipant.setCameraEnabled(false).catch(()=>{});
    if(!micAllowed&&isMicrophoneEnabled)void localParticipant.setMicrophoneEnabled(false).catch(()=>{});
  },[cameraAllowed,micAllowed,isCameraEnabled,isMicrophoneEnabled,state,localParticipant,ConnectionState.Connected]);
  async function switchCamera(){
    if(pending.current||flipping.current||!canPublish||!cameraAllowed||!isCameraEnabled||
      state!==ConnectionState.Connected)return;
    const getCamera=()=>localParticipant.getTrackPublication(Track.Source.Camera)?.track;
    const track=getCamera();
    if(!track?.restartTrack)return Alert.alert(appText('تعذّر تبديل الكاميرا'));
    const isCurrent=()=>mediaMounted.current&&getCamera()===track;
    flipping.current=true;
    setCameraBusy(true);
    try{
      if(Platform.OS==='android'){
        await switchAndroidLiveCamera({
          track,isCurrent,canContinue:()=>mediaMounted.current&&cameraAvailable.current,
          getUserMedia:constraints=>navigator.mediaDevices.getUserMedia(constraints),
          waitForFrames:waitForCameraFrames,
          publish:cameraTrack=>localParticipant.publishTrack(cameraTrack,{source:Track.Source.Camera}),
          unpublish:(cameraTrack,stop)=>localParticipant.unpublishTrack(cameraTrack,stop)
        });
      }else{
        const current=track.mediaStreamTrack?.getSettings?.().facingMode||facing.current;
        const next=current==='user'?'environment':'user';
        await track.restartTrack({facingMode:{exact:next}});
        facing.current=next;
      }
    }catch{
      if(mediaMounted.current&&cameraAvailable.current)Alert.alert(appText('تعذّر تبديل الكاميرا'));
    }finally{
      probeRef.current?.resolve();
      probeRef.current=null;
      flipping.current=false;
      if(mediaMounted.current){setCameraProbe(null);setCameraBusy(false);}
    }
  }
  const canControl=canPublish&&state===ConnectionState.Connected;
  const localSpeaking=!!localParticipant&&activeSpeakers.has(localParticipant.identity);
  const actions=useRef(null);
  actions.current={mic:()=>toggle('microphone'),camera:()=>toggle('camera'),flip:switchCamera};
  useEffect(()=>{
    if(!canControl)return;
    onMediaControls({micOn:microphoneReady,cameraOn:isCameraEnabled,busy,cameraBusy,micLocked,cameraLocked,speaking:localSpeaking,
      mic:()=>actions.current.mic(),camera:()=>actions.current.camera(),flip:()=>actions.current.flip()});
    return ()=>onMediaControls(null);
  },[onMediaControls,canControl,microphoneReady,isCameraEnabled,busy,cameraBusy,micLocked,cameraLocked,localSpeaking]);
  const {RTCView}=loadRoomMediaRuntime();
  return <>
    {cameraProbe&&<View pointerEvents="none" style={mediaStyles.cameraProbe}>
      <RTCView streamURL={cameraProbe.url} style={StyleSheet.absoluteFill}
        onDimensionsChange={({nativeEvent:{width,height}})=>{
          if(width>0&&height>0&&probeRef.current===cameraProbe)cameraProbe.resolve();
        }}/>
    </View>}
    {!audio&&!showingHost&&state!==ConnectionState.Connected&&<Text accessibilityLiveRegion="polite"
      style={[mediaStyles.status,mediaStyles.videoStatus]}>{appText(state===ConnectionState.Reconnecting?'جارٍ إعادة الاتصال بالبث…':'جارٍ الاتصال بالبث…')}</Text>}
    {!audio&&showingHost&&<VideoTrack trackRef={camera} style={StyleSheet.absoluteFillObject}/>}
    {!audio&&!pkHost&&guestCamera&&<View pointerEvents="none" style={mediaStyles.guest}><VideoTrack trackRef={guestCamera} style={StyleSheet.absoluteFillObject}/></View>}
    {audio?<RoomMicrophones {...{room,people,participants,lockedSlots,allMicsLocked,micFree,onSeat,gameSeats,activeSpeakers}} micOn={microphoneReady} toggleMic={()=>toggle('microphone')}/>:
      state===ConnectionState.Connected&&(!room.startup||!busy)&&(pkHost
        ?!showingHost&&<PkCameraOff name={pkHost.name} avatar={hostBlocked?null:pkHost.avatar}/>
        :!camera&&<Text style={[mediaStyles.status,mediaStyles.videoStatus]}>{appText("كاميرا المضيف مغلقة")}</Text>)}
    {!audio&&state===ConnectionState.Connected&&connectionQuality===ConnectionQuality.Poor&&
      <Text accessibilityLiveRegion="polite" style={[mediaStyles.status,mediaStyles.videoStatus]}>{appText('اتصال البث ضعيف')}</Text>}
    {!!deviceIssue&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{deviceIssue}</Text>}
  </>;
}

const mediaStyles=StyleSheet.create({
  cameraProbe:{position:'absolute',top:0,left:0,width:2,height:2,opacity:.01},
  status:{textAlign:'center',color:royal.white,padding:10},
  videoStatus:{marginTop:140,color:'#FFF',textShadowColor:'#10241D',textShadowOffset:{width:0,height:1},textShadowRadius:3},
  notice:{alignItems:'center'},
  requests:{maxHeight:110,backgroundColor:theme.paper},
  guest:{position:'absolute',end:12,bottom:185,width:116,maxWidth:'29%',aspectRatio:116/150,zIndex:2,overflow:'hidden',borderRadius:12,borderWidth:2,borderColor:GOLD},
});

const RoomHeader=Platform.OS==='ios'?SafeAreaView:View;

function Room({room,helpCoverImage,onHelpCoverChange,inviteFriends,locale,onHostProfile,onVisitLive,userId,username,avatar,equipped,diamonds,onBet,onCredit,onExit,onMinimize,onWallet,onShop,minimized,visitingProfile,allowTrialDice}){
  useEffect(()=>()=>room.startup?.close(),[room.startup]);
  const [gamePanel,setGamePanel]=useState(null);
  const [arenaOpen,setArenaOpen]=useState(false);
  const [micBottom,setMicBottom]=useState(0);
  const [roomHeight,setRoomHeight]=useState(0);
  const trainingGame=gamePanel==='training';
  const gameVisible=(gamePanel==='playing'||trainingGame)&&!minimized;
  const pickerVisible=gamePanel==='picker'&&!minimized;
  const rememberMicBottom=({nativeEvent:{layout}})=>setMicBottom(Math.round(layout.y+layout.height));
  useEffect(()=>{
    if(minimized)setGamePanel(current=>current===null?null:'closed');
  },[minimized]);
  useEffect(()=>{
    if(!gameVisible&&!pickerVisible)return;
    const close=()=>{setGamePanel('closed');return true;};
    const subscription=BackHandler.addEventListener('hardwareBackPress',close);
    return ()=>subscription.remove();
  },[gameVisible,pickerVisible]);
  const [chatVisible,setChatVisible]=useState(true);
  const [chatBottom,setChatBottom]=useState(0);
  const audio=room.type==='audio';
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
  const [message,setMessage]=useState(''),[sending,setSending]=useState(false);
  const [messageSticker,setMessageSticker]=useState(null);
  const [chatPhoto,setChatPhoto]=useState(null),[choosingChatPhoto,setChoosingChatPhoto]=useState(false);
  const photoChoiceLock=useRef(false),chatMounted=useRef(true);
  useEffect(()=>{chatMounted.current=true;return ()=>{chatMounted.current=false;}},[room.id,userId]);
  const [pin,setPin]=useState('');
  const giftNonces=useRef(new Map()),giftSending=useRef(false);
  const [repeatGift,setRepeatGift]=useState(null),[repeatCountdown,setRepeatCountdown]=useState(0),[repeatPending,setRepeatPending]=useState(false);
  const repeatRef=useRef(null),repeatContext=useRef(null),repeatLock=useRef(false);
  const dismissRepeat=()=>{repeatRef.current=null;setRepeatGift(null);setRepeatCountdown(0)};
  const [giftTarget,setGiftTarget]=useState(null);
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
  const [pkOpen,setPkOpen]=useState(false),[pkPosition,setPkPosition]=useState(null);
  const pkAnchor=useRef(null);
  const [roomMenu,setRoomMenu]=useState(null);
  const [messageMenu,setMessageMenu]=useState(null),[report,setReport]=useState(null);
  const [closingRoom,setClosingRoom]=useState(false);
  const [speakerMuted,setSpeakerMuted]=useState(false);
  const [mediaControls,setMediaControls]=useState(null);
  const [giftComments,setGiftComments]=useState([]);
  const [giftIssue,setGiftIssue]=useState('');
  const [trialGiftOutcome,setTrialGiftOutcome]=useState(null);

  const [giftOpen,setGiftOpen]=useState(false),[keyboardOn,setKeyboardOn]=useState(false);
  const giftsVisible=giftOpen&&!minimized;
  const roomRef=firestore().collection('rooms').doc(room.id);
  const [legacyChat,setLegacyChat]=useState([]);
  const [roomMusicOpen,setRoomMusicOpen]=useState(false);
  const [stagePanelVisible,setStagePanelVisible]=useState(false),[blocked,setBlocked]=useState([]);
  const sendingRef=useRef(false),roomClosedRef=useRef(false),exitHandledRef=useRef(false),closingByHostRef=useRef(false);
  function exitRoomOnce(){if(!exitHandledRef.current){exitHandledRef.current=true;onExit()}}
  const [effects,setEffects]=useState([]);
  const eventCursor=useRef({});
  const played=useRef(new Set());
  function showGift(eventKey,gift,event){
    if(!gift||played.current.has(eventKey))return;
    played.current.add(eventKey);
    if(played.current.size>256)played.current.delete(played.current.values().next().value);
    if(event){
      const afterId=membership.state?.chat?.at(-1)?.id??0;
      setGiftComments(rows=>[...rows.slice(-59),{key:eventKey,afterId,sender:event.sender,
        text:roomGiftLabel(event,gift,userId,appText)}]);
    }
    if(!minimized)setEffects(queue=>[...queue,{key:eventKey,gift}]);
  }
  const handleGiftPacket=useRef(null);
  handleGiftPacket.current=({payload,from})=>{
    if(from||!payload||payload.length>2048)return;
    try{
      const event=JSON.parse(decodeURIComponent(Array.from(payload,byte=>'%'+byte.toString(16).padStart(2,'0')).join('')));
      if(typeof event.sender!=='string'||typeof event.nonce!=='string'||typeof event.recipient!=='string'||blocked.includes(event.sender)||(event.trial===true&&!ANDROID_TRIAL_DIAMONDS))return;
      showGift(event.sender+'|'+event.nonce,event.customGift??roomVideoGiftByName.get(event.gift),event);
    }catch{}
  };
  const onGiftPacket=useCallback(packet=>handleGiftPacket.current(packet),[]);
  const fx=effects[0];
  const videoGiftRide=fx?.gift[5];
  function finishGift(){setEffects(queue=>queue.slice(1))}
  const entrance=useRoomEntrances(minimized,blocked);
  const membership=useRoomSession(MAINNET_MEDIA_ENDPOINT,room.id,isHost?(room.ownerName||username):username,equipped,entrance.add,reason=>{if(closingByHostRef.current){exitRoomOnce();return;}if(exitHandledRef.current)return;Alert.alert(appText('الغرفة'),uiError(reason));exitRoomOnce()},avatar,isHost?room.initialGame:null,minimized,ANDROID_TRIAL_DIAMONDS,Platform.OS==='android'&&!audio);
  const audioTable=membership.state?.audioTable,roomGame=audioTable?.kind;
  const arenaAvailable=androidArcadeAvailable()&&!officialHelp&&membership.state?.arenaEnabled===true;
  useEffect(()=>{if(minimized||!arenaAvailable)setArenaOpen(false)},[minimized,arenaAvailable]);
  const arenaInviteHandled=useRef(null);
  useEffect(()=>{
    if(arenaAvailable&&!minimized&&room.arenaInviteRound&&arenaInviteHandled.current!==room.arenaInviteRound){arenaInviteHandled.current=room.arenaInviteRound;setArenaOpen(true)}
  },[arenaAvailable,minimized,room.arenaInviteRound]);
  const [arenaWinner,setArenaWinner]=useState(null),arenaWinnerSeen=useRef(new Set());
  const arenaSummary=membership.state?.arena;
  useEffect(()=>{
    if(!arenaAvailable||!arenaSummary?.id||arenaSummary.status!=='finished'||!arenaSummary.winner||arenaWinnerSeen.current.has(arenaSummary.id))return;
    arenaWinnerSeen.current.add(arenaSummary.id);
    if(!arenaOpen&&Date.now()-(arenaSummary.until-60000)<18000){setArenaWinner(arenaSummary.winner);const timer=setTimeout(()=>setArenaWinner(null),7000);return()=>{clearTimeout(timer);setArenaWinner(null)}}
  },[arenaAvailable,arenaSummary?.id,arenaSummary?.status,arenaSummary?.winner,arenaOpen]);

  const gameFinished=audioTable?.game?.winner!=null;
  const tableVisible=audio&&!!roomGame&&!minimized&&!keyboardOn;
  const [showGameMics,setShowGameMics]=useState(false);
  const pk=useActivePk(membership.state?.pk);
  const pkSplit=!!pk&&!audio&&(!minimized||visitingProfile);
  const pkRequests=membership.state?.pkInvitationCount??0;
  const closePkPanel=useCallback(()=>{setPkOpen(false);setPkPosition(null);},[]);
  useEffect(()=>{
    if(minimized)closePkPanel();
  },[minimized,closePkPanel]);
  const pkVideoHeight=roomHeight?Math.round(roomHeight*.54):250;
  useEffect(()=>{
    for(const field of ['giftEvents','paidGiftEvents']){
      const events=membership.state?.[field];
      if(!Array.isArray(events))continue;
      const previous=eventCursor.current[field];
      for(const event of events){
        if(previous!=null&&event.id>previous&&!blocked.includes(event.sender)){
          showGift(event.sender+'|'+event.nonce,event.customGift??roomVideoGiftByName.get(event.gift),event);
        }
      }
      eventCursor.current[field]=Math.max(previous??0,...events.map(event=>event.id));
    }
  },[membership.state]);
  useEffect(()=>{if(minimized)setEffects([])},[minimized]);
  const [giftSource,setGiftSource]=useState(ANDROID_TRIAL_DIAMONDS?'trial':'paid');
  const trialGift=giftSource==='trial';
  const giftBalance=ANDROID_TRIAL_DIAMONDS&&!trialGift?membership.paidSupportBalance:membership.supportBalance;
  const lastGiftId=[membership.state?.giftEvents?.at(-1)?.id,membership.state?.paidGiftEvents?.at(-1)?.id].join('/');
  const hostSummary=useRoomHost(membership.act,!officialHelp&&!!membership.state&&!minimized,lastGiftId);
  const hostPhoto=isHost?avatar:hostSummary.avatar;
  const displayHostName=room.ownerName||room.host||hostSummary.profileName||'';
  const roster=membership.state?.people||[];
  const seatedKey=JSON.stringify(roster.filter(person=>person.uid!==room.ownerUid&&
    (audio?audioSlot(person,room.ownerUid)!==null:person.seat>0)&&!blocked.includes(person.uid)).map(person=>person.uid).sort());
  const [micPortraits,setMicPortraits]=useState({});
  const roomRequest=useRef(membership.act);roomRequest.current=membership.act;
  useEffect(()=>{
    const uids=JSON.parse(seatedKey);
    if(!uids.length){setMicPortraits({});return;}
    let active=true;
    void roomRequest.current('micPortraits',{uids}).then(data=>{
      if(active&&Array.isArray(data?.portraits)){
        setMicPortraits(Object.fromEntries(data.portraits.filter(person=>
          uids.includes(person.uid)&&person.avatar).map(person=>[person.uid,person.avatar])));
      }
    }).catch(()=>{});
    return ()=>{active=false;};
  },[room.id,seatedKey]);
  const people=roster.map(person=>({...person,avatar:person.uid===room.ownerUid?hostPhoto:micPortraits[person.uid]||person.avatar}));
  const guests=Object.fromEntries(people.filter(p=>p.uid!==room.ownerUid&&p.seat>0).map(p=>[p.uid,p.name]));
  const self=people.find(p=>p.uid===userId);
  const onStage=audio?audioSlot(self,room.ownerUid)!==null:(self?.seat??0)>0;
  const isGuest=onStage&&!self?.muted;
  const videoCanPublish=isHost?(self?.seat??0)>=0:!pk&&isGuest;
  const audioCanPublish=onStage&&!self?.muted;
  useStartInvites(!!(inviteFriends&&isHost&&(mediaControls?.micOn||mediaControls?.cameraOn)),membership.act);
  const micFree=membership.state?.micFree===true;
  const micModeKnown=typeof membership.state?.micFree==='boolean';
  const canApprove=isHost||membership.state?.roomAdmin||membership.state?.appStaff;
  const canEditCover=isHost||(officialHelp&&membership.state?.appStaff);
  const canModerate=uid=>uid===room.ownerUid?!!membership.state?.appStaff:canApprove;
  const canManageRoomPresence=person=>!person.removalProtected&&canModerate(person.uid);
  const canRemoveVoiceParticipant=person=>audio&&(canManageRoomPresence(person)||person.founderRoomRemovalAllowed===1);
  const activeVideoGuest=!audio&&people.find(person=>person.uid!==room.ownerUid&&person.seat>0);
  const [managedGuestUid,setManagedGuestUid]=useState(null);
  const managedGuest=people.find(person=>person.uid===managedGuestUid&&person.seat>0);
  const [guestActionPending,setGuestActionPending]=useState(false);
  const guestActionLock=useRef(false);
  function openGuestControls(person){
    if(!isHost||!person||person.uid===userId)return;
    setManagedGuestUid(person.uid);
    setRoomMenu('guest');
  }
  async function setGuestMediaLock(uid,source,locked){
    if(guestActionLock.current)return;
    guestActionLock.current=true;
    setGuestActionPending(true);
    try{
      const result=await membership.act('videoGuestControl',{uid,source,locked});
      const field=source==='camera'?'videoCameraLocked':'videoMicLocked';
      const guest=result?.people?.find(person=>person.uid===uid&&person.seat>0);
      if(!guest||!Object.hasOwn(guest,field)||Boolean(guest[field])!==locked)throw Error(appText('تعذّر تأكيد التحكم بوسائط الضيف'));
    }catch(error){
      Alert.alert(appText('إدارة الضيف'),uiError(error,appText('تعذّر تأكيد التحكم بوسائط الضيف')));
    }finally{
      guestActionLock.current=false;
      setGuestActionPending(false);
    }
  }
  const commentsLocked=!audio&&!!self?.videoCommentsLocked;
  function videoRoomActions(person){
    if(audio||!canApprove||!person||person.uid===userId||person.uid===room.ownerUid)return [];
    const uid=person.uid;
    return [
      {text:appText(person.videoCommentsLocked?'السماح بالتعليقات':'كتم التعليقات'),onPress:()=>act('videoCommentMute',{uid,locked:!person.videoCommentsLocked})},
      ...(!person.removalProtected?[{text:appText('طرد وحظر من البث'),onPress:()=>Alert.alert(appText('طرد وحظر من البث'),person.name+' · '+appText('سيُمنع من العودة حتى رفع الحظر.'),[
        {text:appText('إلغاء'),style:'cancel'},{text:appText('طرد وحظر من البث'),style:'destructive',onPress:()=>act('ban',{uid})}
      ])}]:[])
    ];
  }
  function videoGuestActions(person){
    if(!person||audio||!isHost||person.uid===userId)return [];
    const uid=person.uid;
    return [
      {text:appText(person.videoCameraLocked?'السماح بكاميرا الضيف':'إيقاف كاميرا الضيف'),onPress:()=>setGuestMediaLock(uid,'camera',!person.videoCameraLocked)},
      {text:appText(person.videoMicLocked?'السماح بميكروفون الضيف':'كتم ميكروفون الضيف'),onPress:()=>setGuestMediaLock(uid,'mic',!person.videoMicLocked)},
      ...(!person.removalProtected?[{text:appText('إنهاء اتصال الضيف'),onPress:()=>Alert.alert(appText('إنهاء اتصال الضيف'),appText('سيبقى الضيف في البث كمشاهد.'),[
        {text:appText('إلغاء'),style:'cancel'},{text:appText('إنهاء اتصال الضيف'),style:'destructive',onPress:()=>act('videoGuestEnd',{uid})}
      ])}]:[])
    ];
  }
  const broadcast=broadcastWords(locale);
  const requests=people.filter(p=>p.waiting&&!blocked.includes(p.uid));
  const showStageRequests=audio&&canApprove&&stagePanelVisible&&!keyboardOn;
  const requested=self?.waiting;
  const act=(op,extra)=>membership.act(op,extra).catch(e=>Alert.alert(appText('الغرفة'),uiError(e)));
  const [seatMenu,setSeatMenu]=useState(null);
  const roomSurface=useRef(null);
  function placePkPanel(){
    pkAnchor.current?.measureInWindow((x,y,width)=>{
      roomSurface.current?.measureInWindow((rx,ry,rw,rh)=>{
        if(!width||!rw||!rh)return;
        const panelWidth=Math.min(298,rw-16);
        const left=Math.max(8,Math.min(rw-panelWidth-8,x-rx+width/2-panelWidth/2));
        const above=y-ry-6;
        setPkPosition({left,width:panelWidth,bottom:Math.max(0,rh-above),maxHeight:Math.min(300,Math.max(60,above-8))});
      });
    });
  }
  useEffect(()=>{
    if(!pkOpen||minimized)return;
    const frame=requestAnimationFrame(placePkPanel);
    return ()=>cancelAnimationFrame(frame);
  },[pkOpen,minimized,roomHeight,keyboardOn]);
  function visitRoomPerson(person){
    if(!person?.uid)return;
    onHostProfile(person.uid,person.name,person.avatar);
  }
  function offerProfileVisit(person){
    if(!person?.uid)return;
    setMessageMenu({title:person.name,options:[{text:appText('زيارة الحساب'),onPress:()=>visitRoomPerson(person)}]});
  }
  const menuRequest=useRef(0);
  const seatMovePending=useRef(false);
  const menuPerson=seatMenu&&people.find(p=>audioSlot(p,room.ownerUid)===seatMenu.slot);
  const menuLocked=!!seatMenu&&!!membership.state?.lockedSlots?.includes(seatMenu.slot);
  useEffect(()=>{
    if(seatMenu&&menuPerson?.uid!==seatMenu.uid)setSeatMenu(null);
  },[seatMenu,menuPerson?.uid]);
  async function selectRoomMusic(id){
    try{await membership.act('roomMusic',{id});setRoomMusicOpen(false);}
    catch(error){Alert.alert(appText('مكتبة الأغاني'),uiError(error));}
  }
  function openRoomMusic(){
    Keyboard.dismiss();
    closeRoomMenu();
    setGiftOpen(false);
    setRoomMusicOpen(true);
  }
  async function updateRoomSettings(settings, close=false){
    if(roomActionLock.current)return;
    roomActionLock.current=true;
    setRoomActionPending(true);
    try{
      const confirmed=await membership.act('settings',settings);
      if(typeof settings.micFree==='boolean'&&confirmed?.micFree!==settings.micFree){
        throw Error(appText('تعذّر إتمام العملية. حاول مجددًا.'));
      }
      if(close){setPin('');closeRoomMenu()}
    }catch(error){Alert.alert(appText("الغرفة"),uiError(error))}
    finally{roomActionLock.current=false;setRoomActionPending(false)}
  }
  const allowSelfGift=isHost&&(!ANDROID_TRIAL_DIAMONDS||trialGift);
  function selectGiftRecipient(uid){
    if(giftSending.current)return;
    if(uid&&!giftEditionAllowed(Platform.OS,userId,people.find(person=>person.uid===uid)||uid)){
      // Keep the refused explicit target selected as invalid, never silently
      // replace it with the owner or a different eligible participant.
      setGiftTarget(uid);setGiftIssue(appText(phoneOnlyGiftMessage));return;
    }
    setGiftIssue('');
    setGiftTarget(uid&&(uid!==userId||allowSelfGift)?uid:null);
  }
  function openGifts(uid){
    if(uid&&!giftEditionAllowed(Platform.OS,userId,people.find(person=>person.uid===uid)||uid)){
      dismissRepeat();Alert.alert(appText('صندوق الهدايا'),appText(phoneOnlyGiftMessage));return;
    }
    dismissRepeat();
    Keyboard.dismiss();
    closePkPanel();
    setRoomMenu(null);
    setMessageMenu(null);
    setReport(null);
    setRoomMusicOpen(false);
    selectGiftRecipient(uid);
    setSeatMenu(null);
    setGiftOpen(true);
  }
  const crossEditionHost=oppositeEditionGift(Platform.OS,userId,room.ownerUid);
  const mixedGiftRoom=crossEditionHost||people.some(person=>oppositeEditionGift(Platform.OS,userId,person));
  const giftPeople=giftEditionPeople(Platform.OS,userId,people.filter(person=>!blocked.includes(person.uid)))
    .map(person=>person.uid===userId?{...person,avatar}:person)
    .sort((a,b)=>Number(b.uid===room.ownerUid)-Number(a.uid===room.ownerUid));
  // The generic gift button in a Pi-hosted room must not silently default
  // to a different Android visitor. The sender chooses an eligible recipient.
  const selectedPerson=giftRoomRecipient(Platform.OS,giftPeople,{ownerUid:room.ownerUid,userId,targetUid:giftTarget,allowSelf:allowSelfGift,defaultToSelf:allowSelfGift&&(trialGift||!!pk),
    selfRecipient:membership.state?{uid:userId,name:username,avatar}:null});
  const recipientUid=selectedPerson?.uid;
  const recipientReady=giftOpen&&!minimized&&!!selectedPerson&&giftEditionAllowed(Platform.OS,userId,selectedPerson)&&(recipientUid!==userId||allowSelfGift);

  const activeRepeatOverlap=repeatEffectOverlaps(fx?.gift,Dimensions.get('window').width,roomHeight);
  const repeatQueueOverlap=activeRepeatOverlap||effects.some(effect=>effect.key===repeatGift?.effectKey&&repeatEffectOverlaps(effect.gift,Dimensions.get('window').width,roomHeight));
  const repeatScope=JSON.stringify([room.id,membership.session,userId,giftSource,self?.seat??null,!!self?.waiting,!!self?.muted,!!membership.state?.locked,pk?.id??null]);
  const repeatBlocked=!membership.state||!self||!!self.waiting||!!membership.state?.locked||!!self.videoCommentsLocked||!!roomClosedRef.current||minimized||keyboardOn||!!roomMenu||!!seatMenu||!!pkOpen||roomMusicOpen||gameVisible||pickerVisible||!!messageMenu||!!report;
  repeatContext.current={scope:repeatScope,blocked:repeatBlocked,pickerOpen:giftOpen,people:giftPeople,userId,allowSelf:allowSelfGift};
  useEffect(()=>{
    if(repeatRef.current&&!repeatMatches(repeatRef.current,repeatContext.current))dismissRepeat();
  },[repeatScope,repeatBlocked,giftOpen,recipientUid,blocked,people]);
  useEffect(()=>{
    if(!repeatGift?.pending||repeatRef.current!==repeatGift||repeatQueueOverlap)return;
    if(!repeatMatches(repeatGift,repeatContext.current)){dismissRepeat();return}
    const next=activateRepeat(repeatGift,false);
    repeatRef.current=next;setRepeatCountdown(3);setRepeatGift(next);
  },[repeatGift,repeatQueueOverlap]);
  useEffect(()=>{
    if(!repeatGift?.pending)return;
    const timeout=setTimeout(()=>{if(repeatRef.current===repeatGift)dismissRepeat()},Math.max(0,repeatGift.pendingUntil-Date.now()));
    return()=>clearTimeout(timeout);
  },[repeatGift]);
  useEffect(()=>{
    if(!repeatGift||repeatGift.pending)return;
    const tick=()=>{if(repeatRef.current!==repeatGift)return;const seconds=repeatSeconds(repeatGift);if(!seconds)dismissRepeat();else setRepeatCountdown(seconds)};
    tick();const timer=setInterval(tick,200);return()=>clearInterval(timer);
  },[repeatGift]);
  useEffect(()=>{
    const listener=AppState.addEventListener('change',state=>{if(state!=='active')dismissRepeat()});
    return()=>{repeatRef.current=null;listener.remove()};
  },[room.id,userId,membership.session]);
  function repeatIsCurrent(record,allowPicker=false){
    const current=auth().currentUser;
    return !!current&&giftEditionAllowed(Platform.OS,userId,record?.recipientUid)&&(allowPicker||!record?.pending)&&!current.isAnonymous&&current.uid===userId&&AppState.currentState==='active'&&!roomClosedRef.current&&repeatMatches(record,repeatContext.current,Date.now(),allowPicker);
  }
  function armRepeat(record){
    const next={...record,pending:true,pendingUntil:Date.now()+60000,expires:0};
    if(!repeatIsCurrent(next,true))return;
    repeatRef.current=next;setRepeatCountdown(0);setRepeatGift(next);
  }
  const luckNonce=useRef(null);
  async function sendRoomGift(gift,quantity=1,repeatRequest=null){
    if(giftSending.current||(repeatLock.current&&!repeatRequest))return;
    if(roomClosedRef.current){setGiftIssue("الغرفة مغلقة");return}
    if(roomLuckGifts.includes(gift)){
      dismissRepeat();
      if(repeatRequest||!membership.state?.luckTest)return;
      const key=JSON.stringify([room.id,'luck-test',gift[1]]);
      if(luckNonce.current?.key!==key)luckNonce.current={key,nonce:Crypto.randomUUID()};
      const nonce=luckNonce.current.nonce;
      giftSending.current=true;
      setGiftIssue('');
      try{
        const receipt=await membership.act('luckGiftTest',{nonce,gift:gift[1],cost:gift[2]});
        const outcome=verifiedTrialGiftOutcome(receipt,{nonce,gift:gift[1],cost:gift[2]});
        if(!outcome)throw Error(appText('تعذّر تأكيد الهدية. أعد المحاولة.'));
        if(auth().currentUser?.uid!==userId||roomClosedRef.current)return;
        setTrialGiftOutcome({...outcome,nonce,userId,roomId:room.id});
        luckNonce.current=null;
        setGiftOpen(false);
        const text=appText(gift[1])+' · '+appText('نتيجة تجريبية')+' ×'+receipt.multiplier+' · '+appText('المكافأة')+' '+fmt(receipt.award)+' 💎';
        const afterId=membership.state?.chat?.at(-1)?.id??0;
        setGiftComments(rows=>[...rows.slice(-59),{key:'luck:'+nonce,afterId,sender:userId,text}]);
        showGift('luck-test|'+userId+'|'+nonce,gift);
      }catch(error){setGiftIssue(uiError(error));}
      finally{giftSending.current=false;}
      return;
    }
    const recipient=repeatRequest?giftPeople.find(person=>person.uid===repeatRequest.recipientUid):selectedPerson;
    const recipientUid=recipient?.uid;
    const attemptedRecipient=repeatRequest?.recipientUid||giftTarget||recipientUid;
    if(attemptedRecipient&&!giftEditionAllowed(Platform.OS,userId,recipient||attemptedRecipient)){
      if(repeatRequest){dismissRepeat();Alert.alert(appText('صندوق الهدايا'),appText(phoneOnlyGiftMessage));}
      else setGiftIssue(appText(phoneOnlyGiftMessage));
      return;
    }
    if(!recipientUid||(!repeatRequest&&!recipientReady)||(repeatRequest&&(!repeatIsCurrent(repeatRequest)||repeatRef.current!==repeatRequest))){
      setGiftIssue(appText(giftTarget?'المستلم غير متاح':'اختر مستلمًا للهدية'));return;
    }
    setGiftIssue('');
    const cost=giftQuantityCost(gift[2],quantity);
    if(cost===null){setGiftIssue(appText('تعذّر تأكيد الهدية. أعد المحاولة.'));return}
    const intent={roomId:room.id,session:membership.session,userId,giftSource,recipientUid,recipientName:recipient.name,gift,quantity,cost,scope:repeatScope};
    // Preserve the old retry key for existing ambiguous first-send attempts.
    const key=JSON.stringify([room.id,giftSource,recipientUid,gift[1],quantity]);
    giftSending.current=true;
    try{
      if(auth().currentUser?.uid!==userId||roomClosedRef.current||repeatContext.current?.scope!==intent.scope)return;
      if(repeatRequest){
        if(repeatRef.current!==repeatRequest||!repeatIsCurrent(repeatRequest))return;
        const [catalog,snapshot]=await Promise.all([
          mediaRequest('/account-number',{op:'customGiftList'}),
          membership.act('poll'),
        ]);
        const currentGift=repeatCatalogueGift(repeatRequest,catalog?.gifts,roomVideoGifts);
        const freshBalance=repeatPollBalance(snapshot,trialGift,ANDROID_TRIAL_DIAMONDS);
        const freshSelf=snapshot?.people?.find(p=>p.uid===userId);
        const freshTarget=snapshot?.people?.find(p=>p.uid===recipientUid);
        if(!currentGift||freshBalance===null||freshBalance<cost||!freshSelf||freshSelf.waiting||freshSelf.seat!==self?.seat||!!freshSelf.muted!==!!self?.muted||snapshot.locked||freshSelf.videoCommentsLocked||!freshTarget||!giftEditionAllowed(Platform.OS,userId,freshTarget)||freshTarget.waiting||repeatRef.current!==repeatRequest||!repeatIsCurrent(repeatRequest)){
          dismissRepeat();Alert.alert(appText('تعذّر تأكيد الهدية. أعد المحاولة.'));return;
        }
      }else if(!repeatContext.current?.pickerOpen||!repeatContext.current?.people?.some(p=>p.uid===recipientUid)||recipientUid===userId&&!allowSelfGift)return;
      if(!giftEditionAllowed(Platform.OS,userId,recipientUid)){setGiftIssue(appText(phoneOnlyGiftMessage));return;}
      const nonce=giftNonces.current.get(key)??Crypto.randomUUID();
      giftNonces.current.set(key,nonce);
      const receipt=trialGift
        ?await membership.act('phoneTrialGift',{recipient:recipientUid,nonce,gift:gift[1],cost,quantity})
        :await membership.act('paidGift',{recipient:recipientUid,nonce,gift:gift[1],cost,quantity});
      if(receipt?.nonce!==nonce||((receipt.trial===true)!==trialGift)||receipt.recipient!==recipientUid||receipt.diamonds!==cost||receipt.gift!==gift[1]){
        throw Error(appText("تعذّر تأكيد الهدية. أعد المحاولة."));
      }
      giftNonces.current.delete(key);
      if(auth().currentUser?.uid!==userId||roomClosedRef.current)return;
      setGiftOpen(false);
      showGift(userId+'|'+nonce,gift,{sender:userId,senderName:username,recipient:recipientUid,recipientName:recipient.name,quantity});
      if(!repeatRequest||repeatRef.current===repeatRequest)armRepeat({...intent,effectKey:userId+'|'+nonce});
    }catch(error){
      if(repeatRequest)Alert.alert(appText('تعذّر تأكيد الهدية. أعد المحاولة.'),uiError(error));
      else setGiftIssue(uiError(error));
    }finally{giftSending.current=false}
  }
  async function repeatLastGift(){
    let record=repeatRef.current;
    if(record&&!giftEditionAllowed(Platform.OS,userId,record.recipientUid)){dismissRepeat();Alert.alert(appText('صندوق الهدايا'),appText(phoneOnlyGiftMessage));return;}
    if(repeatLock.current||giftSending.current||!repeatIsCurrent(record)){if(!repeatLock.current&&!giftSending.current)dismissRepeat();return;}
    record={...record,expires:Date.now()+giftRepeatMs};repeatRef.current=record;setRepeatGift(record);setRepeatCountdown(3);
    repeatLock.current=true;setRepeatPending(true);
    try{await sendRoomGift(record.gift,record.quantity,record)}
    finally{repeatLock.current=false;setRepeatPending(false)}
  }
  async function moveToMic(slot){
    if(seatMovePending.current)return;
    seatMovePending.current=true;
    try{await act('move',{slot})}finally{seatMovePending.current=false}
  }
  function onSeat({slot,person,anchor,micName,showMenu,toggleMic,micOn}){
    const request=++menuRequest.current;
    const locked=membership.state?.lockedSlots?.includes(slot)||(!canApprove&&membership.state?.locked);
    if(!person&&!locked&&!showMenu&&(canApprove||micFree)){void moveToMic(slot);return}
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
    if(confirm&&!await new Promise(resolve=>Alert.alert(appText('تغيير نوع الغرفة ينهي الجولة الحالية. متابعة؟'),undefined,[{text:appText('إلغاء'),onPress:()=>resolve(false)},{text:appText('متابعة'),onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)})))return;
    try{await membership.act('audioMode',{kind,rev:audioTable?.rev||0,confirm});setRoomMenu(null);}
    catch(e){Alert.alert(appText('الغرفة'),uiError(e));}
  }
  function gameMic(person,{secured}){
    const slot=audioSlot(person,room.ownerUid);
    let anchor;
    const local=person.uid===userId;
    return <TouchableOpacity ref={node=>{anchor=node;}} disabled={slot===null} accessibilityRole="button" accessibilityLabel={person.name}
      style={{alignItems:'center',gap:1}} onPress={()=>onSeat({slot,person,anchor,micName:person.name,
        toggleMic:mediaControls?.mic,micOn:mediaControls?.micOn})}>
      <MicFace compact person={person} host={person.uid===room.ownerUid} speaking={local&&mediaControls?.speaking===true&&!person.muted} muted={!!person.muted||local&&mediaControls?.micOn===false}/>
      <Text numberOfLines={1} style={{maxWidth:74,color:'#fff',fontSize:11,textAlign:'center'}}>{person.name}</Text>
      {secured!=null&&<Text style={{color:'#f5d693',fontSize:9}}>{secured}/4</Text>}
      {(person.muted||local&&mediaControls?.micOn===false)&&<Text accessibilityLabel={appText('الميكروفون مكتوم')} style={{fontSize:9,position:'absolute',top:13,right:0}}>🔇</Text>}
    </TouchableOpacity>;
  }
  function requestGameMic(){
    const slot=Array.from({length:8},(_,i)=>i+1).find(n=>!membership.state.lockedSlots?.includes(n)&&!people.some(p=>audioSlot(p,room.ownerUid)===n));
    if(!slot){Alert.alert(appText('لا يوجد مقعد متاح'));return;}
    if(canApprove||(micFree&&!membership.state.locked))moveToMic(slot);
    else act('request',{slot,permissionOnly:true});
  }
  function micOptions(){
    const {slot,uid}=seatMenu;
    const options=[];
    if(!uid&&!menuLocked&&(canApprove||(micFree&&!membership.state.locked))){
      options.push({text:appText('صعود'),onPress:()=>moveToMic(slot)});
    }else if(!uid&&!menuLocked&&!onStage&&!isHost){
      options.push({text:requested?appText('إلغاء الطلب'):broadcast.ask,onPress:()=>act(requested?'cancel':'request',{slot,permissionOnly:true})});
    }
    if(uid===userId){
      options.push({text:seatMenu.micOn?appText('كتم'):appText('تشغيل المايك'),disabled:!!self?.muted||!seatMenu.toggleMic,onPress:seatMenu.toggleMic},
        {text:appText('إنزال'),onPress:()=>act('stepDown')});
    }else if(uid&&uid!==userId&&menuPerson&&(canManageRoomPresence(menuPerson)||canRemoveVoiceParticipant(menuPerson))){
      if(canManageRoomPresence(menuPerson))options.push({text:menuPerson?.muted?appText('إلغاء الكتم'):appText('كتم'),onPress:()=>act(menuPerson?.muted?'unmute':'mute',{uid})});
      options.push({text:appText('إنزال'),onPress:()=>act('demote',{uid})},
        {text:appText('طرد'),onPress:()=>act('eject',{uid})});
    }
    if(uid&&menuPerson)options.push({text:appText('زيارة الحساب'),onPress:()=>visitRoomPerson(menuPerson)});
    options.push({text:appText('إرسال هدية'),onPress:()=>openGifts(uid)});
    if(canApprove){
      if(!uid&&!menuLocked){
        for(const person of requests)options.push({text:appText('صعود')+' · '+person.name,key:person.uid,
          onPress:()=>act('approve',{uid:person.uid,slot})});
      }
      if(menuLocked||!menuPerson?.removalProtected&&(!uid||uid!==room.ownerUid||isHost||membership.state.appStaff))
        options.push({text:menuLocked?appText('فتح المايك'):appText('قفل المايك'),onPress:()=>act('slot',{slot,locked:!menuLocked})});
    }
    if(uid&&uid!==userId){
      options.push({text:appText('إبلاغ عن مشارك'),onPress:()=>startReport('participant',JSON.stringify([room.id,uid]))});
      if(!blocked.includes(uid))options.push({text:appText('حظر المستخدم'),onPress:()=>blockUser(uid)});
    }
    return options;
  }
  useEffect(()=>{
    const unsub=officialHelp?()=>{}:roomRef.onSnapshot(d=>{
      roomClosedRef.current=!d.exists||d.data()?.status==='closed';
      if(roomClosedRef.current&&(!d.metadata.fromCache||d.exists))exitRoomOnce();
    },e=>console.warn('Room status listener',e.code));
    const blockedSub=firestore().collection('users').doc(userId).collection('blocked').onSnapshot(s=>setBlocked(s.docs.map(d=>d.id)),e=>console.warn('Room moderation listener',e.code));
    return()=>{unsub();blockedSub()};
  },[room.id,userId]);
  const admitted=Boolean(membership.state);
  useEffect(()=>{
    if(!admitted||officialHelp)return;
    return roomRef.collection('messages').orderBy('createdAt','asc').limitToLast(100).onSnapshot(snapshot=>{
      setLegacyChat(snapshot.docs.map(d=>({...d.data(),id:d.id,legacy:true})));
    },()=>{});
  },[room.id,admitted]);
  const [guestMedia,setGuestMedia]=useState(null);
  useEffect(()=>{if(!requested&&!onStage)setGuestMedia(null);},[requested,onStage]);
  function stagePanel(){
    if(pk)return null;
    if(!isHost)return <Small title={appText(onStage?'إنهاء الاتصال':requested?'إلغاء الاتصال':'اتصال بالمضيف')} onPress={()=>{
      if(onStage||requested){void act(onStage?'stepDown':'cancel');return}
      function call(callMode){
        setGuestMedia({mic:true,camera:callMode==='video'});
        void act('request',{callMode});
      }
      Alert.alert(appText('اتصال بالمضيف'),appText('اختر ما تريد تشغيله عند قبول طلبك.'),[
        {text:appText('إلغاء'),style:'cancel'},
        {text:appText('صوت فقط'),onPress:()=>call('audio')},
        {text:appText('صوت وكاميرا'),onPress:()=>call('video')}
      ]);
    }}/>;

    return null;
  }
  const [filterDraft,setFilterDraft]=useState('');

  const [helpText,setHelpText]=useState('');
  const submittingReport=useRef(false);
  function startReport(kind,subject){
    setHelpText('');
    setSeatMenu(null);setMessageMenu(null);setRoomMenu(null);
    setReport({kind,subject,id:Crypto.randomUUID()});
  }
  async function sendReport(reason){
    if(!report||submittingReport.current)return;
    submittingReport.current=true;
    try{
      const result=await supportRequest('caseCreate',{...report,detail:reason});
      setReport(null);Alert.alert(appText(report.kind==='help'?'تم إرسال طلب المساعدة':'تم إرسال البلاغ'),appText('رقم الطلب')+' · '+result.id);
    }catch(error){Alert.alert(appText('تعذر الإبلاغ'),uiError(error))}
    finally{submittingReport.current=false}
  }
  async function blockUser(uid){
    try{
      await firestore().collection('users').doc(userId).collection('blocked').doc(uid).set({createdAt:firestore.FieldValue.serverTimestamp()});
      await mediaRequest('/account-number',{op:'dmBlock',peer:uid,blocked:true}).catch(()=>{});
      Alert.alert(appText('تم الحظر'));
    }catch(error){Alert.alert(appText('تعذر الحظر'),uiError(error))}
  }
  function moderateMessage(m){
    if(!m?.id||!userId)return;
    const own=m.userUid===userId;
    const options=[];
    const copyText=value=>{try{Clipboard.setString(value);}catch(e){Alert.alert(appText('تعذّر النسخ'));}};
    if(m.text)options.push({text:appText('نسخ الرسالة'),onPress:()=>copyText(m.text)});
    if(m.userName)options.push({text:appText('نسخ الاسم'),onPress:()=>copyText(m.userName)});
    if(canApprove&&!m.legacy&&(m.userUid!==room.ownerUid||isHost||membership.state.appStaff)){
      const pinned=membership.state?.pinned?.id===m.id;
      options.push({text:pinned?appText('إلغاء التثبيت'):appText('تثبيت الرسالة'),onPress:()=>act('pinMessage',{id:pinned?null:m.id})});
    }
    if(own||isHost||(!m.legacy&&canModerate(m.userUid)))options.push({text:appText('حذف الرسالة'),onPress:()=>Alert.alert(appText('حذف الرسالة'),appText('هل تريد حذف هذه الرسالة للجميع؟'),[
      {text:appText('إلغاء'),style:'cancel'},{text:appText('حذف'),style:'destructive',onPress:async()=>{
        try{if(m.legacy)await roomRef.collection('messages').doc(m.id).delete();else await membership.act('deleteMessage',{id:m.id})}
        catch(e){Alert.alert(appText('تعذر حذف الرسالة'),uiError(e))}
      }}])});
    if(m.userUid&&!own){
      const participant=people.find(person=>person.uid===m.userUid);
      options.push(...videoRoomActions(participant));
      options.push({text:appText('إبلاغ'),onPress:()=>startReport('message',JSON.stringify([room.id,m.userUid,String(m.id)]))});
      options.push({text:appText('حظر المستخدم'),onPress:()=>blockUser(m.userUid)});
    }
    if(options.length)setMessageMenu({title:m.userName,options});
  }
  useEffect(()=>{
    const s=Keyboard.addListener('keyboardDidShow',()=>setKeyboardOn(true));
    const h=Keyboard.addListener('keyboardDidHide',()=>setKeyboardOn(false));
    return ()=>{s.remove();h.remove()};
  },[]);
  async function pickRoomChatPhoto(){
    if(!userId||!room?.id||roomClosedRef.current||commentsLocked||sendingRef.current||photoChoiceLock.current)return;
    photoChoiceLock.current=true;setChoosingChatPhoto(true);
    Keyboard.dismiss();setGiftOpen(false);closePkPanel();
    try{
      const selected=await chooseChatPhoto();
      if(selected&&chatMounted.current&&!roomClosedRef.current)setChatPhoto(selected);
    }catch(e){if(chatMounted.current)Alert.alert(appText('تعذّرت معالجة الصورة. اختر صورة أخرى.'),uiError(e));}
    finally{photoChoiceLock.current=false;if(chatMounted.current)setChoosingChatPhoto(false);}
  }
  async function sendMessage(quick=null){
    const direct=!!quick&&Object.hasOwn(quick,"text")&&Object.hasOwn(quick,"stickerId");
    const text=direct?quick.text:message.trim(),photo=direct?null:chatPhoto,stickerId=direct?quick.stickerId:messageSticker;
    if(!chatDraftValid(text,photo,500,stickerId)||!userId||!room?.id||sendingRef.current||photoChoiceLock.current||commentsLocked)return;
    if(roomClosedRef.current)return Alert.alert(appText('الغرفة مغلقة'),appText('لا يمكن إرسال رسائل بعد إغلاق الغرفة'));
    if(text.length>500)return Alert.alert(appText('الرسالة طويلة'),appText('الحد الأقصى 500 حرف'));
    sendingRef.current=true;
    setSending(true);
    try{
      await membership.act('message',{text,...(photo?{photo}:{}),...(stickerId?{stickerId}:{})});
      // Do not erase edits typed while the network request was in flight.
      if(!direct){setMessage(current=>current.trim()===text?'':current);
      setChatPhoto(current=>current===photo?null:current);
      setMessageSticker(current=>current===stickerId?null:current);}
    }catch(e){Alert.alert(appText('تعذر إرسال الرسالة'),uiError(e))}
    finally{sendingRef.current=false;setSending(false)}
  }
  async function closeHostedRoom(){
    if(!isHost||!room?.id||closingRoom)return;
    setClosingRoom(true);
    closingByHostRef.current=true;
    try{
      await firestore().collection('rooms').doc(room.id).update({status:'closed'});
          if(MEDIA_CONFIGURED)void mediaRequest('/close-room',{roomId:room.id,session:membership.session}).catch(()=>Alert.alert(appText('تعذر إنهاء بث الغرفة على الخادم')));
      setRoomMenu(null);
      exitRoomOnce();
    }catch(e){closingByHostRef.current=false;Alert.alert(appText('تعذر إغلاق الغرفة'),uiError(e))}
    finally{setClosingRoom(false)}
  }
  function confirmCloseHostedRoom(){
    if(!isHost)return;
    Alert.alert(appText('إغلاق الغرفة للجميع'),appText('سيتم إغلاق الغرفة ولن يتمكن المشاركون من إرسال رسائل جديدة.'),[
      {text:appText('إلغاء'),style:'cancel'},
      {text:appText('إغلاق الغرفة'),style:'destructive',onPress:closeHostedRoom}
    ]);
  }
  function closeRoomMenu(){
    Keyboard.dismiss();
    setPin('');
    setRoomMenu(null);
  }
  function goBackFromRoomMenu(){
    if(roomMenu==='cover'||roomMenu==='themes'||roomMenu==='roomGames'||roomMenu==='bans'||roomMenu==='filter'||roomMenu==='people'||roomMenu==='guest'||roomMenu==='friends'||roomMenu==='admins')setRoomMenu('settings');
    else closeRoomMenu();
  }
  const micLocked=!!self?.videoMicLocked||!!mediaControls?.micLocked;
  const cameraLocked=!!self?.videoCameraLocked||!!mediaControls?.cameraLocked;
  const micOption=(mediaControls||micLocked)&&<RoomOption
    title={appText(micLocked?'المضيف كتم الميكروفون':mediaControls?.micOn?'كتم الميكروفون':'تشغيل الميكروفون')}
    disabled={!mediaControls||mediaControls.busy||!!self?.muted||micLocked} onPress={mediaControls?.mic}/>;
  const minimizeOption=<RoomOption title={appText("تصغير الغرفة")} onPress={()=>{closeRoomMenu();onMinimize()}}/>;
  const roomSettings=<Modal visible={roomMenu!==null&&!minimized} transparent animationType="fade" onRequestClose={goBackFromRoomMenu}>
    {roomMenu==='terms'||roomMenu==='privacy'
      ?<PolicySheet key={roomMenu} page={roomMenu} endpoint={MEDIA_ENDPOINT} onClose={goBackFromRoomMenu}/>
      :<View style={S.roomMenuOverlay}>
      <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={closeRoomMenu}/>
      <KeyboardAvoidingView style={S.roomMenuPanel} behavior={Platform.OS==='ios'?'padding':undefined}>
        <View style={S.hostSettingsHeading}>
          <Text style={S.title}>{roomMenu==='callRequests'?appText('طلبات الاتصال'):roomMenu==='guest'?appText('إدارة الضيف'):roomMenu==='bans'?appText('المحظورون من الغرفة'):roomMenu==='cover'?appText('غلاف البث'):roomMenu==='admins'?appText('أدمن الغرفة'):roomMenu==='friends'?broadcast.invite:roomMenu==='filter'?appText('الكلمات المحظورة'):roomMenu==='people'?appText('المشاركون'):roomMenu==='themes'?appText('ثيمات الغرفة'):appText('إعدادات الغرفة')}</Text>
          <WindowControl icon={['themes','filter','people','guest','bans','friends','admins'].includes(roomMenu)?'‹':'×'} label={['themes','filter','people','guest','bans','friends','admins'].includes(roomMenu)?appText("رجوع"):appText("إغلاق")} onPress={goBackFromRoomMenu}/>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.roomMenuItems}>
          {roomMenu==='callRequests'&&pk?<Text style={S.muted}>{appText('طلبات الجيست غير متاحة أثناء PK')}</Text>:roomMenu==='callRequests'?<>
            {(!canApprove||!requests.length)&&<Text style={S.muted}>{appText('لا توجد طلبات اتصال')}</Text>}
            {canApprove&&requests.map(item=><View key={item.uid} style={S.seatRequest}>
              <Text numberOfLines={2} style={[S.white,{flex:1}]}>{item.name}{item.callMode?' · '+appText(item.callMode==='video'?'صوت وكاميرا':'صوت فقط'):''}</Text>
              <Small title={appText('قبول')} onPress={()=>act('approve',{uid:item.uid})}/>
              <Small title={appText('رفض')} onPress={()=>act('reject',{uid:item.uid})}/>
            </View>)}
          </>:roomMenu==='guest'&&!audio&&!pk&&isHost?<View>
            {managedGuest&&<Text style={S.white}>{managedGuest.name}</Text>}
            {videoGuestActions(managedGuest).map(option=><RoomOption key={option.text} title={option.text} disabled={guestActionPending} onPress={option.onPress}/>)}
            {!managedGuest&&<Text style={S.white}>{appText('المشارك غير متاح')}</Text>}
          </View>:roomMenu==='bans'&&canApprove?<RoomBans act={membership.act}/>:roomMenu==='roomGames'&&audio&&isHost&&!officialHelp?<RoomGamePicker kind={roomGame} choose={changeGame}/>:roomMenu==='admins'&&canApprove?<RoomAdmins act={membership.act}/>:roomMenu==='friends'&&canApprove?<FriendPicker act={membership.act} locale={locale}/>:roomMenu==='cover'&&canEditCover?<>
            <RoomOption title={appText('اختيار غلاف البث')} disabled={roomActionPending} onPress={()=>editRoomCover()}/>
            <RoomOption title={appText('إزالة الغلاف')} disabled={roomActionPending} onPress={()=>editRoomCover(true)}/>
          </>:roomMenu==='filter'&&canApprove?<>
            <TextInput placeholderTextColor={theme.secondary} style={[S.input,{width:'100%'}]} multiline maxLength={820} value={filterDraft} onChangeText={setFilterDraft}
              accessibilityLabel={appText('الكلمات المحظورة')} placeholder={appText('اكتب كل كلمة في سطر')}/>
            <RoomOption title={appText('حفظ')} disabled={roomActionPending} onPress={()=>updateRoomSettings({words:filterDraft.split(/[,،\n]/).map(v=>v.trim()).filter(Boolean)},true)}/>
          </>:roomMenu==='people'?<>
            {people.map(p=><View key={p.uid} style={{width:'100%',paddingVertical:6}}>
              <Text style={S.white}>{p.name}{p.uid===room.ownerUid?' 👑':''}</Text>
              {membership.state?.platformSupervisor&&p.uid!==userId&&!p.removalProtected&&<LiveSupervision uid={p.uid} request={membership.act} newId={Crypto.randomUUID}/>}
              {p.uid!==userId&&<View style={S.row}><Small plain title={appText('إبلاغ')} onPress={()=>startReport('participant',JSON.stringify([room.id,p.uid]))}/>
                {audio&&canRemoveVoiceParticipant(p)&&<>{canManageRoomPresence(p)&&<Small plain title={p.muted?appText('إلغاء الكتم'):appText('كتم')} onPress={()=>act(p.muted?'unmute':'mute',{uid:p.uid})}/>}
                  {(p.uid===room.ownerUid?p.seat>=0:p.seat>0)&&<Small plain title={appText('إنزال')} onPress={()=>act('demote',{uid:p.uid})}/>}
                  <Small plain title={appText('طرد')} onPress={()=>act('eject',{uid:p.uid})}/></>}
                {!audio&&!pk&&p.seat>0&&p.uid!==room.ownerUid&&isHost&&<Small plain title={appText('إدارة الضيف')} onPress={()=>openGuestControls(p)}/>}
                {videoRoomActions(p).map(option=><Small key={option.text} plain title={option.text} onPress={option.onPress}/>)}
                {!blocked.includes(p.uid)&&<Small plain title={appText('حظر المستخدم')} onPress={()=>blockUser(p.uid)}/>}</View>}
            </View>)}
          </>:roomMenu==='themes'&&canApprove?<>
            {[['default','الأصلي'],['palace','القصر الملكي'],['aurora','الشفق القطبي'],['dunes','كثبان القمر']].map(([theme,label])=>
              <RoomOption key={theme} title={(membership.state?.theme===theme?'✓ ':'')+label} onPress={()=>act('settings',{theme})}/>)}
            <RoomOption title={appText("اختيار خلفية من الاستوديو")} onPress={async()=>{
              try{const image=await choosePhoto(1000);if(image)await membership.act('settings',{theme:'upload',image})}
              catch(e){Alert.alert(appText('ثيم الغرفة'),uiError(e))}
            }}/>
          </>:<>
            {minimizeOption}
            {!audio&&<>
              {isHost&&<RoomOption title={appText('مكتبة الأغاني')} onPress={openRoomMusic}/>}
              {micOption}
              {(mediaControls||cameraLocked)&&<RoomOption title={appText(cameraLocked?'المضيف أوقف الكاميرا':mediaControls?.cameraOn?'إغلاق الكاميرا':'تشغيل الكاميرا')}
                disabled={!mediaControls||mediaControls.busy||mediaControls.cameraBusy||cameraLocked} onPress={mediaControls?.camera}/>}
              {mediaControls?.cameraOn&&<RoomOption title={appText("تبديل الكاميرا")}
                disabled={mediaControls.busy||mediaControls.cameraBusy||cameraLocked} onPress={mediaControls.flip}/>}
            </>}
            {audio&&isHost&&!officialHelp&&<RoomOption title={appText('نوع الغرفة')} onPress={()=>setRoomMenu('roomGames')}/>}
            <Text style={S.muted}>{appText(room.type==='video'?'معرّف البث':'معرّف الغرفة')}</Text>
            <CopyableId id={publicRoomNumber} style={S.muted}>{publicRoomNumber===null?appText('جارٍ تحميل الرقم…'):publicRoomNumber||appText('الرقم غير متاح حاليًا')}</CopyableId>
            <RoomOption title={appText("مشاركة الغرفة")} onPress={()=>{
              closeRoomMenu();
              Share.share({message:room.name+'\n'+MEDIA_ENDPOINT+'/room?room='+encodeURIComponent(room.id)})
                .catch(()=>Alert.alert(appText('تعذرت مشاركة الغرفة')));
            }}/>
            {audio&&isHost&&<RoomOption title={appText('مكتبة الأغاني')} onPress={openRoomMusic}/>}
            <RoomOption title={appText('المشاركون')+' · '+people.length} onPress={()=>setRoomMenu('people')}/>
            {!isHost&&<RoomOption title={appText('إبلاغ عن البث')} onPress={()=>startReport('room',JSON.stringify([room.id,room.ownerUid]))}/>}
            {!officialHelp&&!isHost&&!blocked.includes(room.ownerUid)&&<RoomOption title={appText('حظر المضيف')} onPress={()=>{closeRoomMenu();void blockUser(room.ownerUid)}}/>}
            {audio&&micOption}
            <RoomOption title={speakerMuted?appText("تشغيل سماعة الغرفة"):appText("كتم سماعة الغرفة")} onPress={()=>setSpeakerMuted(value=>!value)}/>
            {arenaAvailable&&<RoomOption title={'🎮 '+appText('ساحة كليبي')} onPress={()=>{closeRoomMenu();Keyboard.dismiss();setGiftOpen(false);setArenaOpen(true)}}/>}
            {SHOW_GREEDY_STAR&&<RoomOption title={roomWheelTitle(locale==='ar',false)} onPress={()=>{closeRoomMenu();Keyboard.dismiss();setGiftOpen(false);setGamePanel('picker')}}/>}
            <RoomOption title={chatVisible?appText('إخفاء الدردشة'):appText('إظهار الدردشة')} onPress={()=>{setChatVisible(v=>!v);closeRoomMenu()}}/>
            {audio&&canApprove&&<RoomOption title={(stagePanelVisible?appText('إخفاء طلبات المقاعد'):appText('طلبات المقاعد'))+' ('+requests.length+')'} onPress={()=>{closeRoomMenu();setStagePanelVisible(value=>!value)}}/>}
            {!audio&&!pk&&canApprove&&<RoomOption title={appText('طلبات الاتصال')+' · '+requests.length} onPress={()=>setRoomMenu('callRequests')}/>}
            {canApprove&&<RoomOption title={appText(membership.state?.shield?'إيقاف وضع الحماية':'تفعيل وضع الحماية')} disabled={roomActionPending}
              onPress={()=>updateRoomSettings({shield:!membership.state?.shield})}/>}
            {canApprove&&<>
              {!officialHelp&&<RoomOption title={appText('تعيين أدمن')} onPress={()=>setRoomMenu('admins')}/>}
              {canEditCover&&<RoomOption title={appText('تغيير غلاف البث')} onPress={()=>setRoomMenu('cover')}/>}
              <RoomOption title={broadcast.invite} onPress={()=>setRoomMenu('friends')}/>
              {canApprove&&<RoomOption title={appText('المحظورون من الغرفة')} onPress={()=>setRoomMenu('bans')}/>}
              {audio&&<MicFreedom label={broadcast.free} locale={locale} value={micFree} known={micModeKnown} disabled={roomActionPending||!micModeKnown} onChange={value=>updateRoomSettings({micFree:value})}/>}
              <RoomOption title={appText('الكلمات المحظورة')} onPress={()=>{setFilterDraft((membership.state.words||[]).join('\n'));setRoomMenu('filter')}}/>
              <RoomOption title={appText('مهلة الدردشة')+' · '+(membership.state?.slow||0)+' '+appText('ثانية')}
                disabled={roomActionPending} onPress={()=>{const times=[0,5,15,30];const i=times.indexOf(membership.state?.slow||0);void updateRoomSettings({slow:times[(i+1)%times.length]})}}/>
              {!officialHelp&&<RoomOption title={appText("ثيمات الغرفة")} onPress={()=>{Keyboard.dismiss();setPin('');setRoomMenu('themes')}}/>}
              <RoomOption title={membership.state?.locked?appText('🔓 فتح المايكات'):appText('🔒 قفل المايكات')} disabled={roomActionPending} onPress={()=>updateRoomSettings({locked:!membership.state.locked})}/>
              {!officialHelp&&<><SecretInput accessibilityLabel={appText("رقم سري من أربع خانات")} placeholderTextColor={theme.secondary} style={S.input} value={pin} keyboardType="number-pad" maxLength={4} placeholder={appText("رقم سري من أربع خانات")} onChangeText={value=>setPin(normalizeRoomPin(value))}/>
              <RoomOption title={appText("حفظ رمز الغرفة")} disabled={roomActionPending} onPress={()=>{
                if(!/^[0-9]{4}$/.test(pin))return Alert.alert(appText('أدخل أربعة أرقام'));
                void updateRoomSettings({pin},true)
              }}/>
              {membership.state?.protected&&<RoomOption title={appText("إلغاء قفل الغرفة")} disabled={roomActionPending} onPress={()=>updateRoomSettings({pin:''},true)}/>}</>}
              {isHost&&<RoomOption title={appText("إغلاق الغرفة للجميع")} onPress={()=>{closeRoomMenu();confirmCloseHostedRoom()}}/>}
            </>}
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>}
  </Modal>;
  const selectedTheme=membership.state?.theme;
  const roomTheme=selectedTheme&&selectedTheme!=='default'?selectedTheme:null;
  const closeRoomButton=<TouchableOpacity accessibilityRole="button"
    accessibilityLabel={isHost?appText('إغلاق البث'):appText('مغادرة الغرفة')}
    style={S.royalClose} testID="royal-room-close" onPress={isHost?closeHostedRoom:exitRoomOnce}>
    <Text style={S.royalCloseGlyph}>✕</Text>
  </TouchableOpacity>;
  if(!membership.state&&!membership.error&&!membership.pinRequired)
    return <OpeningRoomStage room={room} onBack={isHost?closeHostedRoom:exitRoomOnce}/>;
  if(!membership.state){
    const validPin=/^[0-9]{4}$/.test(pin);
    const submitPin=()=>{if(validPin&&!membership.joining)void membership.join(pin)};
    return <View style={[S.page,{justifyContent:'center',padding:24}]}>
      <Text style={S.title}>{room.name}</Text>
      {membership.pinRequired&&<>
        <Text style={S.gold}>🔒 {appText("أدخل رمز الغرفة")}</Text>
        <SecretInput placeholderTextColor={theme.secondary} autoFocus accessibilityLabel={appText("رمز الغرفة")} style={S.input} value={pin} maxLength={4}
          keyboardType="number-pad" onChangeText={value=>setPin(normalizeRoomPin(value))}
          onSubmitEditing={submitPin} placeholder={appText("رمز الغرفة")}/>
      </>}
      <Text accessibilityLiveRegion="polite" style={S.white}>{membership.error}</Text>
      {membership.pinRequired?<Btn title={appText("دخول")} disabled={!validPin||membership.joining} onPress={submitPin}/>:
        membership.error&&<Btn title={appText("دخول")} disabled={membership.joining} onPress={()=>membership.join()}/>}
      <Small title={appText("رجوع")} onPress={isHost?closeHostedRoom:exitRoomOnce}/>
    </View>;
  }
  const roomMessages=roomChatRows(audio?legacyChat:[],membership.state.chat,giftComments,blocked);
  const roomContent=<KeyboardAvoidingView onLayout={e=>setRoomHeight(e.nativeEvent.layout.height)} style={[S.room,{backgroundColor:royal.canvas}]} behavior={Platform.OS==='ios'?'padding':undefined}
    pointerEvents={giftsVisible?'none':'auto'} importantForAccessibility={giftsVisible?'no-hide-descendants':'auto'} accessibilityElementsHidden={giftsVisible}>
    <StatusBar barStyle="light-content" translucent={Platform.OS==='android'} backgroundColor="transparent"/>
    {audio&&(!roomTheme||officialHelp)&&<RoyalVoiceBackdrop/>}
    {officialHelp&&<Image accessible={false} pointerEvents="none" source={helpCoverImage} resizeMode="contain" style={{position:'absolute',width:'72%',height:'45%',left:'14%',top:'33%'}}/>}
    {roomTheme&&!officialHelp&&<Image pointerEvents="none" resizeMode="cover" style={[StyleSheet.absoluteFillObject,{width:'100%',height:'100%'}]} source={{uri:MEDIA_ENDPOINT+'/themes/'+(['palace','aurora','dunes'].includes(roomTheme)?roomTheme+'.jpg':encodeURIComponent(room.id)+'/'+roomTheme)}}/>}
    {!audio&&<PkVideoStage split={pkSplit} height={pkVideoHeight}
      primary={<RoomMedia onGiftPacket={onGiftPacket} onMediaControls={setMediaControls} room={room} userId={userId} canPublish={videoCanPublish} guestMedia={isHost?null:guestMedia??{mic:true,camera:self?.callMode!=='audio'}} audio={audio} blocked={blocked} guests={guests} initialMedia={membership.state.media} mediaRevision={!!self?.muted} session={membership.session} people={people} lockedSlots={membership.state?.lockedSlots||[]} allMicsLocked={membership.state.locked} micFree={micFree} onSeat={onSeat} speakerMuted={speakerMuted}
        pkHost={pkSplit?{name:displayHostName,avatar:hostPhoto}:null}/>}
      opponent={pkSplit?<PkOpponent key={pk.id} runtime={loadRoomMediaRuntime()} pk={pk} request={mediaRequest} roomId={room.id} session={membership.session} blocked={blocked} speakerMuted={speakerMuted} onVisit={onVisitLive}/>:null}/>}
    {!audio&&<RoyalVideoShade split={pkSplit}/>}
    <Modal visible={!!(report||messageMenu)&&!minimized} transparent animationType="fade"
      onRequestClose={()=>{setReport(null);setMessageMenu(null)}}>
      <View style={S.roomMenuOverlay}><View style={S.roomMenuPanel}>
        <Text accessibilityRole="header" style={S.title}>{report?appText(report.kind==='help'?'اترك طلب مساعدة':'سبب البلاغ'):messageMenu?.title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.roomMenuItems}>
          {report?.kind==='help'?<>
            <TextInput placeholderTextColor={theme.secondary} style={S.input} multiline maxLength={400} accessibilityLabel={appText('تفاصيل المشكلة')} placeholder={appText('تفاصيل المشكلة')} value={helpText} onChangeText={setHelpText}/>
            <RoomOption title={appText('إرسال الطلب')} disabled={!helpText.trim()} onPress={()=>helpText.trim()&&sendReport(helpText.trim())}/>
          </>:report?['إساءة أو تهديد','احتيال أو انتحال','انتهاك الخصوصية','سلامة طفل','محتوى غير مناسب'].map(reason=>
            <RoomOption key={reason} title={reason} onPress={()=>sendReport(reason)}/>)
            :messageMenu?.options.map(option=><RoomOption key={option.text} title={option.text} onPress={()=>{setMessageMenu(null);option.onPress()}}/>)}
          <RoomOption title={appText('إلغاء')} onPress={()=>{setReport(null);setMessageMenu(null)}}/>
        </ScrollView>
      </View></View>
    </Modal>
    {roomSettings}
    {roomMusicOpen&&!minimized&&isHost&&<MusicPicker request={mediaRequest} endpoint={MEDIA_ENDPOINT} getToken={()=>auth().currentUser?.getIdToken()}
      selection={membership.state?.music?.id} onSelect={selectRoomMusic} onClose={()=>setRoomMusicOpen(false)}/>}
    <MusicPlayback source={musicSource(MEDIA_ENDPOINT,membership.state?.music?.id)}
      startedAt={membership.state?.music?.started} active={!minimized&&!speakerMuted}/>
    {!!room.entryNotice&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{room.entryNotice}</Text>}
    <View style={tableVisible&&!gameFinished&&{flex:1,minHeight:0}}>
    <View collapsable={false} testID="room-mic-stage" onLayout={rememberMicBottom}>
    <RoomHeader style={S.royalRoomTop} testID="room-header">
      <RoyalHeaderRow audio={audio} closeButton={closeRoomButton}
        count={roomViewerCount(membership.state,room.ownerUid,audio)}
        live={!membership.state.bootstrap} onPeople={()=>setRoomMenu('people')} onMenu={()=>setRoomMenu('settings')}>
        {officialHelp?<View style={S.royalHelpIdentity}>
          <Text selectable style={{...S.royalOpeningTitle,flexShrink:1}} numberOfLines={2}>{appText(helpRoom.name)}</Text>
          {!minimized&&<Image accessible accessibilityLabel={appText(helpRoom.name)} source={helpCoverImage} resizeMode="contain" style={{width:40,height:40,borderRadius:20}}/>}
        </View>:!minimized&&<RoomHostCard hostName={displayHostName} roomName={room.name} roomNumber={publicRoomNumber} audio={audio} portrait={hostPhoto}
          frame={people.find(person=>person.uid===room.ownerUid)?.premiumFrame} total={hostSummary.roomTotal}
          sessionTotal={roomSessionGiftTotal(hostSummary)} locale={locale} act={membership.act} lastGiftId={lastGiftId}
          onProfile={()=>offerProfileVisit({uid:room.ownerUid,name:hostSummary.profileName||room.ownerName||room.host,avatar:hostPhoto})}/>}
      </RoyalHeaderRow>
      {arenaAvailable&&membership.state?.arena&&!minimized&&!arenaOpen&&<Small plain title={'🎮 '+appText('ساحة كليبي')} textColor={royal.gold} onPress={()=>setArenaOpen(true)}/>}
      {officialHelp&&!minimized&&<Small plain title={appText('اترك طلب مساعدة')} textColor={royal.gold} onPress={()=>startReport('help',room.id)}/>}
      {!audio&&!pk&&!minimized&&activeVideoGuest&&!blocked.includes(activeVideoGuest.uid)&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('زيارة الحساب')+' · '+activeVideoGuest.name}
        style={S.royalGuest} onPress={()=>offerProfileVisit(activeVideoGuest)}>
        {activeVideoGuest.avatar?.startsWith('data:image/')?<Image source={{uri:activeVideoGuest.avatar}} style={{width:25,height:25,borderRadius:13}}/>:<Text style={S.royalText}>{activeVideoGuest.avatar||'👤'}</Text>}
        <Text numberOfLines={1} style={[S.royalText,{maxWidth:100}]}>{activeVideoGuest.name}</Text>
      </TouchableOpacity>}
    {chatVisible&&membership.state.pinned&&!blocked.includes(membership.state.pinned.userUid)&&
      <TouchableOpacity accessibilityRole="button" onPress={()=>moderateMessage(membership.state.pinned)} style={S.royalPinned}>
        <Text style={S.roomChatAuthor} numberOfLines={2}>⌖ {appText('رسالة مثبّتة')} · {membership.state.pinned.text||(membership.state.pinned.photoId?appText('صورة مرفقة'):'')}</Text>
        {validSticker(membership.state.pinned.stickerId)&&<StickerImage id={membership.state.pinned.stickerId} size={48}/>}
        {isChatPhotoId(membership.state.pinned.photoId)&&<ProtectedChatPhoto compact photoId={membership.state.pinned.photoId} scopeKey={room.id+'|'+membership.session} requestPhoto={(photoId,signal)=>membership.act('roomPhoto',{photoId},signal)} onLongPress={()=>moderateMessage(membership.state.pinned)}/>}
      </TouchableOpacity>}
    </RoomHeader>
    {audio&&<RoomMedia onGiftPacket={onGiftPacket} gameSeats={roomGame&&!gameFinished?{players:audioTable.players,show:showGameMics,toggle:()=>setShowGameMics(value=>!value)}:null} onMediaControls={setMediaControls} room={room} userId={userId} canPublish={audioCanPublish} audio={audio} blocked={blocked} guests={guests} initialMedia={membership.state.media} session={membership.session} people={people} lockedSlots={membership.state?.lockedSlots||[]} allMicsLocked={membership.state.locked} micFree={micFree} onSeat={onSeat} speakerMuted={speakerMuted}/>}
    </View>
    {tableVisible&&<View style={{flex:gameFinished?0:1,minHeight:0,backgroundColor:'#142747'}}><AudioRoomGame key={roomGame} table={audioTable} uid={userId} owner={room.ownerUid} people={people} act={membership.act} requestMic={requestGameMic} waiting={self?.waiting} renderSeat={gameMic}/></View>}
    {pkSplit&&!keyboardOn&&<>
      <View pointerEvents="none" style={{height:Math.max(0,pkVideoHeight-micBottom)}}/>
      <PkScore pk={pk} roomId={room.id}/>
    </>}

    </View>
    {(!tableVisible||gameFinished)&&<View pointerEvents="none" style={{flex:1}}/>}

    {showStageRequests&&<ScrollView style={mediaStyles.requests}>
      {audio&&!requests.length&&<Text style={S.white}>{appText('لا توجد طلبات مايك')}</Text>}
      {requests.map(item=><View key={item.uid} style={S.seatRequest}>
        <Text numberOfLines={1} style={S.white}>{item.name}{item.callMode?' · '+appText(item.callMode==='video'?'صوت وكاميرا':'صوت فقط'):''}</Text>
        <Small title={appText("قبول")} onPress={()=>act('approve',{uid:item.uid})}/>
        <Small title={appText("رفض")} onPress={()=>act('reject',{uid:item.uid})}/>
      </View>)}
    </ScrollView>}
    {audio&&!keyboardOn&&!isHost&&<Text style={[S.tiny,S.royalText]}>{appText('👤 أنت مشاهد')}</Text>}
    <View collapsable={false} pointerEvents="none" onLayout={e=>setChatBottom(e.nativeEvent.layout.y)}/>
    {chatVisible&&membership.state.slow>0&&<Text style={[S.tiny,S.royalText]}>{appText('مهلة الدردشة')} · {membership.state.slow} {appText('ثانية')}</Text>}
    <RoomLiveChat messages={roomMessages} roomHeight={roomHeight} bottom={chatBottom} visible={chatVisible}
      obscured={keyboardOn||minimized} compact={tableVisible&&!gameFinished} audio={audio} stageBottom={micBottom} people={people}
      narrow={!audio&&Object.keys(guests).length>0} onModerate={moderateMessage}
      requestPhoto={(photoId,signal)=>membership.act('roomPhoto',{photoId},signal)} photoScope={room.id+'|'+membership.session}/>
    <View style={S.royalRoomBottom}>
      {!keyboardOn&&!minimized&&<View style={S.roomQuickLinks}>
        {!audio&&!pk&&canApprove&&requests.length>0&&<Small title={appText('طلبات الاتصال')+' · '+requests.length} onPress={()=>setRoomMenu('callRequests')}/>}
        <Small plain textColor={royal.muted} title={appText('شروط الخدمة')} onPress={()=>setRoomMenu('terms')}/>
        <Small plain textColor={royal.muted} title={appText('سياسة الخصوصية')} onPress={()=>setRoomMenu('privacy')}/>
      </View>}
      {!audio&&!pk&&!keyboardOn&&!minimized&&<View style={S.roomSeatAction}>
        {isHost&&activeVideoGuest?<Small title={appText('إدارة الضيف')} onPress={()=>openGuestControls(activeVideoGuest)}/>:stagePanel()}
      </View>}
      {!minimized&&!commentsLocked&&<StickerDraft id={messageSticker} disabled={sending||choosingChatPhoto} onRemove={()=>setMessageSticker(null)}/>}
      {!minimized&&!commentsLocked&&<ChatPhotoDraft photo={chatPhoto} disabled={sending||choosingChatPhoto} onRemove={()=>setChatPhoto(null)}/>}
      <View style={S.royalComposer}>
          <ChatStickerPicker disabled={commentsLocked||sending||choosingChatPhoto} onEmoji={emoji=>{const quick=quickChatPayload('emoji',emoji);if(quick)void sendMessage(quick)}} onSticker={id=>{const quick=quickChatPayload('sticker',id);if(quick)void sendMessage(quick)}}/>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('إرفاق صورة')} testID="room-chat-photo"
            style={[S.royalComposeAction,(commentsLocked||sending||choosingChatPhoto)&&{opacity:.5}]} disabled={commentsLocked||sending||choosingChatPhoto}
            onPress={pickRoomChatPhoto}><Text selectable={false} style={S.royalComposeGlyph}>{choosingChatPhoto?'…':'▧'}</Text></TouchableOpacity>
          <TextInput style={S.royalMessageInput} value={message} maxLength={500} onChangeText={setMessage} editable={!commentsLocked}
            accessibilityLabel={appText("تعليق الغرفة")} placeholder={appText(commentsLocked?"المضيف أوقف تعليقاتك في هذا البث":"اكتب تعليقًا...")} placeholderTextColor={royal.muted}
            onFocus={()=>{setGiftOpen(false);closePkPanel()}} returnKeyType="send" onSubmitEditing={sendMessage}/>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText("إرسال التعليق")}
            style={[S.royalComposeAction,(commentsLocked||sending||choosingChatPhoto||!chatDraftValid(message,chatPhoto,500,messageSticker))&&{opacity:.5}]}
            disabled={commentsLocked||sending||choosingChatPhoto||!chatDraftValid(message,chatPhoto,500,messageSticker)} onPress={sendMessage}><Text style={S.royalComposeGlyph}>➤</Text></TouchableOpacity>
          {audio&&!isHost&&!onStage&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={requested?appText('إلغاء طلب المايك'):appText('طلب مايك')} accessibilityState={{selected:!!requested}} style={S.royalJoinButton} onPress={()=>act(requested?'cancel':'request')}><Text style={[S.royalText,requested&&{color:royal.gold}]}>{requested?appText('إلغاء الطلب'):appText('طلب مايك')}</Text></TouchableOpacity>}

      </View>
      <View style={S.royalToolbar}>
        {!keyboardOn&&<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1,minWidth:0}} contentContainerStyle={S.royalToolbarScroll}>
          {mediaControls&&<RoomAction royal icon={mediaControls.micOn?'🎙':'🔇'} caption={appText('المايك')}
            label={appText(micLocked?'المضيف كتم الميكروفون':mediaControls.micOn?'كتم الميكروفون':'تشغيل الميكروفون')}
            disabled={mediaControls.busy||!!self?.muted||micLocked} active={mediaControls.micOn} onPress={mediaControls.mic}/>}
          {!audio&&mediaControls&&<RoomAction royal icon={mediaControls.cameraOn?'▣':'⊘'} caption={appText('الكاميرا')}
            label={appText(cameraLocked?'المضيف أوقف الكاميرا':mediaControls.cameraOn?'إغلاق الكاميرا':'تشغيل الكاميرا')}
            disabled={mediaControls.busy||mediaControls.cameraBusy||cameraLocked} active={mediaControls.cameraOn} onPress={mediaControls.camera}/>}
          <RoomAction royal icon="♟" caption={appText('المشاركون')} label={appText('المشاركون')} onPress={()=>setRoomMenu('people')}/>
          <RoomAction royal icon={speakerMuted?'🔇':'🔊'} caption={appText('الصوت')} label={speakerMuted?appText("تشغيل سماعة الغرفة"):appText("كتم سماعة الغرفة")}
            active={!speakerMuted} onPress={()=>setSpeakerMuted(value=>!value)}/>
          <RoomAction royal icon="▤" caption={appText('الدردشة')} label={chatVisible?appText("إخفاء الدردشة"):appText("إظهار الدردشة")} active={chatVisible}
            onPress={()=>setChatVisible(value=>!value)}/>
          <RoomAction royal icon="↗" caption={appText('مشاركة')} label={appText('مشاركة الغرفة')} onPress={()=>Share.share({message:room.name+'\n'+MEDIA_ENDPOINT+'/room?room='+encodeURIComponent(room.id)}).catch(()=>Alert.alert(appText('تعذرت مشاركة الغرفة')))}/>
          {audio&&isHost&&<RoomAction royal icon="♫" caption={appText('موسيقى')} testID="room-music-library" label={appText('مكتبة الأغاني')} expanded={roomMusicOpen} onPress={openRoomMusic}/>}
          {SHOW_GREEDY_STAR&&!gameVisible&&!pickerVisible&&<RoomAction royal label={(accountLabels[locale]||accountLabels.en).games}
            onPress={()=>{Keyboard.dismiss();setGiftOpen(false);setGamePanel('picker')}}>
            <Image accessible={false} source={greedyStarCover} resizeMode="cover" style={{width:32,height:32,borderRadius:16}}/>
          </RoomAction>}
        </ScrollView>}
        {!audio&&isHost&&(!keyboardOn||pkOpen)&&<View ref={pkAnchor} collapsable={false}><RoomAction royal testID="pk-dock-button" caption="PK" label={pkRequests?appText('طلبات تحدي PK')+' · '+pkRequests:'PK'}
          active={pkOpen||!!pk} expanded={pkOpen} onPress={()=>pkOpen?closePkPanel():setPkOpen(true)}>
          <Text style={[S.pkDockGlyph,(pkOpen||pk)&&S.pkDockGlyphActive,{backgroundColor:'transparent',color:royal.gold}]}>PK</Text>
          {pkRequests>0&&<View style={S.pkDockBadge}><Text style={S.pkDockCount}>{pkRequests}</Text></View>}
        </RoomAction></View>}
        <RoomAction royal gold testID="room-gift-open" icon="🎁" caption={appText('هدايا')} label={appText("صندوق الهدايا")} active={giftOpen} onPress={()=>openGifts(null)}/>
      </View>
    </View>
    {fx?.gift[7]&&!minimized?<CustomGiftEffect key={fx.key} gift={fx.gift}
      endpoint={MEDIA_ENDPOINT} muted={speakerMuted} onDone={finishGift}/>:videoGiftRide&&!minimized?<RoomEntrance inRoom gift key={'gift:'+fx.key} person={{ride:videoGiftRide}}
      muted={speakerMuted} onDone={finishGift}/>:fx&&<GiftFX key={fx.key} gift={fx.gift} fullScreen muted={speakerMuted||minimized} onDone={finishGift}/>}
    {entrance.current&&!minimized&&!videoGiftRide&&!fx?.gift[7]&&<RoomEntrance inRoom key={entrance.current.uid+'/'+(entrance.current.entranceId||entrance.current.joined)}
      person={entrance.current} host={entrance.current.uid===room.ownerUid} muted={speakerMuted}
      onDone={entrance.finish}/>}
    <View ref={roomSurface} collapsable={false} pointerEvents={seatMenu||pkOpen?'auto':'none'}
      style={[StyleSheet.absoluteFillObject,{direction:'ltr',zIndex:100,elevation:16}]}
      onLayout={()=>{menuRequest.current++;setSeatMenu(null);if(pkOpen)placePkPanel();}}>
      {pkOpen&&!minimized&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('إغلاق')}
        style={StyleSheet.absoluteFillObject} onPress={()=>{Keyboard.dismiss();closePkPanel();}}/>}
      {!audio&&isHost&&!officialHelp&&<PkChallenges activePk={pk} uid={userId} invitationCount={pkRequests}
        act={membership.act} open={pkOpen&&!minimized} position={pkPosition} onClose={closePkPanel}/>}
      {seatMenu&&menuPerson?.uid===seatMenu.uid&&<>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('إغلاق قائمة المايك')}
          style={StyleSheet.absoluteFillObject} onPress={()=>setSeatMenu(null)}/>
        <View accessibilityViewIsModal testID="room-mic-menu" style={[S.micPopover,
          {start:seatMenu.left,top:seatMenu.top,width:seatMenu.width,maxHeight:seatMenu.maxHeight}]}>
          <View pointerEvents="none" style={{position:'absolute',top:-3,start:seatMenu.tip-3,width:6,height:6,
            backgroundColor:GOLD,transform:[{rotate:'45deg'}]}}/>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <Text numberOfLines={1} style={S.micPopoverTitle}>{seatMenu.micName}{menuPerson?' · '+menuPerson.name:''}</Text>
            {micOptions().map(option=><TouchableOpacity key={option.key||option.text} accessibilityRole="button"
              disabled={option.disabled} style={[S.micPopoverAction,option.disabled&&{opacity:.45}]}
              onPress={()=>{setSeatMenu(null);option.onPress()}}><Text style={S.white}>{option.text}</Text></TouchableOpacity>)}
          </ScrollView>
        </View>
      </>}
    </View>
    {pickerVisible&&<View style={[S.gameSheet,S.roomGamesPicker]}>
      <View style={S.gameBar}><WindowControl icon="×" label={appText("إغلاق")} onPress={()=>setGamePanel('closed')}/>
        <Text accessibilityRole="header" style={S.gameTitle}>{appText("ألعاب")}</Text></View>
      <View style={S.gameModes}>
        <TouchableOpacity accessibilityRole="button" style={S.gameChoice} onPress={()=>setGamePanel('training')}>
          <Text style={S.gameModeIcon} accessibilityElementsHidden>🍎</Text>
          <Text style={S.gameCaption}>{locale==='ar'?'تدريب':'Practice'}</Text>
          <Text style={S.gameCaption}>{locale==='ar'?'عجلة الفواكه · ماس التدريب':'Fruit Wheel · practice diamonds'}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={S.gameChoice} onPress={()=>setGamePanel('playing')}>
          <Image accessible={false} source={greedyStarCover} resizeMode="cover" style={S.gameCover}/>
          <Text style={S.gameCaption}>{locale==='ar'?'لعب فعلي':'Live Game'}</Text>
          <Text style={S.gameCaption}>{locale==='ar'?'عجلة الخضار · ألماس تجريبي':'Vegetable Wheel · trial diamonds'}</Text>
        </TouchableOpacity>
        {allowTrialDice&&<TouchableOpacity accessibilityRole="button" style={S.gameChoice} onPress={()=>setGamePanel('trialDice')}>
          <Image accessible={false} source={trialDiceCover} resizeMode="contain" style={S.gameCover}/>
          <Text style={S.gameCaption}>{locale==='ar'?'النرد':'Dice'}</Text>
          <Text style={S.gameCaption}>{locale==='ar'?'ألماس تجريبي':'Trial diamonds'}</Text>
        </TouchableOpacity>}
      </View>
      {audio&&isHost&&!officialHelp&&<RoomOption title={appText('نوع الغرفة')} onPress={()=>{setGamePanel('closed');setRoomMenu('roomGames')}}/>}
    </View>}
    {allowTrialDice&&gamePanel==='trialDice'&&!minimized&&<View style={[S.gameSheet,S.roomWheelPanel,S.roomGameLayer,
      {top:(audio?micBottom:Math.max(micBottom,Math.round(roomHeight*.42)))+8}]}>
      <View style={S.gameBar}>
        <WindowControl icon="×" label={appText('إغلاق اللعبة')} onPress={()=>setGamePanel('picker')}/>
        <Text accessibilityRole="header" style={S.gameTitle}>{locale==='ar'?'النرد':'Dice'}</Text>
      </View>
      <TrialDice locale={locale} request={supportRequest}/>
    </View>}
    {gameVisible&&<GlobalGreedyPreview key={gamePanel} visible inRoom practice={trainingGame}
      topEdge={(audio?micBottom:Math.max(micBottom,Math.round(roomHeight*.42)))+8}
      roomName={room.name} walletWheel={!trainingGame&&ANDROID_TRIAL_DIAMONDS}
      diamonds={ANDROID_TRIAL_DIAMONDS?undefined:diamonds}
      onBet={ANDROID_TRIAL_DIAMONDS?undefined:onBet}
      onCredit={ANDROID_TRIAL_DIAMONDS?undefined:onCredit} onClose={()=>setGamePanel('picker')}/>}
  </KeyboardAvoidingView>;
  return <View style={S.room}>
    {roomContent}
    {repeatGift&&!repeatGift.pending&&repeatCountdown>0&&!activeRepeatOverlap&&!repeatBlocked&&!giftOpen&&<RepeatRoomGift record={repeatGift} seconds={repeatCountdown} busy={repeatPending} translate={appText} onRepeat={repeatLastGift} onDismiss={dismissRepeat} onReopen={()=>openGifts(repeatGift.recipientUid)}/>}
    {arenaWinner&&!minimized&&!arenaOpen&&<View pointerEvents="none" accessibilityLiveRegion="polite" style={{position:'absolute',top:'34%',left:'12%',right:'12%',zIndex:90,backgroundColor:'#142923ed',borderWidth:2,borderColor:'#ffdb86',borderRadius:22,padding:24,alignItems:'center'}}><Text style={{fontSize:48,color:'#ffdb86'}}>♛</Text><Text style={{fontSize:20,fontWeight:'800',color:'#fff3cb'}}>{arenaWinner}</Text><Text style={{color:'#ffdb86',fontWeight:'700'}}>{appText('ملك الساحة')} · {appText('لقب لمدة 24 ساعة')}</Text></View>}
    {arenaAvailable&&arenaOpen&&!minimized&&<AndroidArcade key={room.id+'|'+userId} game="arena" uid={userId} name={username} request={mediaRequest} roomId={room.id} roomSession={membership.session} isHost={isHost} roomState={membership.state} voiceControl={mediaControls&&{on:mediaControls.micOn,disabled:mediaControls.busy||!!self?.muted||micLocked,toggle:mediaControls.mic}} onClose={()=>setArenaOpen(false)}/>}
    {trialGiftOutcome&&trialGiftOutcome.userId===userId&&trialGiftOutcome.roomId===room.id&&membership.state?.luckTest&&!minimized&&!giftOpen&&
      <OwnerTrialGiftResult key={trialGiftOutcome.nonce} outcome={trialGiftOutcome} translate={appText} onDismiss={()=>setTrialGiftOutcome(null)}/>}
    <RoomGiftSheet inRoom funding={ANDROID_TRIAL_DIAMONDS?{value:giftSource,onChange:value=>{
        if(giftSending.current)return;
        setGiftSource(value);setGiftIssue('');setGiftTarget(null);
      }}:null} recipientPicker={<GiftRecipients people={giftPeople} target={recipientUid} userId={userId} allowSelf={allowSelfGift}
        act={membership.act} onSelect={selectGiftRecipient} notice={mixedGiftRoom?appText(phoneOnlyGiftNotice):null}/>} visible={giftsVisible} recipientReady={recipientReady}
      gifts={membership.state?.luckTest?roomGiftsWithLuckPreview:roomVideoGifts} luckTest={membership.state?.luckTest} allLabel="الكل" translate={appText}
      copy={{title:appText("صندوق الهدايا"),close:"إغلاق",balance:trialGift?'ألماس تجريبي':'ألماس حقيقي للدعم',insufficient:trialGift?'رصيد الألماس التجريبي غير كافٍ':null,wallet:"المحفظة",shop:"شراء الماس",send:"إرسال"}}
      recipient={recipientUid===userId?appText("نفسي"):selectedPerson?.name||appText("اختر مستلمًا للهدية")}
      feedback={giftIssue||(giftTarget&&!selectedPerson?appText(oppositeEditionGift(Platform.OS,userId,giftTarget)?phoneOnlyGiftMessage:"المستلم غير متاح"):'')}
      balance={giftBalance}
      onWallet={()=>{setGiftOpen(false);onWallet()}}
      onShop={ANDROID_TRIAL_DIAMONDS?undefined:()=>{setGiftOpen(false);onShop()}}
      onClose={()=>setGiftOpen(false)} onSend={sendRoomGift}/>
  </View>;
}

const accountLanguageFile = FileSystem.documentDirectory + 'clipi-language.txt';
const playAdmissionFile = FileSystem.documentDirectory + 'clipi-play-admission.json';

function readPlayAdmission(){
  return FileSystem.readAsStringAsync(playAdmissionFile).then(JSON.parse).catch(()=>null);
}

function clearPlayAdmission(){
  return FileSystem.deleteAsync(playAdmissionFile,{idempotent:true}).catch(error=>console.warn('Could not clear Play admission',error.code));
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
    {open&&<View style={{gap:6}}><TextInput placeholderTextColor={theme.secondary} accessibilityLabel={appText('اسم الغرفة')} placeholder={appText('اسم الغرفة')} style={input} value={name} maxLength={55} onChangeText={setName}/>
      <Text>{appText('التاريخ والوقت المحلي')}</Text>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={appText('التاريخ')} style={input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD"/>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={appText('الوقت')} style={input} value={time} onChangeText={setTime} placeholder="HH:mm"/>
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

function useAndroidScreenAwake(){
  useEffect(()=>{
    if(Platform.OS!=='android')return;
    let subscription,sync;
    const task=InteractionManager.runAfterInteractions(()=>{
      try{
        const {activateKeepAwakeAsync,deactivateKeepAwake}=require('expo-keep-awake');
        const tag='clipi-foreground';
        let queue=Promise.resolve();
        sync=state=>{
          queue=queue.then(()=>state==='active'
            ?activateKeepAwakeAsync(tag)
            :deactivateKeepAwake(tag)).catch(error=>{
              if(state==='active')console.warn('Could not keep the screen awake',error.message);
            });
        };
        subscription=AppState.addEventListener('change',sync);
        sync(AppState.currentState??'active');
      }catch(error){
        console.warn('Screen wake lock unavailable',error.message);
      }
    });
    return ()=>{
      task.cancel();
      subscription?.remove();
      sync?.('background');
    };
  },[]);
}

export default function App(){return <><AppContent/><FounderStepUpModal/></>}
function AppContent(){
  useAndroidScreenAwake();
  const [locale,setLocale] = useState('ar');
  const [uploadOpen,setUploadOpen]=useState(false);
  function closeUpload(){setUploadOpen(false)}
  useSyncExternalStore(subscribeInterface,interfaceRevision,interfaceRevision);
  const hasSelectedLanguage = useRef(false);
  useEffect(() => {
    let active = true;
    FileSystem.readAsStringAsync(accountLanguageFile).then(code => {
      if (active && !hasSelectedLanguage.current && Object.prototype.hasOwnProperty.call(accountLabels, code)) {setInterfaceLanguage(code);setLocale(code);}
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const savingLanguage = useRef(false);
  async function selectLanguage(code) {
    if (savingLanguage.current) return;
    hasSelectedLanguage.current = true;
    savingLanguage.current = true;
    try {
      await FileSystem.writeAsStringAsync(accountLanguageFile, code);
      setInterfaceLanguage(code);setLocale(code);
    } catch {
      Alert.alert(menu.changeLanguage, appText('تعذّر حفظ اللغة / Could not save language'));
    } finally {
      savingLanguage.current = false;
    }
  }
  const menu = accountLabels[locale];
  const previousPage=useRef('home');const [mini,setMini]=useState(false);
  const [page,setPage]=useState('loading');
  const registrationAge=useRegistrationAge(MEDIA_ENDPOINT);
  const searchMemory=useRef({});

  const [shortAuthor,setShortAuthor]=useState(null);
  const [messagePeer,setMessagePeer]=useState(null);
  const [roomProfileUid,setRoomProfileUid]=useState(null);
  const [inviteAll,setInviteAll]=useState(false),[inviteRoomId,setInviteRoomId]=useState(null);
  const [broadcastName,setBroadcastName]=useState('');
  const [followRevision,setFollowRevision]=useState(0);
  const [reportComment,setReportComment]=useState(null);
  const [initialShort,setInitialShort]=useState(null);
  const returnToAccount=useRef(false),returnToWallet=useRef(false),checkoutOrder=useRef(null);
  useEffect(()=>{
    function onUrl(url){
      if(/^clipi:\/\/account\/?$/i.test(url||'')){
        returnToAccount.current=true;
        returnToWallet.current=false;
        if(admittedUid.current&&auth().currentUser?.uid===admittedUid.current&&!profileSetupRef.current&&pageRef.current!=='loading'){setMini(true);go('profile');returnToAccount.current=false}
        return;
      }
      const match=/^clipi:\/\/wallet\/?(?:\?order=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}))?$/i.exec(url||'');
      if(!match)return;
      checkoutOrder.current=match[1]||null;
      returnToAccount.current=false;
      returnToWallet.current=true;
      if(auth().currentUser){setMini(true);go('wallet');setWalletRequest(v=>v+1)}
    }
    Linking.getInitialURL().then(onUrl).catch(()=>{});
    const sub=Linking.addEventListener('url',e=>onUrl(e.url));
    return ()=>sub.remove();
  },[]);
  const [user,setUser]=useState(null);
  const [notificationDetail,setNotificationDetail]=useState(null);
  const {status:notificationStatus,activate:activateNotifications,unregister:unregisterSocialNotifications,deviceToken:notificationDeviceToken}=useSocialNotifications({
    uid:user?.uid,locale,request:mediaRequest,onOpen:data=>{
      if(data?.kind==='piRelay'){openNotification(data);return;}
      if(data?.id!=null)void notificationInbox.markRead(data.id);
      openNotification(data);void notificationInbox.refresh();
    },onReceive:()=>void notificationInbox.refresh(),
  });
  const [homeReadyUid,setHomeReadyUid]=useState(null);
  const homePending=Platform.OS==='android'&&page==='home'&&!!user?.uid&&homeReadyUid!==user.uid;
  const notificationInbox=useNotificationInbox({uid:user?.uid,enabled:!homePending,request:mediaRequest});
  useEffect(()=>{setNotificationDetail(null)},[user?.uid]);
  const settleHome=useCallback(()=>{
    const uid=user?.uid;
    if(uid&&auth().currentUser?.uid===uid)setHomeReadyUid(uid);
  },[user?.uid]);
  const {access:supervision,retry:retryAccess}=useSupervisorAccess(user?.uid,page,supportRequest,!homePending);
  const [verifiedAgencyOwner,setVerifiedAgencyOwner]=useState(null);
  const canOpenOwnerAgencies=Boolean(user?.uid&&(supervision?.manage||verifiedAgencyOwner===user.uid));

  const [giftWallet,setGiftWallet]=useState(null),[giftWalletError,setGiftWalletError]=useState('');
  const [walletRequest,setWalletRequest]=useState(0);
  const funded=giftWallet?.uid===user?.uid?giftWallet?.data:null;
  useEffect(()=>{
    if(!user?.uid||!['wallet','profile'].includes(page))return;
    let active=true,timer;
    let readVersion=0;
    async function refresh(){
      const version=++readVersion;
      clearTimeout(timer);
      try{
        const data=await mediaRequest('/account-number',{op:Platform.OS==='android'?'walletPocket':'wallet',trialDiamonds:ANDROID_TRIAL_DIAMONDS});
        if(active&&version===readVersion&&auth().currentUser?.uid===user.uid){
          setGiftWallet({uid:user.uid,data});setGiftWalletError('');
        }
      }catch(error){if(active&&version===readVersion)setGiftWalletError(error.message)}
      if(active&&version===readVersion&&page==='wallet')timer=setTimeout(refresh,15000);
    }
    setGiftWalletError('');
    void refresh();
    if(page==='wallet'&&Platform.OS!=='android')void mediaRequest('/account-number',{op:'externalOrders',order:checkoutOrder.current}).catch(()=>{}).then(()=>{if(active)void refresh()});
    return ()=>{active=false;clearTimeout(timer)};
  },[user?.uid,page,walletRequest]);
  const [identity,setIdentity]=useState(null),[numberError,setNumberError]=useState('');
  const ownerNumberRevision=useRef(0);
  async function numbers(op='read',number,days,cost,expectedUid){
    const revision=ownerNumberRevision.current;
    const who=auth().currentUser;
    if(!who||expectedUid&&who.uid!==expectedUid){
      if(expectedUid)throw Error(appText('تغيّر الحساب. حاول مرة أخرى.'));
      return;
    }
    const assertCurrent=()=>{if(auth().currentUser?.uid!==who.uid)throw Error(appText('تغيّر الحساب. حاول مرة أخرى.'))};
    const payload={op,number,days,...(cost===undefined?{}:{custom:true,cost})};
    const send=async body=>{
      const token=await who.getIdToken();assertCurrent();
      return fetch(MEDIA_ENDPOINT+'/account-number',{method:'POST',
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    };
    const res=await withFounderStepUp(send,payload,assertCurrent);
    const data=await res.json().catch(()=>null);
    if(auth().currentUser?.uid!==who.uid)throw Error(appText('تغيّر الحساب. حاول مرة أخرى.'));
    if(!res.ok||!data)throw Error(appText(data?.error||'تعذر فتح متجر الأرقام'));
    if(op==='customNumberQuote'){
      const quote=data.quote;
      if(quote?.number!==number||!Number.isSafeInteger(quote.cost)||quote.cost<=0||![7,14].includes(quote.days))
        throw Error(appText('تعذر فتح متجر الأرقام'));
      return quote;
    }
    if(op==='ownerChangePublicNumber'){
      if(data.number!==number)throw Error(appText('تعذّر تغيير المعرّف.'));
      ownerNumberRevision.current++;
    }
    if(op==='ownerChangePublicNumber'||revision===ownerNumberRevision.current){
      setIdentity({...data,uid:who.uid});setNumberError('');
    }
  }
  useEffect(()=>{
    if(!user?.uid)setIdentity(null);
    else if(!homePending)numbers().catch(e=>setNumberError(uiError(e)));
  },[user?.uid,page,homePending]);
  const numberAction=(op,n,days)=>numbers(op,n,days).catch(e=>{
    if(op==='read')setNumberError(uiError(e));
    else Alert.alert(appText('أرقام كليبي'),uiError(e));
  });

  const [nameStyle,setNameStyle]=useState(defaultNameStyle);
  const [savingProfileEdit,setSavingProfileEdit]=useState(false);
  const profileEditLock=useRef(false),nameStyleChanged=useRef(false);
  const [name,setName]=useState(''),[phone,setPhone]=useState(''),[country,setCountry]=useState(0),[countriesOpen,setCountriesOpen]=useState(false),[accepted,setAccepted]=useState(false);
  const [loginMethod,setLoginMethod]=useState('email');
  const [emailMode,setEmailMode]=useState('login');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState(null),[smsCode,setSmsCode]=useState(''),[busy,setBusy]=useState(false),[authError,setAuthError]=useState('');
  const [avatar,setAvatar]=useState('👤');
  const [policy,setPolicy]=useState(null);
  const pickingPhoto=useRef(false);
  const selectedEmoji=useRef(null);
  useEffect(()=>{
    const uid=user?.uid;
    if(!uid)return;
    return firestore().collection('users').doc(uid).onSnapshot(snapshot=>{
      if(!selectedEmoji.current&&auth().currentUser?.uid===uid&&snapshot.exists&&!snapshot.metadata.fromCache)
        setAvatar(snapshot.data()?.avatar||'👤');
    },()=>{});
  },[user?.uid]);
  async function publishAccountAvatar(uid,displayName,nextAvatar,thumbnail=nextAvatar){
    if(auth().currentUser?.uid!==uid)return;
    await mediaRequest('/account-number',{op:'phoneProfilePhotoSave',name:displayName,avatar:nextAvatar,thumbnail});
    if(auth().currentUser?.uid===uid)setFollowRevision(revision=>revision+1);
  }
  async function pickAccountPhoto(){
    const account=auth().currentUser;
    if(!account||pickingPhoto.current)return;
    pickingPhoto.current=true;
    try{
      const image=await choosePhoto(420,{withThumbnail:true});
      if(!image||auth().currentUser?.uid!==account.uid)return;
      const {avatar:photo,thumbnail}=image;
      const db=firestore();
      const profile=db.collection('users').doc(account.uid);
      await db.runTransaction(async transaction=>{
        const current=await transaction.get(profile);
        const update={avatar:photo,updatedAt:firestore.FieldValue.serverTimestamp()};
        if(!current.exists)update.displayName=(account.displayName||name||"مستخدم").trim().slice(0,35)||"مستخدم";
        transaction.set(profile,update,{merge:true});
      });
      if(auth().currentUser?.uid===account.uid){
        selectedEmoji.current=null;setAvatar(photo);
        await publishAccountAvatar(account.uid,(name||account.displayName||'مستخدم').trim()||'مستخدم',photo,thumbnail);
      }
    }catch(error){
      if(auth().currentUser?.uid===account.uid)Alert.alert(appText("الصورة"),uiError(error));
    }finally{pickingPhoto.current=false}
  }
  const profileSetupRef=useRef(false);
  const socialLoginPending=useRef(false);
  const currentSessionUidRef=useRef(undefined);
  const smsBirthDate=useRef(null);
  const pendingProfileSetup=useRef(null);
  const admittedUid=useRef(null);
  const [admissionRecovery,setAdmissionRecovery]=useState(null);
  const admissionRetryBusy=useRef(false);
  const provisionalAdmission=useRef(null);
  async function admitMobile(account,birthDate){
    const request=new AbortController();
    let timer;
    try{
      await Promise.race([
        (async()=>{
          async function verify(refresh=false){
            const token=await account.getIdToken(refresh);
            if(request.signal.aborted||auth().currentUser?.uid!==account.uid)throw Error('انتهت جلسة الدخول');
            return fetch(MEDIA_ENDPOINT+'/registration/admit',{
              method:'POST',signal:request.signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
              body:JSON.stringify(birthDate?{birthDate}:{})
            });
          }
          let result=await verify();
          if(result.status===401)result=await verify(true);
          const data=await result.json().catch(()=>({}));
          if(!result.ok||data.eligible!==true)throw Object.assign(
            Error(data.error||'تعذّر التحقق من الحساب. حاول مجددًا.'),{code:data.code,status:result.status});
          if(auth().currentUser?.uid!==account.uid)throw Error('انتهت جلسة الدخول');
        })(),
        new Promise((_,reject)=>{
          timer=setTimeout(()=>{
            reject(Object.assign(Error('استغرق التحقق من الحساب وقتًا طويلًا. حاول مجددًا.'),{code:'ADMISSION_TIMEOUT'}));
            request.abort();
          },12_000);
        }),
      ]);
    }finally{clearTimeout(timer);}
  }
  async function admitWithAgePrompt(account,isActive=()=>true,options){
    const isCurrent=()=>isActive()&&auth().currentUser?.uid===account.uid;
    try{return await verifyWithRecovery(()=>admitMobile(account),isCurrent,options);}
    catch(error){
      if(error.code!=='AGE_REQUIRED'||!isCurrent())throw error;
      closeProvisionalAccount(account.uid);
      const birthDate=await registrationAge.ask();
      if(!isCurrent()||!birthDate)return false;
      return verifyWithRecovery(()=>admitMobile(account,birthDate),isCurrent);
    }
  }
  async function confirmAccountAdmission(account,birthDate,isActive=()=>true,restore=false){
    const isCurrent=()=>isActive()&&auth().currentUser?.uid===account.uid;
    try{
      const confirmed=birthDate
        ?await verifyWithRecovery(()=>admitMobile(account,birthDate),isCurrent)
        :await admitWithAgePrompt(account,isActive,restore&&PLAY_STORE_TEST?{delays:[0]}:undefined);
      if(!isCurrent())return false;
      if(confirmed){
        provisionalAdmission.current=null;
        if(PLAY_STORE_TEST)await FileSystem.writeAsStringAsync(playAdmissionFile,
          JSON.stringify({uid:account.uid,verifiedAt:Date.now()})).catch(error=>console.warn('Could not save Play admission',error.code));
        return isCurrent();
      }
      closeProvisionalAccount(account.uid);
      setAdmissionRecovery({uid:account.uid,automatic:false});
      setAuthError(appText('أكمل التحقق من الحساب للمتابعة.'));
      return false;
    }catch(error){
      if(isCurrent()){
        if(definitivelyInvalidAccount(error)){
          closeProvisionalAccount(account.uid);
          pendingProfileSetup.current=null;
          setAdmissionRecovery(null);
          if(PLAY_STORE_TEST)await clearPlayAdmission();
          if(!isCurrent())return false;
          await auth().signOut().catch(()=>{});
          if(!auth().currentUser)go('login');
        }else{
          if(PLAY_STORE_TEST&&(restore||provisionalAdmission.current===account.uid)){
            const record=await readPlayAdmission();
            if(!isCurrent())return false;
            if(recoverableAdmission(error,record,account.uid)){
              openAdmittedAccount(account);
              provisionalAdmission.current=account.uid;
            }else{
              closeProvisionalAccount(account.uid);
            }
          }
          setAdmissionRecovery({uid:account.uid,automatic:canRetryAdmission(error)});
        }
        setAuthError(uiError(error,'تعذّر الاتصال للتحقق من حسابك. حاول مجددًا.'));
      }
      return false;
    }
  }
  function closeProvisionalAccount(uid){
    if(provisionalAdmission.current!==uid)return;
    provisionalAdmission.current=null;
    admittedUid.current=null;
    setUser(null);
    setActiveRoom(null);
  }
  function openAdmittedAccount(account){
    if(auth().currentUser?.uid!==account.uid)return;
    setAdmissionRecovery(null);
    setAuthError('');
    if(admittedUid.current===account.uid)return;
    admittedUid.current=account.uid;
    setUser(account);
    go(returnToWallet.current?'wallet':(pageRef.current==='profile'?'profile':accountLanding()));
    returnToWallet.current=false;
    const profile=pendingProfileSetup.current;
    if(profile?.uid===account.uid){
      pendingProfileSetup.current=null;
      setName(profile.name);
      void account.updateProfile({displayName:profile.name}).catch(error=>console.warn('Account name sync failed',error.code));
      void saveProfile(account,profile.name).catch(error=>console.warn('Account profile sync failed',error.code));
    }
  }
  async function retryAdmission(){
    const account=auth().currentUser;
    if(admissionRetryBusy.current||busy||!account||account.uid!==admissionRecovery?.uid)return;
    admissionRetryBusy.current=true;
    const showProgress=provisionalAdmission.current!==account.uid;
    if(showProgress)setBusy(true);
    setAuthError('');
    try{
      const profile=pendingProfileSetup.current;
      if(await confirmAccountAdmission(account,profile?.uid===account.uid?profile.birthDate:null))openAdmittedAccount(account);
    }finally{admissionRetryBusy.current=false;if(showProgress)setBusy(false);}
  }
  const onAdmissionResume=useRef(retryAdmission);
  onAdmissionResume.current=retryAdmission;
  useEffect(()=>{
    if(!admissionRecovery?.automatic)return;
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void onAdmissionResume.current();});
    const interval=PLAY_STORE_TEST?setInterval(()=>{
      if(AppState.currentState==='active')void onAdmissionResume.current();
    },20_000):null;
    return ()=>{sub.remove();clearInterval(interval);};
  },[admissionRecovery?.uid,admissionRecovery?.automatic]);
  async function loadAccountProfile(account,isActive=()=>true){
    const doc=await firestore().collection('users').doc(account.uid).get();
    if(!isActive()||auth().currentUser?.uid!==account.uid)return false;
    const profile=doc.data()||{};
    const displayName=profile.displayName||account.displayName;
    if(displayName){setName(displayName);indexPublicName(displayName);}
    if(doc.exists)setAvatar(profile.avatar||'👤');
    return doc.exists;
  }
  // جميع هذه الأرصدة عرض محلي فقط، لا تُمنح فعليًا لكل حساب على Firebase.
  const [wallet,setWallet]=useState({welcome:WELCOME,purchased:0,owner:0});
  const walletRef=useRef({welcome:WELCOME,purchased:0,owner:0});
  const [ownerDemo,setOwnerDemo]=useState(false),[ownerGranted,setOwnerGranted]=useState(false);
  const [inventory,setInventory]=useState(['👑 إطار فاخر','دخول بطائرة']);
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
    if(creatingRoom.current){
      creatingRoom.current.cancelled=true;
      creatingRoom.current.startup?.close();
    }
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
    if(homePending)return;
    let active=true,loading=false;
    async function refresh(){
      if(loading)return;loading=true;
      try{
        const out=await mediaRequest('/account-number',{op:'eventList'});
        if(!active)return;
        setEvents(out.events||[]);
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
  },[user?.uid,eventRevision,homePending]);
  async function changeEvent(op,e,enabled){
    if(eventBusy.current)return;eventBusy.current=true;
    try{await mediaRequest('/account-number',{op,event:e.id,enabled});setEventRevision(v=>v+1)}
    catch(err){Alert.alert(appText('تعذر الاتصال'),uiError(err))}finally{eventBusy.current=false}
  }
  const [helpCover,setHelpCover]=useState(null);
  const helpCoverImage=helpCover?{uri:MEDIA_ENDPOINT+'/room-covers/'+helpRoom.id+'/'+helpCover+'.jpg'}:require('./assets/clipi-icon.png');
  const [welcomeSeen,setWelcomeSeen]=useState(null);
  const [draftGame,setDraftGame]=useState(null);
  const [rooms,setRooms]=useState([]),[roomName,setRoomName]=useState('غرفتي'),[roomType,setRoomType]=useState('video'),[activeRoom,setActiveRoom]=useState(null);
  const activeRoomRef=useRef(null);activeRoomRef.current=activeRoom;
  useAutomaticAndroidUpdates(Boolean(activeRoom));
  const [bets,setBets]=useState({}),[betAmount,setBetAmount]=useState(10),[seconds,setSeconds]=useState(30),[phase,setPhase]=useState('betting'),[lit,setLit]=useState(-1),[gameResult,setGameResult]=useState(null),[history,setHistory]=useState([]);
  const betsRef=useRef({}),phaseRef=useRef('betting'),pageRef=useRef('loading'),timerRef=useRef(null);
  const total=wallet.welcome+wallet.purchased+(ownerDemo?wallet.owner:0);
  const available=wallet.welcome+wallet.purchased+(ownerDemo?wallet.owner:0);
  function accountLanding(){
    const target=returnToAccount.current?'profile':'home';
    returnToAccount.current=false;
    return target;
  }
  const itinerary=useRef({entries:[],index:-1,session:0});
  const backAction=useRef(null);
  const isEntry=p=>['loading','login','verify'].includes(p);
  function snapshot(){
    return {page:pageRef.current,peer:messagePeer,author:shortAuthor,roomUid:roomProfileUid,short:initialShort,room:activeRoom?.id,mini};
  }
  function remember(){
    const trail=itinerary.current;
    if(trail.index>=0)trail.entries[trail.index]=snapshot();
  }
  function showPage(p){
    stopShortPlayback();
    pageRef.current=p;
    setPage(p);
  }
  function restore(index){
    const trail=itinerary.current,entry=trail.entries[index];
    if(!entry)return false;
    remember();
    trail.index=index;
    setMessagePeer(entry.peer??null);setShortAuthor(entry.author);setRoomProfileUid(entry.roomUid);setInitialShort(entry.short);
    if(activeRoomRef.current?.id&&activeRoomRef.current.id===entry.room)setMini(entry.mini);
    showPage(entry.page);
    return true;
  }
  function go(p,newEntry=false){
    if(!SHOW_UNRELEASED_DEMOS&&['earnings','payout','gifts','games','game'].includes(p))return;
    const trail=itinerary.current;
    if(pageRef.current===p&&!newEntry&&trail.index>=0)return;
    remember();
    const reset=isEntry(p)||isEntry(pageRef.current)||trail.index<0;
    if(reset){trail.entries=[];trail.index=-1;trail.session=Date.now()+Math.random();}
    trail.entries.splice(trail.index+1);
    trail.entries.push({...snapshot(),page:p});
    trail.index++;

    showPage(p);
  }
  function back(){
    const trail=itinerary.current;
    if(trail.index>0){restore(trail.index-1);return true;}
    if(!isEntry(pageRef.current)&&pageRef.current!=='home'&&user){go('home');return true;}
    return false;
  }

  backAction.current=()=>{if(openingRoom){leaveOpeningRoom();return true}if(uploadOpen||policy||(activeRoom&&!mini))return false;return back();};
  useEffect(()=>{
    const handler=BackHandler.addEventListener('hardwareBackPress',()=>backAction.current?.()||false);
    return ()=>handler.remove();
  },[]);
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

  const setBalance=w=>{walletRef.current=w;setWallet(w)};

  useEffect(()=>{
    let active=true;
    let unsub;
    async function handleAuthState(u){
      if(!active||u?.uid!==auth().currentUser?.uid)return;
      // Local demo data must never leak between Firebase accounts on the same device.
      if(currentSessionUidRef.current!==u?.uid){
        itinerary.current={entries:[],index:-1,session:0};
        currentSessionUidRef.current=u?.uid;
        provisionalAdmission.current=null;
        if(admittedUid.current!==u?.uid){
          admittedUid.current=null;
          setAdmissionRecovery(null);
          setUser(null);
        }
        if(pendingProfileSetup.current?.uid!==u?.uid)pendingProfileSetup.current=null;
        setHomeReadyUid(null);
        setInitialShort(null);setShortAuthor(null);setMessagePeer(null);setReportComment(null);
        searchMemory.current={};
        leaveOpeningRoom();
        closeUpload();
        selectedEmoji.current=null;setAvatar('👤');setNameStyle(defaultNameStyle);nameStyleChanged.current=false;
        setBalance({welcome:WELCOME,purchased:0,owner:0});
        setOwnerDemo(false);setOwnerGranted(false);
        setInventory(['👑 إطار فاخر','دخول بطائرة']);
        setEquipped({frame:'👑 إطار فاخر'});
        setSpent(0);setReceived(0);setSupportLog([]);
        setPayoutDrafts([]);setPayoutAccount('');setPayoutHolder('');
        setPayoutBankName('');setPayoutSwift('');setPayoutAmount('');
        setHistory([]);setBets({});betsRef.current={};
        phaseRef.current='betting';setPhase('betting');setSeconds(30);
        clearTimeout(timerRef.current);
      }
      if(u){
        if(profileSetupRef.current||admittedUid.current===u.uid)return;
        const pending=pendingProfileSetup.current;
        if(!await confirmAccountAdmission(u,pending?.uid===u.uid?pending.birthDate:null,
          ()=>active&&!profileSetupRef.current&&admittedUid.current!==u.uid,true))return;
        if(!active||auth().currentUser?.uid!==u.uid)return;
      }
      if(!u){setUser(null);setAdmissionRecovery(null);}
      setDraftCover(null);setRooms([]);setActiveRoom(null);setBroadcastName('');setInviteAll(false);setInviteRoomId(null);setRoomProfileUid(null);
      if(u){
        // Account creation or SMS confirmation owns profile creation and navigation until it finishes.
        if(profileSetupRef.current)return;
        openAdmittedAccount(u);

      }else{
        setConfirmation(null);setSmsCode('');setAvatar('👤');setBlockedUsers([]);
        setName('');setRoomError('');
        go('login');
      }
    }
    try{
      const firebaseAuth=auth();
      unsub=PLAY_STORE_TEST?observePlayAuthSession(firebaseAuth,{
        readSavedAdmission:readPlayAdmission,
        onAccount:handleAuthState,
        onMissingSession:()=>setAuthError(appText('تعذّر استعادة جلسة الدخول على هذا الجهاز. سجّل دخولك بالبريد وكلمة السر.')),
      }):firebaseAuth.onAuthStateChanged(handleAuthState);
    }catch(error){
      console.warn('Firebase authentication initialization failed',error);
      setAuthError(appText('تعذر بدء تسجيل الدخول. أغلق التطبيق وحاول مجددًا.'));
      go('login');
    }
    return ()=>{active=false;unsub?.()};
  },[]);
  const loadedProfile=useRef(null);
  useEffect(()=>{
    if(!user?.uid){loadedProfile.current=null;return;}
    if(homePending||loadedProfile.current===user.uid)return;
    let active=true;
    loadAccountProfile(user,()=>active).then(()=>{
      if(active)loadedProfile.current=user.uid;
    }).catch(error=>console.warn('Profile load failed',error.message));
    return ()=>{active=false;};
  },[user?.uid,homePending]);

  // Room discovery only runs on screens that display its live directory.
  const needsRoomDirectory=Platform.OS!=='android'||
    ['rooms','clipiSearch','hostCenter','profileFamily','profileDetails','shortAuthor','profileClips'].includes(page);
  useEffect(()=>{
    if(!user?.uid||!needsRoomDirectory)return;
    setRooms([]);setRoomError('');
    let candidates=[],live=new Set(),liveTags={},mounted=true,pending=false;
    const display=()=>setRooms(candidates.filter(r=>r.id!==helpRoom.id&&r.status==='open'&&live.has(r.id)).map(r=>({...r,...liveTags[r.id],coverUrl:liveTags[r.id]?.cover?MEDIA_ENDPOINT+'/room-covers/'+encodeURIComponent(r.id)+'/'+liveTags[r.id].cover+'.jpg':null})));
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
    },e=>{setRooms([]);setRoomError('تعذر تحميل الغرف: '+e.message)});
    return ()=>{mounted=false;clearInterval(interval);unsub();};
  },[user?.uid,needsRoomDirectory]);
  useEffect(()=>{
    if(!user?.uid){setBlockedUsers([]);return;}
    const unsub=firestore().collection('users').doc(user.uid).collection('blocked').onSnapshot(
      snapshot=>{
        if(auth().currentUser?.uid!==user.uid)return;
        const peers=snapshot.docs.map(doc=>doc.id);
        setBlockedUsers(peers);
        for(let i=0;i<peers.length;i+=64)void mediaRequest('/account-number',{op:'dmBlockSync',peers:peers.slice(i,i+64)}).catch(()=>{});
      },
      error=>console.warn('Blocked users:',error.message)
    );
    return unsub;
  },[user?.uid]);
  async function unblockUser(uid){
    if(!user?.uid||!uid)return;
    try{
      await firestore().collection('users').doc(user.uid).collection('blocked').doc(uid).delete();
      if(auth().currentUser?.uid===user.uid)await mediaRequest('/account-number',{op:'dmBlock',peer:uid,blocked:false}).catch(()=>{});
      Alert.alert(appText('تم'),appText('أزلنا هذا الحساب من قائمة الحظر لديك'));
    }catch(error){Alert.alert(appText('تعذر إلغاء الحظر'),uiError(error))}
  }
  function deleteAccount(){go('deleteAccount')}
  async function saveProfile(u,label,editing=false,appearance){
    if(!u?.uid)throw new Error(appText('يرجى تسجيل الدخول أولًا'));
    if(!editing&&(await firestore().collection('users').doc(u.uid).get()).exists)return;
    const displayName=(label||u.displayName||'مستخدم').trim();
    if(!displayName||displayName.length>35)throw new Error(appText('اسم المستخدم يجب أن يكون بين 1 و35 حرفًا'));
    const update={displayName,updatedAt:firestore.FieldValue.serverTimestamp()};
    if(!editing||selectedEmoji.current)update.avatar=selectedEmoji.current||avatar;
    await firestore().collection('users').doc(u.uid).set(update,{merge:true});
    if(auth().currentUser?.uid===u.uid){
      setName(displayName);
      if(editing&&selectedEmoji.current)await publishAccountAvatar(u.uid,displayName,selectedEmoji.current);
      if(appearance){
        const result=await mediaRequest('/account-number',{op:'shortProfileSocial',owner:u.uid,nameStyle:appearance,profile:{name:displayName,avatar}});
        if(!validNameStyle(result)||result.color!==appearance.color||result.fontSize!==appearance.fontSize)
          throw Error(appText('تعذّر حفظ مظهر الاسم'));
        if(auth().currentUser?.uid===u.uid)setFollowRevision(revision=>revision+1);
      }else indexPublicName(displayName);
    }
  }
  async function saveProfileEdit(){
    if(!user||profileEditLock.current)return;
    if(!name.trim()){Alert.alert(appText('أدخل الاسم'));return;}
    profileEditLock.current=true;setSavingProfileEdit(true);
    try{
      await saveProfile(user,name.trim(),true,nameStyleChanged.current?nameStyle:undefined);
      if(auth().currentUser?.uid!==user.uid)return;
      nameStyleChanged.current=false;
      Alert.alert(appText('تم الحفظ'));
    }catch(error){if(auth().currentUser?.uid===user.uid)Alert.alert(appText('خطأ'),uiError(error));}
    finally{profileEditLock.current=false;setSavingProfileEdit(false);}
  }
  async function emailLogin(){
    if(busy)return;
    const address=email.trim();
    const creating=emailMode==='signup';
    const resetting=emailMode==='reset';
    if(!/^\S+@[^\s@]+\.[^\s@]+$/.test(address))return Alert.alert(appText('البريد'),appText('أدخل بريدًا إلكترونيًا صحيحًا.'));
    if(!resetting&&!accepted)return Alert.alert(appText('الشروط'),appText('وافق على الشروط أولاً.'));
    if(!resetting&&(!password||(creating&&password.length<6)))return Alert.alert(appText('كلمة المرور'),appText('أدخل كلمة المرور. الحساب الجديد يحتاج إلى ستة أحرف على الأقل.'));
    if(creating&&(!name.trim()||name.trim().length>35))return Alert.alert(appText('الاسم'),appText('أدخل اسمًا من 1 إلى 35 حرفًا.'));

    Keyboard.dismiss();
    setBusy(true);
    setAuthError('');
    profileSetupRef.current=!resetting;
    try{
      if(resetting){
        await auth().sendPasswordResetEmail(address).catch(error=>{
          if(error?.code!=='auth/user-not-found')throw error;
        });
        setEmailMode('login');
        Alert.alert(appText('استعادة كلمة المرور'),appText('إذا كان البريد مرتبطًا بحساب، سيصلك رابط لتعيين كلمة مرور جديدة.'));
        return;
      }
      if(!creating){
        const {user:account}=await auth().signInWithEmailAndPassword(address,password);
        if(await confirmAccountAdmission(account))openAdmittedAccount(account);
        return;
      }
      const birthDate=await registrationAge.ask();
      if(!birthDate)return;
      const {user:created}=await auth().createUserWithEmailAndPassword(address,password);
      pendingProfileSetup.current={uid:created.uid,birthDate,name:name.trim()};
      if(await confirmAccountAdmission(created,birthDate))openAdmittedAccount(created);
    }catch(error){
      const messages={
        'auth/operation-not-allowed':'خدمة الدخول بالبريد غير مفعّلة حاليًا.',
        'auth/email-already-in-use':'هذا البريد مسجّل بالفعل. جرّب تسجيل الدخول أو استعادة كلمة المرور.',
        'auth/invalid-email':'أدخل بريدًا إلكترونيًا صحيحًا.',
        'auth/weak-password':'اختر كلمة مرور أقوى.',
        'auth/too-many-requests':'محاولات كثيرة. حاول مرة أخرى لاحقًا.',
        'auth/network-request-failed':'تعذر الاتصال بالشبكة. تحقق من الإنترنت.',
        'auth/user-disabled':'هذا الحساب معطّل.',
      };
      const message=messages[error?.code]||(resetting?'تعذر إرسال رابط الاستعادة. حاول مجددًا.':creating?'تعذر إنشاء الحساب. تحقق من البيانات وحاول مجددًا.':'تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.');
      setAuthError(message);
      Alert.alert(appText('الدخول بالبريد'),uiError(message));
    }finally{
      profileSetupRef.current=false;
      setPassword('');
      setBusy(false);
    }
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
    if(!name.trim()||name.trim().length>35)return Alert.alert(appText('الاسم'),appText('أدخل اسمًا من 1 إلى 35 حرفًا'));
    const local=phone.replace(/\D/g,'').replace(/^0+/,'');
    if(local.length<7||local.length>15)return Alert.alert(appText('الهاتف'),appText('أدخل رقم هاتف صحيح من 7 إلى 15 رقمًا'));
    Keyboard.dismiss();
    setBusy(true);setAuthError('');
    try{const dob=await registrationAge.ask();if(!dob)return; smsBirthDate.current=dob;const c=await auth().signInWithPhoneNumber(COUNTRIES[country][1]+local);setConfirmation(c);setSmsCode('');go('verify')}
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
      const birthDate=smsBirthDate.current;
      pendingProfileSetup.current={uid:credential.user.uid,birthDate,name:name.trim()};
      smsBirthDate.current=null;
      setConfirmation(null);
      if(await confirmAccountAdmission(credential.user,birthDate))openAdmittedAccount(credential.user);
    }
    catch(e){const message=phoneAuthMessage(e);setAuthError(message);Alert.alert(appText('فشل التحقق'),uiError(message))}
    finally{profileSetupRef.current=false;setBusy(false)}
  }
  async function socialLogin(provider){
    if(busy||socialLoginPending.current)return;
    if(!accepted)return Alert.alert(appText('الشروط'),appText('وافق على الشروط أولاً'));
    const google=provider==='Google';
    if(google&&!GOOGLE_WEB_CLIENT_ID)return Alert.alert(appText('إعداد Google'),appText('تسجيل Google غير مهيأ في هذا الإصدار.'));
    if(!google&&!FACEBOOK_CONFIGURED)return Alert.alert(appText('إعداد Facebook'),appText('تسجيل Facebook غير مهيأ في هذا الإصدار.'));
    socialLoginPending.current=true;
    setBusy(true);setAuthError('');
    profileSetupRef.current=true;
    try{
      let credential;
      if(google){
        GoogleSignin.configure({webClientId:GOOGLE_WEB_CLIENT_ID});
        if(Platform.OS==='android')await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog:true});
        const result=await GoogleSignin.signIn();
        if(result.type==='cancelled')return;
        const token=result.data?.idToken||result.idToken;
        if(!token)throw new Error(appText('Google لم يرجع ID Token'));
        credential=auth.GoogleAuthProvider.credential(token);
      }else{
        credential=await facebookCredential();
        if(!credential)return;
      }
      const signed=await auth().signInWithCredential(credential);
      if(!await confirmAccountAdmission(signed.user))return;
      openAdmittedAccount(signed.user);
      void loadAccountProfile(signed.user).then(exists=>{
        if(!exists&&auth().currentUser?.uid===signed.user.uid)
          return saveProfile(signed.user,signed.user.displayName||name.trim());
      }).catch(profileError=>console.warn(provider+' profile sync:',profileError.message));
    }catch(error){
      const code=String(error?.code||'');
      if(code==='SIGN_IN_CANCELLED'||code==='12501')return;
      const known={
        'auth/network-request-failed':'تعذر الاتصال بالشبكة. تحقق من الإنترنت.',
        'auth/account-exists-with-different-credential':'هذا البريد مرتبط بطريقة دخول أخرى. استخدم طريقة الدخول الأصلية لهذا الحساب.',
        'auth/operation-not-allowed':'طريقة الدخول هذه غير مفعّلة لخدمة تسجيل الدخول.',
        'PLAY_SERVICES_NOT_AVAILABLE':'حدّث خدمات Google Play على جهازك ثم حاول مجددًا.',
      };
      let fallback=google?'تعذر تسجيل الدخول باستخدام Google.':'تعذر تسجيل الدخول باستخدام Facebook.';
      if(google&&code==='10')fallback='تعذر التحقق من توقيع أندرويد لدى Google لهذا الإصدار.';
      if(!google&&/invalid key hash|key hash.*(?:match|registered)/i.test(error?.message||''))
        fallback='تعذر التحقق من توقيع أندرويد لدى Facebook لهذا الإصدار.';
      const detail=uiError(error,known[code]||fallback);
      setAuthError(detail);Alert.alert(appText(google?'فشل تسجيل Google':'فشل تسجيل Facebook'),detail);
    }finally{
      socialLoginPending.current=false;profileSetupRef.current=false;setBusy(false);
    }
  }
  function googleLogin(){return socialLogin('Google');}
  function facebookLogin(){return socialLogin('Facebook');}
  async function logout(){
    try{await unregisterSocialNotifications();await auth().signOut();if(PLAY_STORE_TEST)await clearPlayAdmission();try{await GoogleSignin.signOut()}catch(_e){}if(FACEBOOK_CONFIGURED){try{require('react-native-fbsdk-next').LoginManager.logOut()}catch(_e){}}setOwnerDemo(false);setOwnerGranted(false);setBalance({welcome:WELCOME,purchased:0,owner:0});setPayoutDrafts([]);setSupportLog([]);setReceived(0);setSpent(0);go('login')}
    catch(e){Alert.alert(appText('تعذر الخروج'),uiError(e))}
  }
  function toggleOwnerDemo(){
    if(!__DEV__){Alert.alert(appText('غير متاح'),appText('معاينة المالك متاحة في وضع التطوير فقط'));return;}
    // Local developer preview only. This is NOT proof of account ownership or a funded wallet.
    if(!ownerGranted){setBalance({...walletRef.current,owner:OWNER_DEMO});setOwnerGranted(true)}
    setOwnerDemo(v=>!v);
  }
  function spend(cost){
    if(!Number.isSafeInteger(cost)||cost<=0)return null;
    const old=walletRef.current;const next={...old};let remain=cost;
    if(![next.welcome,next.purchased,next.owner].every(n=>Number.isSafeInteger(n)&&n>=0))return null;
    if(next.welcome+next.purchased+(ownerDemo?next.owner:0)<cost)return null;
    if(ownerDemo){const n=Math.min(remain,next.owner);next.owner-=n;remain-=n}
    const n=Math.min(remain,next.welcome);next.welcome-=n;remain-=n;
    const m=Math.min(remain,next.purchased);next.purchased-=m;remain-=m;
    if(remain!==0)return null;
    setBalance(next);
    return {owner:old.owner-next.owner,welcome:old.welcome-next.welcome,purchased:old.purchased-next.purchased};
  }

  async function createRoom(kind,title,previous=null,event=null,reservation=null){
    if(creatingRoom.current)return;
    if(!user?.uid)return Alert.alert(appText('الحساب'),appText('سجّل الدخول أولًا'));
    const host=(broadcastName.trim()||name?.trim()||user.displayName?.trim()||'Clipi').slice(0,35);
    const label=(title.trim()||host).slice(0,55);
    const opening={name:label,type:kind,cancelled:false,reservation};
    if(Platform.OS==='android'&&kind==='video'&&!activeRoom&&MEDIA_CONFIGURED){
      opening.startup=startVideoPreview(androidVideoPermissions,
        ()=>loadRoomMediaRuntime().createLocalVideoTrack({facingMode:'user'}),
        ()=>!opening.cancelled&&auth().currentUser?.uid===user.uid);
    }
    let entered=false;
    creatingRoom.current=opening;setOpeningRoom(opening);setBusy(true);
    try{
      const isCurrent=()=>!opening.cancelled&&auth().currentUser?.uid===user.uid;
      await retryOpening(()=>supportRequest('supervisorStart'),isCurrent);
      if(opening.cancelled||auth().currentUser?.uid!==user.uid)return;
      let room;
      if(previous){
        room=await openPreviousBroadcast(firestore(),mediaRequest,previous,user.uid,host,firestore.FieldValue.serverTimestamp());
      }else{
        const data={name:label,type:kind,ownerUid:user.uid,ownerName:host,createdAt:firestore.FieldValue.serverTimestamp(),status:'open'};
        const ref=opening.reservation??firestore().collection('rooms').doc();
        opening.reservation=ref;
        room=await retryOpening(()=>createReservedRoom(firestore(),ref,data),isCurrent);
      }
      if(opening.cancelled||auth().currentUser?.uid!==user.uid){
        if(!previous&&auth().currentUser?.uid===user.uid)await firestore().collection('rooms').doc(room.id).update({status:'closed'});
        return;
      }
      setOpeningRoom(null);
      setInviteRoomId(inviteAll?room.id:null);setInviteAll(false);setBroadcastName('');
      enterRoom({...room,startup:opening.startup,initialGame:kind==='audio'?draftGame:null});
      entered=true;setDraftGame(null);
      const notice=message=>setActiveRoom(current=>current?.id===room.id?{...current,entryNotice:message}:current);
      void assignDraftCover(room.id).catch(()=>notice(appText('تعذّر حفظ غلاف البث')));
      if(!previous){
        void mediaRequest('/account-number',{op:'roomTag',room:room.id,...(event?{language:event.language,topic:event.topic}:myTags),event:event?.id})
          .then(()=>setEventRevision(v=>v+1)).catch(()=>notice(appText('تعذّر حفظ إعدادات البث')));
      }
    }catch(e){
      if(!opening.cancelled&&auth().currentUser?.uid===user.uid)setOpeningRoom({...opening,startup:null,error:uiError(e),retry:transientOpeningError(e)?()=>createRoom(kind,title,previous,event,opening.reservation):null});
    }finally{
      if(!entered)opening.startup?.close();
      creatingRoom.current=null;setBusy(false);
    }
  }
  function openHostProfile(uid,hostName,photo){
    setRoomProfileUid(uid);setMini(true);
    if(uid===user.uid){go('profile');return}
    setShortAuthor({uid,name:hostName,avatar:photo});go('shortAuthor',true);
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
    setRoomProfileUid(null);
    if(room.status==='closed')return Alert.alert(appText('غرفة مغلقة'),appText('هذه الغرفة مغلقة الآن'));
    previousPage.current=['room','login','loading'].includes(pageRef.current)?'home':pageRef.current;setMini(false);
    setActiveRoom({...room,host:room.ownerName||room.host||'مضيف',owner:room.ownerUid||room.owner});go(previousPage.current);
  }
  function closeMyRoom(room){
    if(!user?.uid||room.ownerUid!==user.uid)return;
    Alert.alert(appText('إغلاق الغرفة'),appText('سيُمنع إرسال رسائل جديدة إلى الغرفة بعد إغلاقها، وتبقى الرسائل السابقة محفوظة للإشراف. هل توافق؟'),[
      {text:appText('إلغاء'),style:'cancel'},
      {text:appText('إغلاق'),style:'destructive',onPress:async()=>{
        try{await firestore().collection('rooms').doc(room.id).update({status:'closed'});
          if(MEDIA_CONFIGURED)void mediaRequest('/close-room',{roomId:room.id}).catch(()=>Alert.alert(appText('تعذر إنهاء بث الغرفة على الخادم')));if(activeRoom?.id===room.id){setActiveRoom(null);go('rooms')}}
        catch(e){Alert.alert(appText('تعذر الإغلاق'),uiError(e))}
      }}]);
  }
  function buyGood(g){if(inventory.includes(g[1]))return Alert.alert(appText('مملوكة'));if(!spend(g[2]))return Alert.alert(appText('رصيد غير كافٍ'));setInventory(v=>[...v,g[1]])}
  function resetGame(){clearTimeout(timerRef.current);betsRef.current={};setBets({});setSeconds(30);setLit(-1);setGameResult(null);phaseRef.current='betting';setPhase('betting')}
  function placeBet(i){
    if(!__DEV__)return Alert.alert(appText('غير متاح'),appText('اللعبة المالية غير مفعلة. المحاكاة للتطوير فقط.'));
    if(phaseRef.current!=='betting')return;
    if(!betsRef.current[i]&&Object.keys(betsRef.current).length>=6)return Alert.alert(appText('الحد الأقصى ست خانات'));
    if(!spend(betAmount))return Alert.alert(appText('رصيد غير كافٍ'));
    const b={...betsRef.current,[i]:(betsRef.current[i]||0)+betAmount};betsRef.current=b;setBets(b);
  }
  function spin(){
    if(!__DEV__)return;
    if(phaseRef.current!=='betting')return;
    phaseRef.current='spinning';setPhase('spinning');
    const placed={...betsRef.current},winner=Math.floor(Math.random()*8),steps=40+winner;let i=0;
    const tick=()=>{
      if(pageRef.current!=='game')return;
      if(i>=steps){
        const prize=(placed[winner]||0)*FOOD[winner][2];
        setBalance({...walletRef.current,welcome:walletRef.current.welcome+prize});
        setLit(winner);setGameResult({item:FOOD[winner],prize});setHistory(v=>[{item:FOOD[winner],prize},...v].slice(0,10));
        phaseRef.current='result';setPhase('result');timerRef.current=setTimeout(()=>{if(pageRef.current==='game')resetGame()},3200);return;
      }
      setLit(i%8);i++;timerRef.current=setTimeout(tick,i>35?220:i>25?130:70);
    };tick();
  }
  useEffect(()=>{if(page!=='game'||phase!=='betting')return;const t=setInterval(()=>setSeconds(v=>Math.max(0,v-1)),1000);return()=>clearInterval(t)},[page,phase]);
  useEffect(()=>{if(page==='game'&&phase==='betting'&&seconds===0)spin()},[page,phase,seconds]);
  useEffect(()=>()=>clearTimeout(timerRef.current),[]);
  function leaveGame(){
    if(phaseRef.current==='spinning')return Alert.alert(appText('انتظر انتهاء الجولة'));
    if(phaseRef.current==='betting')setBalance({...walletRef.current,welcome:walletRef.current.welcome+Object.values(betsRef.current).reduce((a,b)=>a+b,0)});
    resetGame();go('games');
  }
  function leaveWallet(){if(!back())go('profile');}
  function header(title,onBack=back){return <View style={S.header}><TouchableOpacity accessibilityRole="button" onPress={onBack}><Text style={S.white}>{appText("❮ رجوع")}</Text></TouchableOpacity><Text selectable={false} style={S.headerTitle}>{title}</Text>{page!=='wallet'&&page!=='earningsWallet'&&<TouchableOpacity onPress={()=>go('wallet')}><Text style={S.gold}>{funded?'💎 '+fmt(funded.diamonds):appText('المحفظة')}</Text></TouchableOpacity>}</View>}
  function nav(){
    const items=[
      {id:'home',icon:'⌂',label:appText('الرئيسية')},
      {id:'rooms',icon:'◫',label:appText('الغرف')},
      {id:'create',icon:'+',label:appText('رفع فيديو')},
      {id:'myVideos',icon:'▤',label:appText('فيديوهاتي')},
      {id:'profile',icon:'◎',label:appText('حسابي')}
    ];
    const current=(page.startsWith('profile')||page.startsWith('hostReport:')||['accountSettings','accountLanguage','earningsWallet','myAgency','agencies','liveHostAgencies','rechargeAgentAccess','inventory','vipBenefits','store','hostCenter'].includes(page))?'profile':page==='conversation'?'inbox':page;
    return <ClipiDock items={items} page={current} onNavigate={destination=>{
      if(destination==='home'||destination==='rooms'){setDiscoveryFilter('all');setRoomSearch('')}
      if(destination==='create'){stopShortPlayback();Keyboard.dismiss();setUploadOpen(true);return}
      go(destination);
    }}/>;
  }
  function layout(title,children,back){return <View style={S.page}><StatusBar barStyle="dark-content"/>{header(title,back)}<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.content}>{children}</ScrollView>{nav()}</View>}
  const visibleNumber=identity?.uid===user?.uid?identity:null;
  const canReviewPlayMarkets=PLAY_STORE_TEST&&(visibleNumber?.canReviewPlayMarkets===true||supervision?.manage===true);
  const onFollowChange=()=>setFollowRevision(n=>n+1);
  function openOwnProfileEdit(){
    const uid=user.uid;
    nameStyleChanged.current=false;setNameStyle(defaultNameStyle);go('profileEdit');
    void mediaRequest('/account-number',{op:'shortProfileSocial',owner:uid}).then(profile=>{
      if(auth().currentUser?.uid===uid&&pageRef.current==='profileEdit'&&validNameStyle(profile))
        setNameStyle(current=>nameStyleChanged.current?current:{color:profile.color,fontSize:profile.fontSize});
    }).catch(()=>{});
  }
  function profileNavigate(destination){
    if(destination==='profileEdit'){openOwnProfileEdit();return;}
    go(destination);
  }
  function showProfileUpload(){stopShortPlayback();Keyboard.dismiss();setUploadOpen(true);}
  async function clearProfileCache(){
    try{
      const directory=FileSystem.cacheDirectory;
      if(!directory)throw Error(appText('ذاكرة التخزين المؤقت غير متاحة'));
      const files=(await FileSystem.readDirectoryAsync(directory)).filter(name=>/^clipi-short-[^/]+\.jpg$/.test(name));
      await Promise.all(files.map(name=>FileSystem.deleteAsync(directory+name,{idempotent:true})));
      const stat=await FileSystem.getInfoAsync(directory);
      if(stat.exists)Alert.alert(appText('تم مسح معاينات المقاطع المؤقتة'));
    }catch(cause){Alert.alert(appText('تعذّر مسح ذاكرة التخزين المؤقت'),uiError(cause));}
  }
  const socialProfile=owner=>({request:mediaRequest,locale,fromRoom:!!activeRoom&&mini&&roomProfileUid===owner,owner,viewer:user?.uid,viewerName:name||user?.displayName,viewerAvatar:avatar,blocked:blockedUsers,openPerson,openMessages,followRevision,onFollowChange});
  function openNotifications(){
    if(activeRoomRef.current)setMini(true);
    go('notifications',true);void notificationInbox.refresh();
  }
  function openNotification(row){
    const uid=user?.uid;
    if(!uid||auth().currentUser?.uid!==uid)return;
    const destination=notificationDestination(row);
    if(!destination){Alert.alert(appText('الإشعارات'),appText('هذا المحتوى لم يعد متاحًا'));return;}
    const {page:targetPage,target}=destination;
    if(targetPage==='piRelay'){
      Alert.alert(locale==='ar'?'إشعار من كليبي Pi':'Clipi Pi notification',locale==='ar'?'افتح كليبي في Pi Browser للاطلاع على نشاط حساب Pi. الحسابان منفصلان.':'Open Clipi in Pi Browser to view your Pi account activity. Your accounts remain separate.');return;
    }
    if(targetPage==='inbox'){openNotifications();return;}
    if(targetPage==='room'){void visitLiveRoom(target);return;}
    if(['person','message'].includes(targetPage)&&blockedUsers.includes(target))return Alert.alert(appText('هذا المحتوى لم يعد متاحًا'));
    if(activeRoomRef.current)setMini(true);
    if(targetPage==='message'){openMessages({uid:target});return;}
    if(targetPage==='person'){openPerson({uid:target});return;}
    if(targetPage==='video'){setInitialShort(target);go('home',true);return;}
    if(targetPage==='event'||targetPage==='announcement'){
      setNotificationDetail({uid,row,event:targetPage==='event'?target:null});go('notificationDetail',true);
      if(targetPage==='event')void mediaRequest('/account-number',{op:'eventList'}).then(data=>{
        if(auth().currentUser?.uid===uid)setEvents(data.events||[]);
      }).catch(()=>{});
    }
  }
  function openMessages(peer){
    if(!peer?.uid||peer.uid===user?.uid||blockedUsers.includes(peer.uid))return;
    setMessagePeer(peer);go('conversation',true);
  }
  function openPerson(person){
    if(person.uid===user.uid){setRoomProfileUid(null);go('profile');return;}
    setRoomProfileUid(null);setShortAuthor({uid:person.uid,name:person.name,avatar:person.avatar});go('shortAuthor',true);
  }
  function backFromPerson(){back();}
  function openShortAccount(uid,authorName,clip,own,authorAvatar){
    setInitialShort(clip);
    setRoomProfileUid(null);
    if(own || uid===user.uid){go('profile');return;}
    setShortAuthor({uid,name:authorName,avatar:authorAvatar});go('shortAuthor',true);
  }
  async function visitLiveRoom(roomId){
    const uid=user?.uid;
    if(!uid)return;
    if(activeRoom?.id===roomId){setMini(false);return}
    if(activeRoom?.ownerUid===uid){Alert.alert(appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'));return}
    if(roomId===helpRoom.id){enterRoom(helpRoom);return;}
    try{
      const snap=await firestore().collection('rooms').doc(roomId).get();
      if(auth().currentUser?.uid!==uid)return;
      if(!snap.exists||snap.data()?.status!=='open'||blockedUsers.includes(snap.data()?.ownerUid)){Alert.alert(appText('انتهى البث'));return}
      enterRoom({...snap.data(),id:roomId});
    }catch(e){Alert.alert(appText('تعذر الاتصال'),uiError(e))}
  }
  const shortPlayerProps={onAuthor:openShortAccount,translate:appText,liveRooms:rooms.filter(r=>!blockedUsers.includes(r.ownerUid)),
    onVisitLive:room=>visitLiveRoom(room.id),
    onHiddenClip:id=>setInitialShort(current=>current===id?null:current),
    followRevision,onFollowChange,followLabels:menu,
    viewer:{uid:user?.uid,name:name||user?.displayName||'مستخدم كليبي',avatar},
    playable:!activeRoom&&!uploadOpen,gifts:roomVideoGifts,onWallet:()=>go('wallet'),onShop:()=>go('diamondShop'),
    onReport:(id,comment=null)=>{setReportComment(comment);setInitialShort(id);go('reportShort');}
  };
  const myProfile=<View style={S.card}><AccountPhoto avatar={avatar} onPress={pickAccountPhoto} label={appText("اختيار صورة من الاستوديو")}/><Text style={S.title}>{name||user?.displayName||appText('مستخدم')} {ownerDemo?'👑':''}</Text><CopyableId id={visibleNumber?.number} style={S.gold} showCopyButton>{'ID · '+(visibleNumber?.number??'…')}</CopyableId>{SHOW_UNRELEASED_DEMOS&&<Text style={S.big}>💎 {fmt(total)}</Text>}<Text style={S.white}>{appText(equipped.frame)}</Text><Text style={S.white}>{appText(equipped.ride)}</Text>{SHOW_UNRELEASED_DEMOS&&<Text style={S.muted}>{appText("دعم تجريبي تم إرساله: ")}{fmt(spent)}{appText(" ماسة")}</Text>}</View>;

  const languageButton=<LanguageDropdown locale={locale} label={menu.changeLanguage} onSelect={selectLanguage}/>;
  function renderPage(){
    if(openingRoom&&user)return <OpeningRoomStage room={openingRoom} onBack={leaveOpeningRoom} error={openingRoom.error} onRetry={openingRoom.retry}/>;
  if(registrationAge.form)return registrationAge.form;
  if(admissionRecovery&&!user)return <View testID="account-session-recovery" style={[S.page,{padding:24,justifyContent:'center'}]}>
    <Text accessibilityRole="header" style={S.title}>{appText('استعادة جلسة الدخول')}</Text>
    <Text accessibilityLiveRegion="polite" style={S.muted}>{busy?appText('جارٍ التحقق من حسابك…'):authError||appText('جارٍ التحقق من جلسة الدخول المحفوظة…')}</Text>
    <Btn title={appText('إعادة محاولة الدخول')} disabled={busy} onPress={retryAdmission}/>
    <Small title={appText('تسجيل الخروج')} onPress={()=>{if(!busy)void logout();}}/>
  </View>;
  if(page==='loading'||(!user&&!['login','verify'].includes(page)))return <View style={[S.page,{justifyContent:'center',alignItems:'center'}]}><Text style={S.title}>{appText("Clipi · تحميل الحساب...")}</Text></View>;
  if(page==='rechargeDirectory'&&DIRECT_ANDROID)
    return layout(appText('وكالات الشحن'),<RechargeAgents key={user.uid} request={mediaRequest}/>,back);
  if(page==='diamondShop'||page==='playMarketPreview'&&canReviewPlayMarkets){
    const config=Constants.expoConfig?.extra;
    const iosPreview=Platform.OS==='ios'&&config?.internalIosCheckout===true;
    const directAndroid=Platform.OS==='android'&&config?.internalAndroidApk===true;
    const previewOnly=page==='playMarketPreview';
    return layout(appText(previewOnly?'معاينة الشحن حسب البلد':'شحن الألماس'),<DiamondShop key={user.uid+'|'+page} uid={user.uid} balance={funded?.diamonds}
      isCurrentUser={isCurrentStoreUser} request={mediaRequest} endpoint={MEDIA_ENDPOINT}
      canReviewMarkets={canReviewPlayMarkets} previewOnly={previewOnly}
      externalAllowed={directAndroid||(iosPreview&&config?.directCheckout===true)}
      piAllowed={iosPreview&&config?.directCheckout===true}
      onRechargeAgents={directAndroid?()=>go('rechargeDirectory'):undefined}/>,back);
  }
  if(page==='inbox'||page==='conversation'){
    const peer=page==='conversation'?messagePeer:null;
    return <HubScreen scrollable={false} copyTitle={!!peer?.name} title={peer?.name||appText('الرسائل')} action={{label:menu.back,onPress:back}} dock={nav()}>
      <DirectMessages key={user.uid+'|'+(peer?.uid||'inbox')} uid={user.uid} peer={peer}
        request={async(path,body,signal)=>{
          if(auth().currentUser?.uid!==user.uid)throw Error(appText('انتهت جلسة الدخول'));
          const result=await mediaRequest(path,body,signal);
          if(auth().currentUser?.uid!==user.uid)throw Error(appText('انتهت جلسة الدخول'));
          return result;
        }} blocked={blockedUsers} onSelect={openMessages}/>
    </HubScreen>;
  }
  if(page==='earningsWallet')return <View style={S.page}>
    {header(appText('محفظة الأرباح'),leaveWallet)}
    <RoomFailureBoundary key={user.uid} label={appText('محفظة الأرباح')} onExit={leaveWallet}>
      <EarningsWalletScreen request={supportRequest} playStore={PLAY_STORE_TEST} onBack={leaveWallet}/>
    </RoomFailureBoundary>
    {nav()}
  </View>;
  if(page==='login'||page==='verify')return <View style={{flex:1,backgroundColor:theme.canvas}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.content}>
    <LoginCover image={require('./assets/clipi-icon.png')}/>{page==='verify'&&languageButton}<View style={{backgroundColor:theme.paper,borderRadius:24,padding:18}}>
    {page==='verify'?<><AuthField label={appText("رمز التحقق SMS")} value={smsCode} onChangeText={setSmsCode}
      keyboardType="number-pad" autoComplete="sms-otp" maxLength={6} placeholder={appText("ستة أرقام")} editable={!busy}/>
      <Btn title={busy?appText('جارٍ التحقق...'):appText('تأكيد الرمز')} disabled={busy} onPress={verifySms}/>
      <Btn title={appText("تغيير رقم الهاتف")} color={theme.sea} onPress={()=>go('login')}/></>:
    <>
      <Btn title={loginMethod==='email'?appText('استخدام رقم الهاتف'):appText('استخدام البريد الإلكتروني')} color={theme.sea} disabled={busy}
        onPress={()=>{setLoginMethod(loginMethod==='email'?'phone':'email');setPassword('');setAuthError('');}}/>
      {loginMethod==='email'?<>
        <Text style={S.label}>{emailMode==='signup'?appText('إنشاء حساب بالبريد'):emailMode==='reset'?appText('استعادة كلمة المرور'):appText('الدخول بالبريد الإلكتروني')}</Text>
        {emailMode==='signup'&&<AuthField label={appText("اسم المستخدم")} value={name} onChangeText={setName} maxLength={35} editable={!busy}/>}
        <AuthField label={appText("البريد الإلكتروني")} value={email} onChangeText={setEmail}
          keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!busy}/>
        {emailMode!=='reset'&&<AuthField label={appText("كلمة المرور")} value={password} onChangeText={setPassword}
          secureTextEntry autoCapitalize="none" autoCorrect={false}
          autoComplete={emailMode==='signup'?'new-password':'current-password'} editable={!busy}/>}
      </>:<>
        <AuthField label={appText("اسم المستخدم")} value={name} onChangeText={setName} editable={!busy}/>
        <Text style={S.label}>{appText("الدولة")}</Text>
        <Btn title={appText(COUNTRIES[country][0])+' '+COUNTRIES[country][1]} color={theme.sea} onPress={()=>setCountriesOpen(v=>!v)}/>
        {countriesOpen&&COUNTRIES.map((c,i)=><Btn key={i} title={appText(c[0])+' '+c[1]} color={theme.sea} onPress={()=>{setCountry(i);setCountriesOpen(false)}}/>)}
        <AuthField label={appText("رقم الهاتف")} value={phone} onChangeText={setPhone} keyboardType="phone-pad"
          autoComplete="tel-national" editable={!busy}/>
      </>}
      {languageButton}
      <Btn title={accepted?appText('☑ أوافق على الشروط'):appText('☐ أوافق على الشروط')} color={theme.sea} onPress={()=>setAccepted(v=>!v)}/><View style={S.row}><Small title={appText("شروط الخدمة")} onPress={()=>setPolicy('terms')}/><Small title={appText("سياسة الخصوصية")} onPress={()=>setPolicy('privacy')}/></View>
      {loginMethod==='email'?<>
        <Btn title={busy?appText('جارٍ العمل...'):emailMode==='signup'?appText('إنشاء الحساب'):emailMode==='reset'?appText('إرسال رابط الاستعادة'):appText('تسجيل الدخول بالبريد')} disabled={busy} onPress={emailLogin}/>
        <Btn title={emailMode==='login'?appText('إنشاء حساب جديد'):appText('العودة إلى تسجيل الدخول')} color={theme.sea} disabled={busy}
          onPress={()=>{setEmailMode(emailMode==='login'?'signup':'login');setPassword('');setAuthError('');}}/>
        {emailMode==='login'&&<Btn title={appText("نسيت كلمة المرور")} color={theme.sea} disabled={busy}
          onPress={()=>{setEmailMode('reset');setPassword('');setAuthError('');}}/>}
      </>:<Btn title={busy?appText('جارٍ العمل...'):appText('📱 تسجيل بالهاتف (SMS)')} disabled={busy} onPress={phoneLogin}/>}
      <Btn title={GOOGLE_WEB_CLIENT_ID?appText("🌐 متابعة باستخدام Google"):appText("🌐 Google · يحتاج إعدادًا")} color={ORANGE} disabled={busy||!GOOGLE_WEB_CLIENT_ID} onPress={googleLogin}/><Btn title={FACEBOOK_CONFIGURED?appText("📘 متابعة باستخدام Facebook"):appText("📘 Facebook · يحتاج إعدادًا")} color={ORANGE} disabled={busy||!FACEBOOK_CONFIGURED} onPress={facebookLogin}/>
      {authError?<Text accessibilityLiveRegion="polite" style={{color:theme.danger}}>{uiError(authError)}</Text>:null}
    </>}
  </View></ScrollView></View>;
  function playFoundVideo(id){setInitialShort(id);go('home');}
  if(page==='clipiSearch')return <HubScreen title={appText('بحث في كليبي')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <ClipiSearch memory={searchMemory} request={mediaRequest} rooms={[helpRoom,...rooms.filter(r=>r.id!==helpRoom.id&&r.status==='open')]}
      blocked={blockedUsers} openPerson={openPerson} openVideo={playFoundVideo}
      openRoom={shortPlayerProps.onVisitLive}/></HubScreen>;
  if(page==='watchHistory'||page==='adminDecisions'&&visibleNumber?.canManageAppAdmins)return <HubScreen title={appText(page==='watchHistory'?'سجل المشاهدة':'سجل قرارات الإدارة')}
    action={{label:menu.back,onPress:back}} dock={nav()}><ActivityList key={page} audit={page==='adminDecisions'} request={mediaRequest} openVideo={playFoundVideo}/></HubScreen>;
  if(page==='home'&&user?.uid&&!PLAY_STORE_TEST&&welcomeSeen!==user.uid)return <WelcomeScreen onDone={()=>setWelcomeSeen(user.uid)}/>;
  if(page==='notifications')return <HubScreen title={appText('الإشعارات')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <NotificationList model={notificationInbox} onOpen={openNotification} onSettings={()=>go('notificationSettings')}/>
  </HubScreen>;
  if(page==='notificationSettings')return <HubScreen title={appText('إعدادات الإشعارات')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <NotificationPreferences key={user.uid} uid={user.uid} request={mediaRequest}/>
    {Platform.OS==='android'&&<Small title={appText('تفعيل الإشعارات أو إعادة المحاولة')} onPress={activateNotifications}/>}
    {Platform.OS==='android'&&<PhonePiLinkSettings key={user.uid} uid={user.uid} token={notificationDeviceToken} request={mediaRequest} locale={locale} activate={activateNotifications} cardStyle={S.card} titleStyle={S.title} textStyle={S.muted} button={Btn}/>}
  </HubScreen>;
  if(page==='notificationDetail'){
    const detail=notificationDetail?.uid===user.uid?notificationDetail:null;
    const event=detail?.event?events.find(item=>item.id===detail.event):null;
    return <HubScreen title={appText('الإشعارات')} action={{label:menu.back,onPress:back}} dock={nav()}>
      {detail?<View style={S.card}><Text style={S.title}>{appText(detail.row.title||'الإشعارات')}</Text><Text style={S.muted}>{appText(detail.row.body||'')}</Text>
      {detail.event&&(event?<UpcomingRooms uid={user.uid} locale={locale} events={[event]} onRemind={e=>changeEvent('eventRemind',e,!e.interested)} onCancel={e=>changeEvent('eventCancel',e)} onStart={e=>createRoom(e.type,e.name,null,e)}/>:<Text style={S.muted}>{appText('هذا المحتوى لم يعد متاحًا')}</Text>)}</View>:<Text style={S.muted}>{appText('هذا المحتوى لم يعد متاحًا')}</Text>}
    </HubScreen>;
  }
  if(page==='home'){
    const dock=nav();
    return <RoomFailureBoundary key={user?.uid} label={appText('الفيديوهات')} dock={dock}>
      <ShortVideoHome notificationBell={<NotificationBell unread={notificationInbox.unread} onPress={openNotifications} dark/>} onSearch={()=>{searchMemory.current={};go('clipiSearch');}} roomLabels={menu} {...shortPlayerProps}
        canDeleteAsAppOwner={Platform.OS==='android'&&supervision?.manage===true} dock={dock} initialId={initialShort}
        request={mediaRequest} endpoint={MEDIA_ENDPOINT} homePending={homePending} onHomeSettled={settleHome}
        onRooms={kind=>{setDiscoveryFilter(kind);setRoomSearch('');go('rooms');}}/>
    </RoomFailureBoundary>;
  }
  if(page==='reportShort')return <HelpCenter key={user.uid+'report'+initialShort} request={supportRequest} newId={Crypto.randomUUID} initialKind={reportComment?'comment':'video'} reportedComment={reportComment} initialSubject={reportComment?initialShort:MEDIA_ENDPOINT+'/#short='+initialShort} onBack={back}/>;
  const hostField=<View>
    {(page==='create'?roomType:discoveryFilter)==='video'&&page!=='previousRooms'&&
      <Text style={{color:theme.ink,fontWeight:'700'}}>{appText(liveCameraRule.ar)}</Text>}
    {((page==='create'?roomType:discoveryFilter)==='audio'||page==='previousRooms')&&<RoomGamePicker preview kind={draftGame} choose={setDraftGame}/>}
    <TouchableOpacity disabled={busy} accessibilityRole="button" accessibilityLabel={appText('غلاف البث')} onPress={chooseDraftCover} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:10}}>
      {!!draftCover&&<Image accessible={false} source={{uri:draftCover}} style={{width:76,height:47,borderRadius:8}} resizeMode="cover"/>}
      <Text style={{color:theme.ink,fontWeight:'700'}}>{appText(draftCover?'تغيير غلاف البث':'اختيار غلاف البث')}</Text>
    </TouchableOpacity>
    {!!draftCover&&<ProgramButton disabled={busy} label={appText('إزالة الغلاف')} onPress={()=>setDraftCover(null)}/>}
    <ProgramOptions value={myTags} choose={setTags}/><EventEditor tags={myTags} request={mediaRequest} locale={locale} onCreated={()=>setEventRevision(v=>v+1)}/><BroadcastName label={menu.broadcasterName} value={broadcastName} onChange={setBroadcastName} disabled={busy}/>
    <CircleChoice label={broadcastWords(locale).friends} checked={inviteAll} disabled={busy} onPress={()=>setInviteAll(value=>!value)}/></View>;
  if(page==='previousRooms')return <HubScreen title={menu.previousRooms} action={{label:menu.back,onPress:back}} dock={nav()}>
    <PreviousRooms db={firestore()} uid={user.uid} request={mediaRequest} hostField={hostField} menu={menu} locale={locale} busy={busy}
      onResume={room=>createRoom(room.type,room.name,room)}/>
  </HubScreen>;
  if(page==='rooms'){
    const query=roomSearch.trim().toLowerCase();
    const visibleRooms=rooms.filter(r=>(!searchTags.language||searchTags.language===r.language)&&(!searchTags.topic||searchTags.topic===r.topic)&&r.status==='open'&&!blockedUsers.includes(r.ownerUid)
      &&(discoveryFilter==='all'||(r.type==='video'?'video':'audio')===discoveryFilter)
      &&(!query||r.name?.toLowerCase().includes(query)||r.id.toLowerCase().includes(query)));
    const copy={
      all:menu.roomAll,voiceRooms:menu.voiceRooms,voice:'غرفة صوتية',live:menu.liveBroadcast,
      create:discoveryFilter==='video'?menu.startBroadcast:menu.createRoom,
      createNote:discoveryFilter==='all'?menu.roomStudioNote:null,search:'ابحث بالاسم أو معرّف الغرفة',
      empty:'لا توجد غرف مطابقة',close:'إغلاق غرفتي',untitled:'الغرفة',
      welcome:'🎁 هدية ترحيبية',welcomeNote:'💎 ١٠٠ ماسة · 👑 إطار ملكي فاخر · 🏎️ سيارة فاخرة'
    };
    return <HubScreen title={appText("الغرف")} dock={nav()}>
      {Platform.OS==='android'&&<HubRows items={[{label:appText('لحظات المجتمع'),onPress:()=>go('communityMoments')}]}/>}
      <RoomDiscovery extraDiscovery={<View><ProgramOptions all value={searchTags} choose={setSearchTags}/>
        <UpcomingRooms uid={user.uid} locale={locale} events={events.filter(e=>!blockedUsers.includes(e.owner)&&(discoveryFilter==='all'||e.type===discoveryFilter)&&(!searchTags.language||e.language===searchTags.language)&&(!searchTags.topic||e.topic===searchTags.topic)&&(!query||e.name.toLowerCase().includes(query)))}
          onRemind={e=>changeEvent('eventRemind',e,!e.interested)} onCancel={e=>changeEvent('eventCancel',e)} onStart={e=>createRoom(e.type,e.name,null,e)}/></View>} helpRoom={helpRoom} helpImage={helpCoverImage} hostField={discoveryFilter==='all'?null:hostField} copy={copy} userId={user?.uid} rooms={visibleRooms} error={roomError}
        filter={discoveryFilter} onFilter={setDiscoveryFilter} search={roomSearch} onSearch={setRoomSearch} onSearchById={enterRoomById}
        busy={busy} onCreate={()=>{
          if(discoveryFilter==='all'){go('create');return;}
          createRoom(discoveryFilter,broadcastName);
        }} onEnter={enterRoom} onClose={closeMyRoom}/>
      <HubRows items={[{label:menu.previousRooms,onPress:()=>go('previousRooms')}]}/>
      {PLAY_STORE_TEST&&!activeRoom&&<AndroidRoomsBanner locale={locale}/>}
    </HubScreen>;
  }
  if(page==='create')return <RoomStudio hostField={hostField} name={roomName} setName={setRoomName} kind={roomType} setKind={setRoomType} onStart={()=>createRoom(roomType,roomName)} onClose={back} busy={busy} copy={{close:"رجوع",title:appText("إنشاء غرفة"),name:"اسم الغرفة",mode:"نوع الغرفة",audio:"🎙 صوت",video:"📹 فيديو",start:"فتح الغرفة",note:appText("الغرفة عامة للمستخدمين المسجلين.")}}/>;
  if(page==='wallet'){
   const renderWallet=(balance,error,refresh)=>layout(appText('محفظة كليبي'),<>
    {SHOW_UNRELEASED_DEMOS&&<TrialWallet key={user.uid} request={mediaRequest} nonce={Crypto.randomUUID} gifts={roomVideoGifts} Game={GlobalGreedyPreview}/>}
    {ANDROID_TRIAL_DIAMONDS&&<>
      <BalanceCard icon="◇" tone="mint" label={appText('ألماس تجريبي')} value={Number.isSafeInteger(balance?.trialDiamonds)?fmt(balance.trialDiamonds):'…'}/>
      <Text style={S.white}>{appText('الدعم التجريبي المستلم')} · {Number.isSafeInteger(balance?.trialReceived)?fmt(balance.trialReceived):'…'} 💎</Text>
    </>}
    <BalanceCard icon="💎" tone="sky" label={appText(ANDROID_TRIAL_DIAMONDS?'ألماس حقيقي للدعم':'الماس المشترى')} value={balance?fmt(balance.diamonds):'…'} action="شراء الماس" onPress={()=>go('diamondShop')}/>
    {ANDROID_TRIAL_DIAMONDS&&supervision?.manage&&<HubRows items={[
      {label:appText('شحن ألماس حقيقي'),onPress:()=>go('ownerDiamondRecharge')},
      {label:appText('منح ألماس تجريبي'),onPress:()=>go('ownerTrialRecharge')},
      {label:appText('خصم الألماس الحقيقي'),onPress:()=>go('ownerDiamondDeduct')},
    ]}/>}
    <Text style={S.white}>{appText("إجمالي ماس الهدايا المستلم · ")}{balance?fmt(balance.receivedDiamonds):'…'} 💎</Text>
    {error&&<Text accessibilityLiveRegion="polite" style={S.white}>{error}</Text>}
    <Small title={appText("تحديث الرصيد")} onPress={refresh}/>
    <BalanceCard icon="↗" tone="mint" label={appText("محفظة الأرباح")} value={appText("النقاط والسحب النقدي")} action="فتح المحفظة" onPress={()=>go('earningsWallet')}/>
    <Small title={appText("مشكلة في عملية شراء")} onPress={()=>go('help')}/>
    <Text style={S.title}>{appText("سجل شحن الماس")}</Text>
    {Array.isArray(balance?.purchases)&&balance.purchases.filter(p=>typeof p?.payment==='string').map(p=><Text selectable key={p.payment} style={S.white}>{fmt(p.diamonds)} 💎 · {p.payment.startsWith('owner-recharge:')?appText('شحن من المالك'):p.payment.startsWith('agent-recharge:')?appText('شحن من وكيل'):p.payment}{p.reversed?appText(' · ماس مسترد ')+fmt(p.reversed):''}</Text>)}
    <Text style={S.title}>{appText("إيصالات الهدايا")}</Text>
    {Array.isArray(balance?.history)&&balance.history.filter(Boolean).map((gift,i)=><Text selectable key={gift.receipt?gift.sender+gift.receipt:i} style={S.white}>{gift.host===user.uid?appText('واردة'):appText('مرسلة')} · {gift.gift} · {fmt(gift.cost)} 💎 · {gift.room}{'\n'}{gift.receipt}</Text>)}
   </>,leaveWallet);
   return renderWallet(funded,giftWalletError,()=>setWalletRequest(v=>v+1));
  }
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
    {payoutCountry==='OTHER'&&<TextInput accessibilityLabel={appText("اسم الدولة")} placeholderTextColor={theme.secondary} style={S.input} placeholder={appText("اسم الدولة")} value={payoutOtherCountry} onChangeText={setPayoutOtherCountry}/>}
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
      {(payoutProvider.includes('أخرى')||payoutProvider.includes('أخرى -'))&&<TextInput accessibilityLabel={appText("اسم المحفظة الأخرى")} placeholderTextColor={theme.secondary} style={S.input} placeholder={appText("اسم المحفظة الأخرى")} value={payoutOtherProvider} onChangeText={setPayoutOtherProvider}/>}
      <Text style={S.label}>{appText("رقم الهاتف المرتبط بالمحفظة (مع رمز الدولة)")}</Text>
      <TextInput accessibilityLabel={appText("مثال: +9627...")} placeholderTextColor={theme.secondary} style={S.input} value={payoutAccount} onChangeText={setPayoutAccount} keyboardType="phone-pad" placeholder={appText("مثال: +9627...")}/>
    </>:<>
      <Text style={S.label}>{appText("اسم البنك (أي بنك في الدولة المختارة)")}</Text>
      <TextInput accessibilityLabel={appText("أدخل اسم البنك كما هو رسميًا")} placeholderTextColor={theme.secondary} style={S.input} value={payoutBankName} onChangeText={setPayoutBankName} placeholder={appText("أدخل اسم البنك كما هو رسميًا")}/>
      <Text style={S.label}>{appText("رقم الحساب / IBAN")}</Text>
      <TextInput accessibilityLabel={appText("IBAN أو رقم الحساب")} placeholderTextColor={theme.secondary} style={S.input} value={payoutAccount} onChangeText={setPayoutAccount} autoCapitalize="characters" placeholder={appText("IBAN أو رقم الحساب")}/>
      <Text style={S.label}>{appText("SWIFT / BIC (اختياري في المعاينة)")}</Text>
      <TextInput accessibilityLabel={appText("رمز البنك")} placeholderTextColor={theme.secondary} style={S.input} value={payoutSwift} onChangeText={setPayoutSwift} autoCapitalize="characters" placeholder={appText("رمز البنك")}/>
    </>}
    <Text style={S.label}>{appText("الاسم القانوني للمستفيد")}</Text>
    <TextInput accessibilityLabel={appText("كما هو مسجل بالمحفظة أو البنك")} placeholderTextColor={theme.secondary} style={S.input} value={payoutHolder} onChangeText={setPayoutHolder} placeholder={appText("كما هو مسجل بالمحفظة أو البنك")}/>
    <Text style={S.label}>{appText("المبلغ المطلوب بالدولار (تجريبي)")}</Text>
    <TextInput accessibilityLabel="0.00" placeholderTextColor={theme.secondary} style={S.input} keyboardType="decimal-pad" value={payoutAmount} onChangeText={setPayoutAmount} placeholder="0.00"/>
    <Btn title={appText("حفظ مسودة طلب السحب فقط")} onPress={createPayoutDraft}/>
    <Text style={S.muted}>{appText("لا تتاح الموافقة أو التحويل حتى يكون لديك رصيد مستحق تم تأكيده من الخادم، مع التحقق من الهوية والبلد والأهلية ورسوم التحويل.")}</Text>
    {payoutDrafts.length>0&&<Text style={S.title}>{appText("مسودات الطلبات في هذه الجلسة")}</Text>}
    {payoutDrafts.map(d=><View key={d.id} style={S.panel}>
      <Text style={S.white}>{d.country} · {d.provider} · ${d.amount.toFixed(2)}</Text>
      <Text style={S.muted}>{d.masked} · {d.status}</Text>
    </View>)}
  </>,back);

  if(page==='royalPreviews')return <HubScreen title={appText('متجر كليبي')} action={{label:appText('رجوع'),onPress:back}} dock={nav()}>
    <ClipiStore key={user.uid} request={mediaRequest} avatar={avatar} name={name||user.displayName} onChange={onFollowChange}
      other={<HubRows items={[{label:appText('حقيبتي'),onPress:()=>go('inventory')},{label:appText('خدمات كليبي'),onPress:()=>go('premiumBenefits')}]}/>}/>
  </HubScreen>;
  if(page==='vipBenefits')return layout(appText('VIP'),null,back);
  if(page==='premiumBenefits')return layout(appText('خدمات كليبي'),<PremiumBenefits key={user.uid+'|'+page}
    request={mediaRequest} name={name||user.displayName} avatar={avatar} locale={locale}
    onAppearanceChange={onFollowChange}/>,back);
  if(page==='store')return <HubScreen title={appText('متجر كليبي')} action={{label:appText('رجوع'),onPress:back}} dock={nav()}>
    <ClipiStore key={user.uid} request={mediaRequest} avatar={avatar} name={name||user.displayName} onChange={onFollowChange}
      other={<HubRows items={[{label:appText('حقيبتي'),onPress:()=>go('inventory')},{label:appText('أرقام مميزة'),onPress:()=>go('premiumNumbers')},{label:appText('خدمات كليبي'),onPress:()=>go('premiumBenefits')}]}/>}/>
  </HubScreen>;
  if(['inventory','premiumNumbers'].includes(page))return <HubScreen title={appText(page==='premiumNumbers'?'أرقام مميزة':page==='inventory'?'حقيبتي':'المتجر')} action={{label:appText("رجوع"),onPress:back}} dock={nav()}>
    <HubRows items={[
      {label:appText(page==='inventory'?'المتجر':'حقيبتي'),onPress:()=>go(page==='inventory'?'store':'inventory')},
      {label:appText('معاينة المقتنيات ومؤثرات الدخول'),onPress:()=>go('royalPreviews')},
    ]}/>
    {page==='inventory'&&<ClipiStore key={user.uid+'|owned-frames'} ownedFramesOnly request={mediaRequest} avatar={avatar} name={name||user.displayName}/>}
    <ClipiCollection key={user.uid+'|'+page} initialTab={page==='premiumNumbers'?'numbers':undefined} inventoryOnly={page==='inventory'} copy={{store:"المتجر",frame:"إطارات",ride:"مؤثرات الدخول",numbers:"أرقام مميزة",owned:"مقتنياتي",buy:"شراء",equip:"تفعيل",remove:"إزالة",retry:"إعادة تحميل الأرقام",translate:appText}}
      goods={GOODS} identity={visibleNumber} inventory={inventory} equipped={equipped} error={numberError}
      onCustomNumber={Platform.OS==='android'?(op,number,days,cost)=>numbers(op,number,days,cost,user.uid):undefined}
      onEntranceStyle={entryStyle=>setEquipped(v=>({...v,entryStyle}))} onNumber={numberAction} onBuy={buyGood} onEquip={g=>setEquipped(v=>({...v,...(g[3]==='ride'?{entryStyle:0}:{}),[g[3]]:v[g[3]]===g[1]?'':g[1]}))}/>
  </HubScreen>;
  if(page==='gifts')return layout(appText('الهدايا'),<><Text style={S.muted}>{appText("الهدايا تُرسل من داخل غرفة صوت أو فيديو")}</Text><GiftCatalogPanel baseGifts={roomVideoGifts} translate={appText}>{gifts=><View style={S.giftGrid}>{gifts.map(g=><View key={g[3]} style={S.giftTile}><GiftMark gift={g} size={22}/><Text style={S.giftName}>{g[1]}</Text><Text style={S.giftCost}>{g[2]} 💎</Text></View>)}</View>}</GiftCatalogPanel><Btn title={appText("استعراض الغرف")} onPress={()=>go('rooms')}/></>);
  const canModerateAccounts=Platform.OS==='android'&&!!(supervision?.manage||supervision?.supervise);
  if(canModerateAccounts&&(page==='accountModeration'||(page==='profileModeration'&&shortAuthor)))
    return <HubScreen title={appText('إدارة حسابات كليبي')} action={{label:menu.back,onPress:back}} dock={nav()}>
      <AccountModeration key={page==='profileModeration'?shortAuthor.uid:'directory'} target={page==='profileModeration'?shortAuthor:null}
        request={supportRequest} newId={Crypto.randomUUID}
        onPhotoRemoved={uid=>setShortAuthor(current=>current?.uid===uid?{...current,avatar:'👤'}:current)}/>
    </HubScreen>;
  if(page==='shortAuthor' && shortAuthor)return <HubScreen title={shortAuthor.name} action={{label:appText('رجوع'),onPress:backFromPerson}} dock={nav()}>
    <AccountHub socialProfile={socialProfile(shortAuthor.uid)} name={shortAuthor.name} avatar={shortAuthor.avatar} copy={menu} photoLabel={shortAuthor.name}/>
      {Platform.OS==='android'&&<ProfileCommunity key={shortAuthor.uid} page="profileShowcase" request={supportRequest} uid={user.uid} owner={shortAuthor.uid}/>}
      <HubRows items={[{label:appText('الفيديوهات'),onPress:()=>go('authorClips')},
        ...(canModerateAccounts&&shortAuthor.uid!==user.uid?[{label:appText('إدارة الحساب'),onPress:()=>go('profileModeration')}]:[])]}/>
  </HubScreen>;
  if(page==='authorClips'&&shortAuthor)return <HubScreen scrollable={false} title={shortAuthor.name} action={{label:menu.back,onPress:back}} dock={nav()}>
    <ProfileShorts playerProps={shortPlayerProps} key={user.uid+'|'+shortAuthor.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} authorUid={shortAuthor.uid}/>
  </HubScreen>;
  if(page==='profileGames')return <HubScreen title={menu.games} action={{label:menu.back,onPress:back}} dock={nav()}><ProfileGames key={user.uid} uid={user.uid} name={name||user.displayName} request={mediaRequest}/></HubScreen>;
  if(page==='myAgency')return <HubScreen title={appText('وكالتي')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <RoomFailureBoundary key={user.uid} label={appText('وكالتي')}>
      <MyAgencyScreen request={supportRequest} onReport={Platform.OS==='android'?section=>go('hostReport:'+section):undefined}/>
    </RoomFailureBoundary>
  </HubScreen>;
  if(page==='agencies'||(page==='liveHostAgencies'&&canOpenOwnerAgencies)){
    const index=page==='agencies';
    function openOwnerAgency(destination){
      setVerifiedAgencyOwner(user.uid);
      go(destination);
    }
    return <HubScreen title={index?menu.agencies:appText('وكالات البث المباشر')}
      action={{label:menu.back,onPress:back}} dock={nav()}>
      {index&&<HubRows items={[{label:appText('وكالتي'),onPress:()=>go('myAgency')}]}/>}
      <RoomFailureBoundary key={user.uid+page} label={menu.agencies}>
        <AgencyScreen request={mediaRequest} ownerActions={index?(
          <HubRows items={[
            {label:appText('وكالات البث المباشر'),onPress:()=>openOwnerAgency('liveHostAgencies')},
            {label:appText('وكلاء شحن الألماس'),onPress:()=>openOwnerAgency('rechargeAgentAccess')},
          ]}/>
        ):null}/>
      </RoomFailureBoundary>
    </HubScreen>;
  }
  const profilePages={
    profileBadges:'شاراتي',profileFamily:'العائلة',profileDaily:'المكافأة اليومية',
    profileGifts:'جدار الهدايا',profileDetails:'الملف الشخصي',
  };
  if(Platform.OS==='android'&&Object.hasOwn(profilePages,page))return <HubScreen title={appText(profilePages[page])}
    action={{label:menu.back,onPress:back}} dock={nav()}>
    <RoomFailureBoundary key={user.uid+page} label={appText(profilePages[page])}>
      <ProfileCommunity page={page} request={supportRequest} uid={user.uid}
        rooms={shortPlayerProps.liveRooms.filter(room=>room.status==='open')} enterRoom={shortPlayerProps.onVisitLive}
        edit={openOwnProfileEdit} openFamily={()=>go('profileFamily')} openBadges={()=>go('profileBadges')}
        openInventory={()=>go('inventory')} onMoments={()=>go('profileMoments')}/>
    </RoomFailureBoundary>
  </HubScreen>;
  if(Platform.OS==='android'&&['profileMoments','communityMoments'].includes(page))return <HubScreen title={appText('لحظات')}
    action={{label:menu.back,onPress:back}} dock={nav()}>
    <ProfileMoments key={user.uid+page} initialTab={page==='profileMoments'?'mine':'feed'} uid={user.uid} request={supportRequest} openClips={()=>go('profileClips')} openUpload={showProfileUpload}/>
  </HubScreen>;
  if(page==='myVideos'||page==='profileClips')return <HubScreen scrollable={false} title={appText('فيديوهاتي')}
    action={{label:menu.back,onPress:back}} dock={nav()}>
    <ProfileShorts key={user.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} playerProps={shortPlayerProps}/>
  </HubScreen>;
  if(page==='profileFriends')return <HubScreen scrollable={false} title={appText('الأصدقاء')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <ProfilePeople embedded kind="friends" title={menu.friends} owner={user.uid} request={mediaRequest} blocked={blockedUsers}
      onOpen={openPerson} onMessage={openMessages} onClose={back}/>
  </HubScreen>;
  if(page==='profilePrivacy'||page==='profileMessageSettings')return <HubScreen
    title={appText(page==='profilePrivacy'?'إعدادات الخصوصية':'إعدادات الرسائل')}
    action={{label:menu.back,onPress:back}} dock={nav()}>
    {page==='profileMessageSettings'&&<HubRows items={[{label:appText('الرسائل'),onPress:()=>go('inbox')},{label:appText('الإشعارات'),onPress:openNotifications},{label:appText('إعدادات الإشعارات'),onPress:()=>go('notificationSettings')}]}/>}
    {page==='profileMessageSettings'&&Platform.OS==='android'&&<View style={S.card}>
      <Text style={S.title}>{appText('إشعارات الهاتف')}</Text>
      <Text style={S.muted}>{appText({
        checking:'جارٍ التحقق من الإشعارات…',registered:'تم تسجيل هذا الهاتف للإشعارات.',
        permission:'اسمح بإشعارات كليبي من إعدادات الهاتف.',failed:'تعذّر تسجيل الإشعارات. حاول مرة ثانية.',
        unavailable:'خدمة الإشعارات غير متاحة في هذه النسخة.',
      }[notificationStatus])}</Text>
      {notificationStatus!=='unavailable'&&<Small title={appText('تفعيل الإشعارات أو إعادة المحاولة')}
        onPress={activateNotifications}/>}
    </View>}
    {page==='profileMessageSettings'&&Platform.OS==='android'&&<PhonePiLinkSettings key={user.uid} uid={user.uid} token={notificationDeviceToken} request={mediaRequest} locale={locale} activate={activateNotifications} cardStyle={S.card} titleStyle={S.title} textStyle={S.muted} button={Btn}/>}
    <View style={S.card}>
      <Text style={S.title}>{appText('الحسابات المحظورة')} · {blockedUsers.length}</Text>
      {!blockedUsers.length&&<Text style={S.muted}>{appText('لا توجد حسابات محظورة')}</Text>}
      {blockedUsers.map(uid=><View key={uid} style={S.panel}>
        <Text style={S.muted}>{uid.slice(0,14)}…</Text>
        <Small title={appText('إلغاء الحظر')} onPress={()=>unblockUser(uid)}/>
      </View>)}
      {page==='profilePrivacy'&&<Small title={appText('سياسة الخصوصية')} onPress={()=>setPolicy('privacy')}/>}
    </View>
  </HubScreen>;
  if(page==='profileAbout')return <HubScreen title={appText('عن كليبي')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <Text style={S.title}>clipi · Live &amp; Clips</Text>
    <Text style={S.muted}>{Constants.expoConfig?.version}</Text>
    <HubRows items={[
      {label:appText('شروط الخدمة'),onPress:()=>setPolicy('terms')},
      {label:appText('سياسة الخصوصية'),onPress:()=>setPolicy('privacy')},
    ]}/>
  </HubScreen>;
  if(page==='profileCache')return <HubScreen title={appText('مسح ذاكرة التخزين المؤقت')} action={{label:menu.back,onPress:back}} dock={nav()}>
    <Text style={S.muted}>{appText('يمسح هذا الإجراء معاينات المقاطع المؤقتة فقط.')}</Text>
    <Small title={appText('مسح المعاينات المؤقتة')} onPress={clearProfileCache}/>
  </HubScreen>;
  if(page==='profile'&&Platform.OS==='android')return <HubScreen title={menu.account}
    action={{label:menu.settings,onPress:()=>go('accountSettings')}} dock={nav()}>
    <AccountHub onPhoto={pickAccountPhoto} photoLabel={appText('اختيار صورة من الاستوديو')} name={name||user.displayName}
      avatar={avatar} number={visibleNumber?.number||supervision?.number} socialProfile={socialProfile(user.uid)} copy={menu}
      onChangeNumber={visibleNumber?.canChangeOwnerNumber===true?
        number=>numbers('ownerChangePublicNumber',number,undefined,undefined,user.uid):undefined}/>
    <RoomFailureBoundary key={user.uid} label={appText('الشارات')}>
      <ProfileCommunity page="profileShowcase" request={supportRequest} uid={user.uid}/>
    </RoomFailureBoundary>
    <HubRows items={[
      {label:appText('مؤثرات الدخول'),onPress:()=>go('royalPreviews')},
      ...(PLAY_STORE_TEST?[{label:appText('أرقام مميزة'),onPress:()=>go('premiumNumbers')}]:[]),
      ...(canReviewPlayMarkets?[{label:appText('معاينة الشحن حسب البلد'),onPress:()=>go('playMarketPreview')}]:[]),
      {label:appText('تفاصيل الملف الشخصي'),onPress:()=>go('profileDetails')},
    ]}/>
    <ClipiProfileMenu balance={funded?.diamonds} onNavigate={profileNavigate} adminItems={[
      ...(supervision?.manage||supervision?.supervise?[{label:appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف'),onPress:()=>go('supervisors')}]:[]),
      ...(supervision?.manage?[{label:appText('شحن الألماس'),onPress:()=>go('ownerDiamondRecharge')}]:[]),
      ...(DIRECT_ANDROID&&supervision?.rechargeAgent?[{label:appText('شحن الألماس للزبائن'),onPress:()=>go('rechargeAgentTransfer')}]:[]),
    ]}/>
  </HubScreen>;
  if(page==='profile'||page==='appAdmins')return <HubScreen scrollable={false} title={menu.account}
    backAction={itinerary.current.index>0?{label:menu.back,onPress:back}:null} action={{label:menu.settings,onPress:()=>go('accountSettings')}} dock={nav()}>
    <ProfileShorts playerProps={shortPlayerProps} key={user.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} header={<AccountHub onPhoto={pickAccountPhoto} photoLabel={appText("اختيار صورة من الاستوديو")} name={name||user?.displayName||'مستخدم'} avatar={avatar} number={visibleNumber?.number||supervision?.number}
      socialProfile={socialProfile(user.uid)} copy={menu}
      compactShortcuts
      shortcuts={[
        ...(supervision?.manage||supervision?.supervise?[{icon:'♔',label:appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')+(supervision.unread?' · '+supervision.unread:''),onPress:()=>go('supervisors')}]:[]),
        ...(supervision?.manage?[{icon:'💎',label:appText('شحن الألماس'),onPress:()=>go('ownerDiamondRecharge')}]:[]),
        ...(DIRECT_ANDROID&&supervision?.rechargeAgent?[{icon:'💎',label:appText(supervision.manage?'شحن الألماس للزبائن':'شحن الألماس'),onPress:()=>go('rechargeAgentTransfer')}]:[]),
        {icon:'◷',label:appText('سجل المشاهدة'),onPress:()=>go('watchHistory')},
        {icon:'♧',label:menu.agencies,onPress:()=>go('agencies')},
        {icon:'◇',label:menu.wallet,onPress:()=>go('wallet')},
        {icon:'♛',label:appText('العضوية الملكية'),onPress:()=>go('vipBenefits')},
        {icon:'✧',label:appText('خدمات كليبي'),onPress:()=>go('premiumBenefits')},
        {icon:'#',label:menu.shop,onPress:()=>go('store')},
        {icon:'♫',label:menu.rooms,onPress:()=>go('rooms')},
        {icon:'✦',label:menu.host,onPress:()=>go('hostCenter')},
        {icon:'✉',label:appText('الرسائل'),onPress:()=>go('inbox')},
        {icon:'🎮',label:menu.games,onPress:()=>go('profileGames')},
      ]}/>} />
  </HubScreen>;
  const hostReports={audio:'بيانات البث الصوتي',video:'بيانات البث الحي',gifts:'الهدايا والأرباح',agency:'معلومات الوكالة'};
  const reportSection=page.startsWith('hostReport:')?page.slice('hostReport:'.length):null;
  if(Platform.OS==='android'&&Object.hasOwn(hostReports,reportSection))return <HubScreen title={appText(hostReports[reportSection])}
    action={{label:menu.back,onPress:back}} dock={nav()}>
    <RoomFailureBoundary key={user.uid+page} label={appText(hostReports[reportSection])} onExit={back}>
      <HostCenterReport section={reportSection} request={supportRequest}/>
    </RoomFailureBoundary>
    {reportSection==='gifts'&&<HubRows items={[{label:appText('محفظة الأرباح'),onPress:()=>go('earningsWallet')}]}/>}
    {reportSection==='agency'&&<HubRows items={[{label:appText('وكالتي'),onPress:()=>go('myAgency')}]}/>}
  </HubScreen>;
  if(page==='hostCenter')return <HubScreen title={menu.host} action={{label:menu.back,onPress:back}} dock={nav()}>
    {Platform.OS==='android'&&<HubRows items={Object.entries(hostReports).map(([section,label])=>({
      label:appText(label),onPress:()=>go('hostReport:'+section),
    }))}/>}
    <AccountHub onPhoto={pickAccountPhoto} photoLabel={appText("اختيار صورة من الاستوديو")} name={name||user?.displayName||appText('مستخدم')} avatar={avatar} number={visibleNumber?.number||supervision?.number}
      balance={rooms.filter(r=>r.status==='open'&&r.ownerUid===user?.uid).length} copy={{balance:appText('غرفي المفتوحة'),photo:appText('الصورة الشخصية')}} unit="♫"
      shortcuts={[{icon:'＋',label:appText("إنشاء غرفة"),onPress:()=>go('create')},{icon:'◇',label:appText("المحفظة"),onPress:()=>go('wallet')}]}
      settings={[{label:appText("استعراض الغرف"),onPress:()=>go('rooms')},{label:appText("الإعدادات"),onPress:()=>go('accountSettings')}]}/>
  </HubScreen>;
  if(page==='rechargeAgentAccess'&&canOpenOwnerAgencies)return <HubScreen title={appText('وكلاء شحن الألماس')}
    action={{label:menu.back,onPress:back}} dock={nav()}><RechargeAgentAccess key={user.uid} request={supportRequest}
      accountActions={account=><OwnerDiamondRecharge key={account.uid} assignedAccount={account} mode="stock"
        request={supportRequest} newId={Crypto.randomUUID}/>} /></HubScreen>;
  if(page==='rechargeAgentTransfer'&&DIRECT_ANDROID&&supervision?.rechargeAgent)
    return <HubScreen title={appText('شحن الألماس')} action={{label:menu.back,onPress:back}} dock={nav()}>
      <OwnerDiamondRecharge key={user.uid} mode="agent" request={supportRequest} newId={Crypto.randomUUID}/></HubScreen>;
  if(supervision?.manage&&(page==='ownerDiamondRecharge'||(ANDROID_TRIAL_DIAMONDS&&['ownerTrialRecharge','ownerDiamondDeduct'].includes(page))))return <HubScreen title={appText(page==='ownerDiamondDeduct'?'خصم الألماس الحقيقي':'شحن الألماس')}
    action={{label:menu.back,onPress:back}} dock={nav()}><OwnerDiamondRecharge key={user.uid+page}
      mode={page==='ownerDiamondDeduct'?'deduct':page==='ownerTrialRecharge'?'trial':'owner'} allowFundingChoice={ANDROID_TRIAL_DIAMONDS&&page!=='ownerDiamondDeduct'}
      request={supportRequest} newId={Crypto.randomUUID}/></HubScreen>;
  if(page==='supervisors'&&(supervision?.manage||supervision?.supervise))return <HubScreen title={appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')} action={{label:menu.back,onPress:()=>go('accountSettings')}} dock={nav()}>
    {canModerateAccounts&&<HubRows items={[{label:appText('إدارة حسابات كليبي'),onPress:()=>go('accountModeration')}]}/>}
    {supervision.manage&&<HubRows items={[
      {label:appText(ANDROID_TRIAL_DIAMONDS?'شحن ألماس حقيقي':'شحن الألماس'),onPress:()=>go('ownerDiamondRecharge')},
      ...(ANDROID_TRIAL_DIAMONDS?[{label:appText('منح ألماس تجريبي'),onPress:()=>go('ownerTrialRecharge')},
        {label:appText('خصم الألماس الحقيقي'),onPress:()=>go('ownerDiamondDeduct')}]:[]),
    ]}/>}
    <Supervisors key={user.uid} request={supportRequest} manage={supervision.manage} newId={Crypto.randomUUID} preview={clip=><Small title={appText('فتح الفيديو')} onPress={()=>Linking.openURL(MEDIA_ENDPOINT+'/shorts/media/'+encodeURIComponent(clip))}/>}/>
  </HubScreen>;
  if(page==='help'||page==='deleteAccount')return <HelpCenter key={user.uid+page} request={supportRequest}
    newId={Crypto.randomUUID} lang={locale} initialKind={page==='deleteAccount'?'deletion':null} onBack={back}/>;
  if(page==='accountLanguage')return <HubScreen title={menu.changeLanguage} action={{label:menu.back,onPress:back}} dock={user?nav():null}>
    {languageButton}
  </HubScreen>;
  if(page==='accountSettings'||page==='supervisors'){
    return <HubScreen title={menu.settings} action={{label:menu.back,onPress:back}} dock={nav()}>
      {languageButton}
      <HubRows items={[
        ...(supervision?.manage||supervision?.supervise?[{label:appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')+(supervision.unread?' · '+supervision.unread:''),onPress:()=>go('supervisors')}]:[]),
        ...(canModerateAccounts?[{label:appText('إدارة حسابات كليبي'),onPress:()=>go('accountModeration')}]:[]),
        ...(supervision?.failed?[{label:appText('تحديث صلاحيات الحساب'),onPress:retryAccess}]:[]),
        {label:menu.edit,onPress:openOwnProfileEdit},
        {label:appText('الإشعارات')+(notificationInbox.unread?' · '+notificationInbox.unread:''),onPress:openNotifications},
        {label:appText('إعدادات الإشعارات'),onPress:()=>go('notificationSettings')},
        {label:appText('صندوق الوارد والدعم'),onPress:()=>go('help')},
        {label:appText('طلب حذف الحساب'),destructive:true,onPress:deleteAccount},
        {label:appText('سياسة الخصوصية'),onPress:()=>setPolicy('privacy')},
        {label:appText('شروط الخدمة'),onPress:()=>setPolicy('terms')},
        {label:appText('مشاركة Clipi'),onPress:()=>Share.share({message:MEDIA_ENDPOINT+'/'}).catch(()=>Alert.alert(appText('تعذرت المشاركة')))},
        ...(SHOW_UNRELEASED_DEMOS?[
          {label:appText('الألعاب'),onPress:()=>go('games')},
          {label:appText('الهدايا'),onPress:()=>go('gifts')},
          {label:appText('أرباح المضيف'),onPress:()=>go('earnings')}
        ]:[]),
        {label:appText('تسجيل الخروج'),destructive:true,onPress:logout},
      ]}/>
      <AndroidAppUpdate roomOpen={!!activeRoom}/>
    </HubScreen>;
  }
  if(page==='profileEdit')return layout(menu.edit,<>{myProfile}<AccountLinks key={user.uid} uid={user.uid} locale={locale}/><Btn color={ORANGE} title={appText("💼 محفظة النقاط والأرباح")} onPress={()=>go('earningsWallet')}/><Text style={S.label}>{appText("الاسم")}</Text><TextInput placeholder={appText("الاسم")} accessibilityLabel={appText("الاسم")} placeholderTextColor={theme.secondary} style={S.input} value={name} onChangeText={setName}/>
    <View style={{backgroundColor:'#28163F',padding:12,borderRadius:12}}><Text style={[{textAlign:'center',fontWeight:'800'},nameStyle]}>{name||appText('الاسم')}</Text></View>
    <Text style={S.label}>{appText('لون الاسم')}</Text>
    <View style={S.giftGrid}>{nameColors.map(([color,label])=><TouchableOpacity key={color} accessibilityRole="button"
      accessibilityLabel={appText(label)} accessibilityState={{selected:nameStyle.color===color}}
      style={[S.avatarChoice,{backgroundColor:color,borderColor:theme.ink,borderWidth:nameStyle.color===color?2:0}]}
      disabled={savingProfileEdit} onPress={()=>{nameStyleChanged.current=true;setNameStyle(current=>({...current,color}));}}><Text style={{color:theme.ink}}>{nameStyle.color===color?'✓':''}</Text></TouchableOpacity>)}</View>
    <Text style={S.label}>{appText('حجم الاسم')}</Text>
    <View style={S.giftGrid}>{nameSizes.map(([fontSize,label])=><TouchableOpacity key={fontSize} accessibilityRole="button"
      accessibilityState={{selected:nameStyle.fontSize===fontSize}} style={S.avatarChoice}
      disabled={savingProfileEdit} onPress={()=>{nameStyleChanged.current=true;setNameStyle(current=>({...current,fontSize}));}}><Text style={{color:theme.ink}}>{nameStyle.fontSize===fontSize?'✓ ':''}{appText(label)}</Text></TouchableOpacity>)}</View>
    <Text style={S.label}>{appText("الصورة الرمزية")}</Text><View style={S.giftGrid}>{AVATARS.map(a=><TouchableOpacity key={a} style={S.avatarChoice} onPress={()=>{if(!pickingPhoto.current){selectedEmoji.current=a;setAvatar(a)}}}><Text style={{fontSize:29}}>{a}</Text></TouchableOpacity>)}</View><Btn title={appText("حفظ الاسم والصورة")} disabled={savingProfileEdit} onPress={saveProfileEdit}/>{__DEV__&&<View style={S.panel}><Text style={S.title}>{appText("👑 معاينة المالك فقط")}</Text><Text style={S.muted}>{appText("زر غير محمي ويجب إزالته قبل النشر. لا يجوز منح رصيد مالي من التطبيق.")}</Text><Btn title={ownerDemo?appText('إيقاف معاينة المالك'):appText('تفعيل 100,000,000 تجريبية')} color="#946e2c" onPress={toggleOwnerDemo}/></View>}<View style={S.panel}><Text style={S.title}>{appText("🚫 الحسابات المحظورة (")}{blockedUsers.length})</Text>{blockedUsers.length===0?<Text style={S.muted}>{appText("لا توجد حسابات محظورة")}</Text>:blockedUsers.map(uid=><View key={uid} style={{marginBottom:9}}><Text style={S.muted}>{appText("المستخدم: ")}{uid.slice(0,14)}...</Text><Btn title={appText("إلغاء الحظر")} color={theme.sea} onPress={()=>unblockUser(uid)}/></View>)}</View><Text style={S.muted}>{appText("حذف الحساب في هذه النسخة غير شامل للمحادثات والبلاغات القديمة، ويجب تشغيل خدمة حذف بيانات كاملة قبل إطلاق التطبيق للعامة.")}</Text><Btn title={appText("حذف حسابي")} color={theme.peach} onPress={deleteAccount}/><Btn title={appText("تسجيل الخروج")} color={theme.secondary} onPress={logout}/></>,back);
  if(page==='games')return layout(appText('الألعاب'),<View style={S.card}><Text style={S.title}>🎰 Greedy Star</Text><Text style={S.muted}>{appText("الماسات والنتائج هنا تجريبية")}</Text><Btn title={appText("العب الآن")} onPress={()=>{resetGame();go('game')}}/></View>);
  if(page==='game')return <View style={S.starPage}>
    <StatusBar barStyle="dark-content"/>
    <View style={S.starTopBar}><WindowControl icon="×" label={appText("إغلاق")} onPress={leaveGame}/><Small title={appText("شراء الماس")} onPress={()=>go('diamondShop')}/><Text style={S.starRules} onPress={()=>Alert.alert(appText('قواعد اللعبة'),appText('محاكاة للتطوير فقط. ثماني خانات، ويمكن اختيار ست خانات كحد أقصى. لا توجد أموال أو جوائز قابلة للسحب.'))}>{appText("📜 قاعدة")}</Text><View style={S.starBrand}><Text style={S.starBrandText}>{appText("Greedy Star")}</Text></View><Text style={S.starRound}>{appText("جولة تجريبية")}</Text></View>
    <ScrollView contentContainerStyle={S.starScroll}>
      <View style={S.starWheel}>
        <View style={S.starWheelRing}/>
        {FOOD.map((f,i)=>{const angle=(i*45-90)*Math.PI/180;return <TouchableOpacity key={i} disabled={phase!=='betting'} onPress={()=>placeBet(i)} style={[S.starFood,{left:124+Math.cos(angle)*107-39,top:124+Math.sin(angle)*107-39},lit===i&&S.starFoodLit]}>
          <Text style={S.starFoodEmoji}>{f[0]}</Text>
          <Text style={S.starFoodLabel}>{f[2]}{appText(" أضعاف")}</Text>
          {bets[i]?<Text style={S.starStake}>{bets[i]} 💎</Text>:null}
        </TouchableOpacity>})}
        <View style={S.starCenter}><Text style={S.starCenterTop}>{phase==='betting'?appText('حدد الوقت'):phase==='spinning'?appText('تدور العجلة'):appText('النتيجة')}</Text><Text style={S.starCenterTime}>{phase==='betting'?seconds+'S':phase==='spinning'?'⭐':gameResult?gameResult.item[0]:'★'}</Text></View>
      </View>
      <View style={S.starBanner}><Text style={S.starBannerText}>{gameResult?'🎉 '+appText(gameResult.item[1])+' · '+fmt(gameResult.prize)+appText(' 💎 تجريبي'):appText('اختر مقدار الماسة، ثم اضغط على الطعام')}</Text></View>
      <View style={S.starBetTray}>{[10000,1000,500,100,10].map(n=><TouchableOpacity key={n} onPress={()=>setBetAmount(n)} style={[S.starBetChip,betAmount===n&&S.starBetActive]}><Text style={S.starBetText}>{n} 💎</Text></TouchableOpacity>)}</View>
      <View style={S.starInfoRow}><View style={S.starInfoPill}><Text style={S.starInfoText}>{appText("الماس المتبقي")}</Text><Text style={S.starInfoValue}>{fmt(total)}</Text></View><TouchableOpacity style={S.starInfoPill} onPress={()=>Alert.alert(appText('السجل'),history.length?history.map(h=>h.item[0]+' '+appText(h.item[1])+' — '+h.prize+' 💎').join('\n'):appText('لا توجد جولات بعد'))}><Text style={S.starInfoText}>{appText("سجلاتي")}</Text><Text style={S.starInfoValue}>📜</Text></TouchableOpacity><View style={[S.starInfoPill,{backgroundColor:theme.paper}]}><Text style={S.starInfoText}>{appText("مجموع الجولة")}</Text><Text style={S.starInfoValue}>{fmt(Object.values(bets).reduce((x,y)=>x+y,0))}</Text></View></View>
      <View style={S.starBottomStrip}>{FOOD.map((f,i)=><TouchableOpacity key={i} disabled={phase!=='betting'} onPress={()=>placeBet(i)} style={S.starMiniFood}><Text style={{fontSize:19}}>{f[0]}</Text></TouchableOpacity>)}</View>
      <Btn title={phase==='betting'?appText('ابدأ الجولة التجريبية'):phase==='result'?appText('جولة جديدة'):appText('العجلة تدور...')} color={theme.mint} disabled={phase==='spinning'} onPress={phase==='result'?resetGame:spin}/>
      <Text style={S.starDisclaimer}>{appText("نسخة تصميمية مستوحاة من الصورة المرجعية · محاكاة تطويرية فقط، بلا رهانات أو جوائز نقدية.")}</Text>
    </ScrollView>
  </View>;
  return <View style={S.page}><Btn title={appText("الرئيسية")} onPress={()=>go('home')}/></View>;
  }
  const captureVisible=uploadOpen&&!!user?.uid;
  const content=<GiftCatalogProvider auth={auth} endpoint={MEDIA_ENDPOINT} request={mediaRequest} userId={user?.uid} owner={supervision?.manage===true}>
  <View style={{flex:1}}><StatusBar barStyle={captureVisible?'light-content':'dark-content'} backgroundColor={captureVisible?'#101415':theme.canvas}/>
    <View style={[{flex:1},captureVisible&&{opacity:0}]} pointerEvents={captureVisible?'none':'auto'}
      importantForAccessibility={captureVisible?'no-hide-descendants':'auto'} accessibilityElementsHidden={captureVisible}>
      {renderPage()}
      <PolicyModal page={policy} endpoint={MEDIA_ENDPOINT} onClose={()=>setPolicy(null)}/>
      {activeRoom?.id&&user?.uid&&<View style={mini?{position:'absolute',width:1,height:1,overflow:'hidden',opacity:0,pointerEvents:'none'}:StyleSheet.absoluteFillObject}><RoomFailureBoundary key={activeRoom.id} label={appText("الغرفة")} onExit={()=>{setActiveRoom(null);setMini(false)}}><Room key={activeRoom.id} helpCoverImage={helpCoverImage} onHelpCoverChange={setHelpCover} inviteFriends={inviteRoomId===activeRoom.id} room={activeRoom} onHostProfile={openHostProfile} onVisitLive={visitLiveRoom} visitingProfile={mini&&!!roomProfileUid} locale={locale} userId={user.uid} username={name||'مستخدم'} avatar={avatar} equipped={equipped} diamonds={available} onShop={()=>{setMini(true);go('diamondShop')}} onWallet={()=>{setMini(true);go('wallet')}} onBet={spend}
        allowTrialDice={Platform.OS==='android'&&ANDROID_TRIAL_DIAMONDS&&supervision?.manage===true}
        onCredit={prize=>{if(auth().currentUser?.uid===user.uid)setBalance({...walletRef.current,welcome:walletRef.current.welcome+prize});}} minimized={mini} onMinimize={()=>setMini(true)} onExit={()=>{setActiveRoom(null);setMini(false)}}/></RoomFailureBoundary></View>}
      {user?.uid&&<InviteInbox key={user.uid} roomId={activeRoom?.id} locale={locale} blocked={blockedUsers} request={mediaRequest} onJoin={async id=>{
        if(activeRoom?.ownerUid===user.uid)throw Error(locale==='ar'?appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'):appText('End your current broadcast before joining another room.'));
        if(id===helpRoom.id){enterRoom(helpRoom);return;}
        const doc=await firestore().collection('rooms').doc(id).get();
        if(auth().currentUser?.uid!==user.uid)throw Error(menu.retry);
        if(!doc.exists||doc.data()?.status!=='open')throw Error(appText('انتهى البث'));
        enterRoom({...doc.data(),id});
      }}/>}
      {user?.uid&&androidArcadeAvailable()&&<AndroidArenaInvites key={user.uid} uid={user.uid} blocked={blockedUsers} request={mediaRequest} onJoin={async(id,round)=>{
        if(activeRoom?.id===id){setActiveRoom(current=>current?.id===id?{...current,arenaInviteRound:round}:current);setMini(false);return;}
        if(activeRoom?.ownerUid===user.uid)throw Error(appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'));
        const doc=await firestore().collection('rooms').doc(id).get();
        if(auth().currentUser?.uid!==user.uid||!doc.exists||doc.data()?.status!=='open')throw Error(appText('انتهى البث'));
        enterRoom({...doc.data(),id,arenaInviteRound:round});
      }}/>}
      {mini&&activeRoom&&<WindowControl label={appText("تكبير الغرفة")} icon="⤢" style={{position:"absolute",right:12,bottom:72}} onPress={()=>setMini(false)}/>}
    </View>
    {captureVisible&&<View style={[StyleSheet.absoluteFill,{backgroundColor:'#101415'}]} accessibilityViewIsModal>
      <ShortUpload key={user.uid} viewer={shortPlayerProps.viewer} endpoint={MEDIA_ENDPOINT}
        request={mediaRequest} getToken={()=>auth().currentUser.getIdToken()}
        onClose={closeUpload} onDone={id=>{closeUpload();setInitialShort(id);go('home')}}/>
    </View>}
  </View>
  </GiftCatalogProvider>;
  if(!PLAY_STORE_TEST)return content;
  return <SafeAreaProvider><InsetsView style={{flex:1,backgroundColor:captureVisible?'#101415':theme.canvas}}>
    {content}
  </InsetsView></SafeAreaProvider>;
}

const S=StyleSheet.create({
  roomGameLayer:{position:'absolute',left:0,right:0,bottom:0,zIndex:30,elevation:10,overflow:'hidden'},
  roomGamesPicker:{position:'absolute',left:0,right:0,bottom:0,zIndex:30,elevation:10,paddingTop:6,backgroundColor:'#fff',borderColor:theme.line},
  gameThumbnail:{width:40,height:40,borderRadius:20},
  gameModes:{flexDirection:'row',gap:8},
  gameChoice:{flex:1,alignItems:'center',gap:5,padding:4,marginVertical:8},
  gameModeIcon:{height:65,fontSize:44,textAlignVertical:'center'},
  gameCover:{width:65,height:65,borderRadius:14},gameCaption:{fontSize:15,fontWeight:'700',color:'#402510',textAlign:'center'},
  gameOverlay:{flex:1,justifyContent:'flex-end',backgroundColor:theme.scrim},
  gameSheet:{backgroundColor:'#fff',borderTopLeftRadius:26,borderTopRightRadius:26,borderWidth:1,borderColor:theme.line,paddingHorizontal:12,paddingBottom:Platform.OS==='ios'?22:8},
  sheetHandle:{alignSelf:'center',width:34,height:4,borderRadius:3,backgroundColor:theme.paper,marginVertical:5},
  gameBar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  gameHeading:{flex:1,alignItems:'center'},gameTitle:{color:theme.ink,fontSize:17,fontWeight:'900'},
  gameMeta:{color:theme.secondary,fontSize:12,textAlign:'center'},gameBalance:{color:theme.ink,fontWeight:'900',fontSize:13},
  gameScroller:{flex:1},gameWheelContent:{alignItems:'center',paddingVertical:4},
  gameFood:{fontSize:19},gameClock:{fontSize:21,color:theme.ink,fontWeight:'900'},
  gamePointer:{position:'absolute',width:20,textAlign:'center',color:theme.ink,fontSize:19,fontWeight:'900'},
  gameHistory:{color:theme.ink,fontSize:11,marginVertical:1},gameFooter:{gap:5,paddingTop:4,borderTopWidth:1,borderTopColor:theme.line},
  gameAmounts:{flexDirection:'row',gap:5},gameAmount:{flex:1,minWidth:0,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:theme.canvas,height:34,paddingHorizontal:3},
  gameAmountSelected:{backgroundColor:theme.mint,borderWidth:1,borderColor:theme.accent},gameAmountText:{color:theme.ink,fontSize:13,fontWeight:'800'},
  roomWheelPanel:{backgroundColor:'#401C24',borderColor:'#C76A37'},
  roomWheelLight:{color:'#FFEDCA',fontWeight:'800'},
  roomWheelRim:{backgroundColor:'#F1BC7C',overflow:'hidden'},
  roomWheelOutline:{borderWidth:5,borderColor:'#C35A29'},
  roomWheelSector:{alignItems:'center'},
  roomWheelCenterContent:{alignItems:'center',justifyContent:'center'},
  roomWheelPointerAnchor:{position:'absolute',left:0,right:0,top:0,zIndex:10,alignItems:'center'},
  roomWheelFood:{backgroundColor:'transparent',borderWidth:0,elevation:0},
  roomWheelStake:{color:'#FFF',backgroundColor:'#69331C',borderRadius:8,paddingHorizontal:5,fontSize:10,fontWeight:'900',textAlign:'center'},
  roomWheelCenter:{backgroundColor:'#FFE9BF',borderColor:'#A64D2B',borderWidth:4},
  roomWheelStand:{marginTop:-10,marginBottom:3},
  roomWheelLegs:{height:27,flexDirection:'row',justifyContent:'space-between',paddingHorizontal:'18%',alignItems:'flex-end'},
  roomWheelLeg:{height:30,width:20,backgroundColor:'#D99450',borderColor:'#A55F36',borderWidth:2,borderRadius:3},
  roomWheelBase:{height:15,borderRadius:5,backgroundColor:'#C78446',borderTopWidth:4,borderTopColor:'#F5C584',
    borderBottomWidth:4,borderBottomColor:'#844020',elevation:4},
  roomWheelHistory:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:3},
  roomChatAuthor:{color:'#c3ffe4',fontSize:15,fontWeight:'800',textShadowColor:'#071713',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  hostSeat:{alignSelf:'stretch',width:'100%',alignItems:'center',paddingVertical:5},

  micCaption:{color:royal.white,backgroundColor:'transparent',maxWidth:'100%',paddingHorizontal:3,marginTop:3},
  hostSeatName:{fontWeight:'900',color:royal.gold,marginTop:3,fontSize:14},
  videoChrome:{backgroundColor:theme.glass},
  pkDockGlyph:{color:theme.accent,fontWeight:'900',fontSize:15,paddingHorizontal:8,paddingVertical:4,borderRadius:8,overflow:'hidden',backgroundColor:theme.mint},
  pkDockGlyphActive:{color:theme.paper,backgroundColor:theme.accent},
  pkDockBadge:{position:'absolute',top:1,end:0,minWidth:16,height:16,paddingHorizontal:3,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:'#a32232'},
  pkDockCount:{color:'#fff',fontSize:10,fontWeight:'800'},
  royalRoomTop:{paddingHorizontal:9,paddingTop:Platform.OS==='android'?(StatusBar.currentHeight||0):0,paddingBottom:5,gap:5,backgroundColor:'transparent'},
  royalClose:{width:40,height:40,borderRadius:20,backgroundColor:'#112D31D9',borderWidth:1,borderColor:royal.outline,alignItems:'center',justifyContent:'center'},
  royalCloseGlyph:{color:royal.white,fontWeight:'700',fontSize:21},royalOpeningTitle:{color:royal.white,fontWeight:'900',fontSize:16,textAlign:'right',maxWidth:'100%'},
  royalText:{color:royal.white},royalHelpIdentity:{flexDirection:'row',alignItems:'center',gap:6,maxWidth:'100%'},
  royalPinned:{paddingVertical:5,paddingHorizontal:10,borderRadius:12,backgroundColor:royal.glassSoft,borderWidth:1,borderColor:royal.outline},
  royalGuest:{alignSelf:'flex-end',flexDirection:'row',alignItems:'center',gap:6,padding:5,backgroundColor:'#102A2DE0',borderWidth:1,borderColor:royal.outline,borderRadius:14},
  royalRoomBottom:{backgroundColor:'#09262CEB',paddingHorizontal:8,paddingTop:5,paddingBottom:Platform.OS==='ios'?16:9,borderTopLeftRadius:19,borderTopRightRadius:19,borderTopWidth:1,borderTopColor:royal.outline},
  royalComposer:{direction:'ltr',flexDirection:'row',alignItems:'center',gap:3,minHeight:43,borderRadius:22,paddingHorizontal:5,marginBottom:5,backgroundColor:'#244544B0',borderWidth:1,borderColor:royal.outline},
  royalComposeAction:{width:37,height:39,alignItems:'center',justifyContent:'center',borderRadius:18},
  royalComposeGlyph:{color:royal.gold,fontSize:20,fontWeight:'700'},
  royalMessageInput:{flex:1,minWidth:0,minHeight:40,paddingHorizontal:5,color:royal.white,textAlign:'auto'},
  royalJoinButton:{minWidth:40,minHeight:36,paddingHorizontal:3,justifyContent:'center',alignItems:'center',borderWidth:1,borderColor:royal.outline,borderRadius:17},
  royalToolbar:{direction:'ltr',flexDirection:'row-reverse',alignItems:'center',justifyContent:'flex-end',gap:5,minHeight:48},
  royalToolbarScroll:{flexGrow:1,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5,paddingVertical:2},
  roomTop:{direction:'ltr',flexDirection:'row',alignItems:'flex-start',gap:4,paddingHorizontal:8,paddingTop:Platform.OS==='android'?(StatusBar.currentHeight||0):0,paddingBottom:3,backgroundColor:'transparent'},
  onVideo:{color:'#FFF',textShadowColor:'#10241D',textShadowOffset:{width:0,height:1},textShadowRadius:3},
  roomHeaderMain:{flex:1,minWidth:0},
  roomTopRow:{flexDirection:'row',alignItems:'flex-start',gap:2},roomIdentity:{flex:1,alignItems:'center',paddingHorizontal:3},roomName:{fontSize:19,fontWeight:'900',color:theme.ink},roomType:{color:theme.secondary,fontSize:11},
  compact:{alignSelf:"center",maxWidth:"100%",paddingVertical:8,paddingHorizontal:13,borderRadius:12},
  orangeInk:{color:theme.ink,textAlign:"center"},
  roomMenuTrigger:{width:44,height:44,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'transparent'},
  roomControlGlyph:{fontSize:23,color:theme.ink,fontWeight:'800',},
  roomCloseGlyph:{fontSize:14,color:theme.ink,fontWeight:'800'},
  roomMenuDots:{color:theme.ink,fontSize:30,fontWeight:'700'},
  roomMenuOverlay:{flex:1,alignItems:'flex-end',paddingHorizontal:10,paddingTop:12,backgroundColor:theme.scrim},
  roomMenuPanel:{width:'92%',maxWidth:360,maxHeight:'88%',backgroundColor:'#fff',padding:18,borderRadius:22,borderWidth:1,borderColor:theme.line},
  roomMenuItems:{flexDirection:'column',flexWrap:'nowrap',justifyContent:'flex-start',gap:0,paddingBottom:8,alignItems:'stretch'},
  roomBottom:{backgroundColor:theme.glass,paddingHorizontal:7,paddingTop:6,paddingBottom:Platform.OS==='ios'?16:9,borderTopLeftRadius:16,borderTopRightRadius:16},
  micPopover:{position:'absolute',width:156,padding:6,borderWidth:1,borderColor:theme.line,borderRadius:16,backgroundColor:'#fff',elevation:3},
  micPopoverTitle:{color:theme.accent,textAlign:'center',fontSize:13,padding:6,fontWeight:'800'},
  micPopoverAction:{minHeight:40,justifyContent:'center',alignItems:'center',borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:theme.line,backgroundColor:'transparent'},
  joinButton:{minWidth:40,height:38,justifyContent:'center',alignItems:'center',borderWidth:1,borderColor:theme.line,borderRadius:18,marginLeft:4,backgroundColor:theme.paper},
  roomDock:{flexDirection:'row',alignItems:'center',gap:4,paddingBottom:2},
  roomComment:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',paddingEnd:3},
  roomQuickLinks:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center'},
  roomSeatAction:{alignSelf:'flex-end',marginBottom:5},

  homeHero:{backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line,borderRadius:23,padding:20,alignItems:'flex-end',marginBottom:10},
  homeBrand:{color:theme.ink,fontSize:13,fontWeight:'900',letterSpacing:2},homeTitle:{fontSize:27,color:theme.ink,fontWeight:'900',marginVertical:5},homeSubtitle:{color:theme.secondary,fontSize:14},
  navItem:{minWidth:64,minHeight:46,justifyContent:'center',alignItems:'center',borderRadius:13,paddingHorizontal:8},navActive:{backgroundColor:theme.mint},
  navIcon:{fontSize:20},navLabel:{fontSize:11,color:theme.secondary,fontWeight:'700'},

  starPage:{flex:1,backgroundColor:theme.canvas},starTopBar:{backgroundColor:theme.paper,paddingTop:Platform.OS==='ios'?45:12,paddingBottom:9,paddingHorizontal:9,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},starRules:{color:theme.ink,fontWeight:'900',fontSize:12,backgroundColor:theme.paper,padding:6,borderRadius:14},starBrand:{backgroundColor:theme.mint,borderRadius:7,borderWidth:2,borderColor:theme.line,paddingHorizontal:9,paddingVertical:5},starBrandText:{color:theme.ink,fontWeight:'900',fontSize:19},starRound:{color:theme.ink,fontSize:10,fontWeight:'800'},starScroll:{paddingHorizontal:10,paddingBottom:32,alignItems:'stretch'},starWheel:{width:326,height:326,alignSelf:'center',marginTop:7,marginBottom:3,position:'relative'},starWheelRing:{position:'absolute',width:244,height:244,left:41,top:41,borderRadius:122,borderWidth:15,borderColor:theme.brass,backgroundColor:theme.mint,shadowColor:theme.secondary,shadowOpacity:0.14,shadowRadius:10,elevation:7},starFood:{position:'absolute',width:78,height:78,borderRadius:39,backgroundColor:theme.paper,borderWidth:4,borderColor:theme.line,alignItems:'center',justifyContent:'center',elevation:4},starFoodLit:{backgroundColor:theme.peach,borderColor:theme.gold,borderWidth:5},starFoodEmoji:{fontSize:28},starFoodLabel:{color:theme.secondary,fontWeight:'900',fontSize:10},starStake:{color:theme.ink,fontSize:9,fontWeight:'900'},starCenter:{position:'absolute',top:114,left:114,width:98,height:98,borderRadius:49,backgroundColor:theme.sea,borderWidth:7,borderColor:theme.line,alignItems:'center',justifyContent:'center',elevation:9},starCenterTop:{fontSize:11,color:theme.ink,fontWeight:'900'},starCenterTime:{fontSize:29,color:theme.ink,fontWeight:'900'},starBanner:{backgroundColor:theme.mint,borderWidth:3,borderColor:theme.line,borderRadius:7,padding:7,marginTop:3},starBannerText:{color:theme.ink,fontWeight:'900',textAlign:'center',fontSize:13},starBetTray:{flexDirection:'row',justifyContent:'space-between',backgroundColor:theme.sea,padding:6,borderRadius:12,marginTop:7,borderWidth:3,borderColor:theme.line},starBetChip:{backgroundColor:theme.mint,borderRadius:8,paddingVertical:10,paddingHorizontal:4,minWidth:'18%',alignItems:'center',borderWidth:2,borderColor:theme.line},starBetActive:{backgroundColor:theme.mint,borderColor:theme.line},starBetText:{fontSize:11,fontWeight:'900',color:theme.ink},starInfoRow:{flexDirection:'row',gap:5,marginTop:9},starInfoPill:{flex:1,backgroundColor:theme.mint,borderRadius:24,borderWidth:2,borderColor:theme.line,alignItems:'center',justifyContent:'center',paddingVertical:7},starInfoText:{fontSize:10,color:theme.ink,fontWeight:'800'},starInfoValue:{fontSize:14,color:theme.ink,fontWeight:'900'},starBottomStrip:{flexDirection:'row',justifyContent:'space-around',marginTop:10,marginBottom:8,backgroundColor:theme.sea,borderRadius:16,paddingVertical:7},starMiniFood:{width:30,height:30,borderRadius:15,backgroundColor:theme.paper,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:theme.line},starDisclaimer:{color:theme.ink,fontSize:11,textAlign:'center',marginTop:8,fontWeight:'700'},

  choiceWrap:{flexDirection:'row',flexWrap:'wrap',marginVertical:5},choice:{paddingHorizontal:10,paddingVertical:10,borderRadius:12,backgroundColor:theme.paper,margin:3,borderWidth:1,borderColor:theme.line},choiceActive:{backgroundColor:theme.mint,borderColor:GOLD},
  page:{flex:1,backgroundColor:theme.canvas},gamePage:{flex:1,backgroundColor:theme.canvas},content:{padding:16,paddingBottom:40},white:{color:theme.ink,fontWeight:'700'},gold:{color:GOLD,fontWeight:'900'},muted:{color:theme.secondary,marginVertical:8,lineHeight:19},title:{color:theme.ink,fontSize:19,fontWeight:'900',marginVertical:10},label:{color:theme.secondary,fontWeight:'800',marginTop:13,marginBottom:6},logo:{color:theme.ink,fontSize:52,fontWeight:'900',textAlign:'center',marginTop:46},big:{color:GOLD,fontSize:28,fontWeight:'900',marginVertical:9},input:{backgroundColor:theme.paper,color:theme.ink,padding:13,borderRadius:12,marginVertical:5,borderColor:theme.line,borderWidth:1},btn:{padding:13,borderRadius:12,alignItems:'center',marginVertical:6,minWidth:82},small:{paddingVertical:8,paddingHorizontal:10,borderRadius:10,marginHorizontal:3,alignItems:'center',justifyContent:'center'},header:{paddingTop:48,paddingBottom:15,paddingHorizontal:12,backgroundColor:theme.paper,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomColor:theme.line,borderBottomWidth:1},headerTitle:{color:theme.ink,fontWeight:'900',fontSize:19},nav:{backgroundColor:theme.paper,flexDirection:'row',justifyContent:'space-around',paddingVertical:15},banner:{backgroundColor:PINK,padding:19,borderRadius:16,marginBottom:12},card:{backgroundColor:theme.paper,padding:18,borderRadius:16,alignItems:'center',marginVertical:9,borderColor:theme.line,borderWidth:1},panel:{backgroundColor:theme.paper,padding:14,borderRadius:13,marginVertical:9,borderColor:theme.line,borderWidth:1},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',flexWrap:'wrap'},shop:{backgroundColor:theme.paper,padding:12,borderRadius:12,marginBottom:8,flexDirection:'row',alignItems:'center'},avatarChoice:{backgroundColor:theme.paper,padding:10,margin:5,borderRadius:10},hostSettingsShade:{flex:1,backgroundColor:theme.scrim,justifyContent:'flex-end'},hostSettingsPanel:{backgroundColor:theme.paper,padding:18,paddingBottom:34,borderTopLeftRadius:24,borderTopRightRadius:24},hostSettingsHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12,borderBottomColor:theme.line,borderBottomWidth:1,paddingBottom:5},room:{flex:1},miniRoom:{flex:1,backgroundColor:theme.paper,justifyContent:'center',padding:25,gap:18},videoBlank:{...StyleSheet.absoluteFillObject,backgroundColor:theme.paper,alignItems:'center',justifyContent:'center',padding:20},liveHeader:{paddingTop:49,paddingBottom:9,paddingHorizontal:11,flexDirection:'row',alignItems:'center',backgroundColor:theme.paper},tiny:{color:theme.secondary,fontSize:10,textAlign:'center',fontWeight:'600'},liveTag:{backgroundColor:PINK,borderRadius:17,padding:9},avatars:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingVertical:8,backgroundColor:theme.paper},guestAvatar:{width:59,height:58,borderRadius:13,borderWidth:1,borderColor:GOLD,backgroundColor:theme.paper,marginRight:8,alignItems:'center',justifyContent:'center'},videoControls:{flexDirection:'row',justifyContent:'center',marginTop:8},pip:{position:'absolute',bottom:205,right:12,width:142,borderRadius:13,borderWidth:2,borderColor:GOLD,backgroundColor:theme.paper,padding:5,alignItems:'center',zIndex:8},pipPreview:{height:112,width:'100%',backgroundColor:theme.paper,borderRadius:8,alignItems:'center',justifyContent:'center'},callPanel:{position:'absolute',top:175,left:12,right:12,backgroundColor:theme.paper,borderWidth:1,borderColor:GOLD,padding:15,borderRadius:15,alignItems:'center',zIndex:20},seatHeading:{color:GOLD,fontSize:18,fontWeight:'900',textAlign:'center',marginTop:20,marginBottom:18},seatGrid:{direction:'ltr',flexDirection:'row',justifyContent:'space-between',paddingHorizontal:9},seatItem:{width:'24%',alignItems:'center',marginBottom:11},throneCrown:{position:'absolute',top:-19,fontSize:25,color:GOLD},seatGem:{position:'absolute',bottom:-10,fontSize:14,color:theme.ink},seatRequest:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',backgroundColor:theme.paper,padding:8,marginHorizontal:12,marginBottom:5,borderRadius:12},actions:{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:9,marginBottom:5},bubble:{backgroundColor:theme.glass,borderRadius:10,padding:8,alignSelf:'flex-start',marginTop:4},composer:{flexDirection:'row',alignItems:'center',paddingHorizontal:10,paddingTop:8,paddingBottom:Platform.OS==='ios'?20:10,backgroundColor:theme.paper},composerGift:{width:43,height:43,borderRadius:22,backgroundColor:theme.sea,alignItems:'center',justifyContent:'center',marginRight:7},messageInput:{flex:1,minWidth:0,height:42,borderRadius:16,backgroundColor:theme.paper,color:theme.ink,paddingHorizontal:14,textAlign:'right',borderWidth:1,borderColor:theme.line},sendButton:{width:34,height:39,borderRadius:12,backgroundColor:theme.mint,justifyContent:'center',alignItems:'center',marginLeft:7},giftDrawer:{position:'absolute',bottom:Platform.OS==='ios'?78:63,left:8,right:8,height:260,padding:9,borderRadius:18,borderWidth:1,borderColor:theme.line,backgroundColor:theme.sea,zIndex:25,elevation:15},drawerHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:9},giftGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',paddingBottom:10},giftTile:{width:'19%',height:72,marginBottom:7,borderRadius:9,backgroundColor:theme.sea,alignItems:'center',justifyContent:'center',padding:2},giftName:{color:theme.ink,fontSize:9,fontWeight:'800',textAlign:'center'},giftCost:{color:GOLD,fontSize:9},fxOverlay:{...StyleSheet.absoluteFillObject,zIndex:100,elevation:100,alignItems:'center',justifyContent:'center'},fxCenter:{alignItems:'center',justifyContent:'center'},fxIcon:{fontSize:112,textAlign:'center'},fxSpark:{color:GOLD,fontSize:28,textAlign:'center',textShadowColor:'#fff5bb',textShadowRadius:10},fxFire:{fontSize:75,textAlign:'center'},wheel:{width:296,height:296,borderRadius:148,borderWidth:8,borderColor:GOLD,backgroundColor:theme.sea,alignSelf:'center',marginVertical:24,position:'relative'},slot:{position:'absolute',width:64,height:64,borderRadius:32,backgroundColor:theme.sea,borderWidth:2,borderColor:theme.line,alignItems:'center',justifyContent:'center'},slotLit:{backgroundColor:theme.sea,borderColor:theme.line,borderWidth:4},slotLabel:{fontSize:10,color:theme.secondary,fontWeight:'900'},wheelMiddle:{position:'absolute',left:99,top:99,width:82,height:82,borderRadius:41,backgroundColor:theme.sea,borderWidth:4,borderColor:GOLD,alignItems:'center',justifyContent:'center'}
});

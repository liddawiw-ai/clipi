Warning: truncated output (original token count: 64180)
Total output lines: 3394

import {useMicrophoneRecovery} from './room-microphone';
import {enforceAccountSuspension} from './account-suspension';
import AccountModeration from './AccountModeration';
import AndroidAppUpdate,{getAndroidUpdates} from './AndroidAppUpdate';
import {startVideoPreview} from './video-broadcast-startup.mjs';
import {ClipiSearch,ActivityList} from './DiscoveryScreens';
import {stopShortPlayback} from './short-playback.mjs';
import {communityPath} from './community-path.mjs';
import {createRoundClock} from './greedy-clock.mjs';
import {roomWheelFoods, trainingWheelFoods, trainingWheelAmounts, trainingWheelStartingBalance, trainingWheelTiming, trainingWheelRoundAt, roomWheelPayout, roomWheelPrizeBudget, selectRoomWheelResult, wheelLandingAngle, wheelSectorAngle} from './greedy-room-rules.mjs';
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
import {ShortVideoHome,ShortUpload} from './ShortVideoHome';
import ProfileShorts from './ProfileShorts';
import GiftMark from './GiftMark';
import GiftFX from './GiftMotion';
import {MusicPicker,MusicPlayback,musicSource} from './AndroidMusic';
import {theme} from './ClipiTheme';
import MicFace from './MicFace';
import GoldFrame from './GoldFrame';
import {useRegistrationAge} from './RegistrationAge';
import {Supervisors,LiveSupervision,useSupervisorAccess} from './Supervisors';
import OwnerDiamondRecharge from './OwnerDiamondRecharge';
import RechargeAgentAccess from './RechargeAgentAccess';
import RechargeAgents from './RechargeAgents';
import {HelpCenter} from './HelpCenter';
import {LoginCover,RoomStudio,BalanceCard} from './ClipiSurfaces';
import PremiumBenefits from './PremiumBenefits';
import ClipiCollection from './ClipiCollection';
import {GiftRecipients, RoomAction, RoomGiftSheet, RoomOption} from './RoomControls';
import {roomGiftRecipient} from './room-gift-recipient.mjs';
import {PolicySheet,PolicyModal} from './PolicySheet';
import RoomLiveChat from './RoomLiveChat';
import {liveCameraRule} from './RoomTermsNotice';
import {normalizeRoomNumber,AccountPhoto, AccountHub, ClipiDock, HubRows, HubScreen, RoomDiscovery} from './ClipiHub';
import {choosePhoto} from './photo';
import {Image} from 'react-native';
import {useRoomSession} from './useRoomSession';
import React,{useEffect,useRef,useState,useSyncExternalStore,useCallback} from 'react';
import {View,Text,TextInput,TouchableOpacity,ScrollView,StyleSheet,Alert,Animated,BackHandler,Keyboard,KeyboardAvoidingView,Platform,SafeAreaView,StatusBar,Dimensions,useWindowDimensions,Easing,Share,Modal,InteractionManager,Linking,PermissionsAndroid} from 'react-native';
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
    const {AudioPresets,ConnectionState,Track,createLocalVideoTrack}=require('livekit-client');
    roomMediaRuntime={...livekit,ConnectionState,Track,createLocalVideoTrack,voiceRoomOptions:{publishDefaults:{audioPreset:AudioPresets.speech,red:true}}};
  }
  return roomMediaRuntime;
}

const helpRoom=Object.freeze({id:'clipi-admin-help',type:'audio',status:'open',ownerUid:'',name:'غرفة أدمن كليبي',ownerName:'غرفة المساعدة الرسمية'});
const MEDIA_ENDPOINT=process.env.EXPO_PUBLIC_CLIPI_MEDIA_URL?.trim().replace(/\/+$/,'')||'https://clipi-mainnet.liddawiw.workers.dev';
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
const PLAY_STORE_TEST=Platform.OS==='android'&&Constants.expoConfig?.extra?.playStore===true;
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
const GIFTS=[["🌹","وردة حمراء",10,"rose","رومانسي"],["💙","وردة زرقاء",30,"rose","رومانسي"],["💖","قلب",50,"heart","رومانسي"],["🫶","قلب الأصابع",100,"heart","رومانسي"],["💋","قبلة",150,"kiss","رومانسي"],["💞","أحبك",200,"heart","رومانسي"],["💘","قفل الحب",80,"heart","رومانسي"],["👏","تصفيق",5,"clap","تفاعل"],["🍭","مصاص",100,"candy","تفاعل"],["🧊","برودة الصيف",105,"ice","تفاعل"],["🔥","نسر ناري",120,"phoenix","تفاعل"],["🎂","كيكة",100,"cake","تفاعل"],["🍰","كعكة ماكرون",150,"cake","تفاعل"],["🧸","دبدوب",300,"bear","تفاعل"],["🎁","صندوق الكنز",100,"treasure","تفاعل"],["💰","حقيبة ذهبية",500,"gold","تفاعل"],["🪄","صولجان",2000,"magic","فاخر"],["👑","تاج الجواهر",60,"crown","فاخر"],["👑","تاج ملكي",5000,"crown","فاخر"],["👑","التاج الأعلى",5000,"crown","فاخر"],["💍","خاتم",500,"ring","فاخر"],["🧚","مرافقة مدى الحياة",190000,"fairy","فاخر"],["🏰","قصر",10000,"castle","فاخر"],["🗼","صاروخ أعلى",10000,"rocket","فاخر"],["🛸","مركبة فضائية",3000,"spaceship","مركبات"],["🚁","مروحية الماس",9990,"helicopter","مركبات"],["✈️","الطائرات الماسية",19990,"plane","مركبات"],["🚀","هدية الصاروخ",100,"rocket","مركبات"],["🚀","صاروخ",2500,"rocket","مركبات"],["🏎️","سيارة سباق ذهبية",1000,"car","مركبات"],["🚙","سيارة لينكولن بيضاء",7000,"car","مركبات"],["🚘","رولز رويس الماسية",19990,"car","مركبات"],["🏎️","سيارة فاخرة",1000,"car","مركبات"],["🐉","تنين ذهبي",25000,"dragon","أسطوري"],["🦅","نسر",120,"phoenix","أسطوري"],["🤖","روبوت خارق",1000,"robot","أسطوري"],["🐈‍⬛","قطة تحت النجوم",500,"cat","أسطوري"],["🦆","بطة ساحرة",300,"duck","أسطوري"],["🐹","Capybara",1000,"animal","أسطوري"],["🎊","Happy",3000,"party","تفاعل"],["🎉","حفلة البخت",50000,"party","فاخر"],["🌸","أزهار الكرز",200,"flower","رومانسي"],["🌺","زهرة بيضاء",200,"flower","رومانسي"],["🍓","عصير فواكه",100,"fruit","تفاعل"],["🌵","نرقص سويا",300,"dance","تفاعل"],["🔫","مسدس الماء",1700,"water","تفاعل"],["💸","طابع الأموال",1350,"money","فاخر"],["🪙","نيزك",10,"meteor","تفاعل"],["🧑‍🚀","مسافر الفضاء",2000,"space","مركبات"],["🐑","غنم",2000,"animal","أسطوري"],["🏳️","علم",50,"flag","تفاعل"],["🍽️","طاولة الوجبات",50,"dinner","تفاعل"],["🎀","حزمة حمراء",100,"bundle","تفاعل"],["🧁","Pistachio",20,"candy","تفاعل"],["💐","باقة ورد",500,"flower","رومانسي"],["🧴","عطر",50,"perfume","رومانسي"],["🎸","سيجارة",50,"smoke","تفاعل"],["🪅","علم الوطن",50,"flag","تفاعل"],["🦋","فراشة لامعة",500,"butterfly","أسطوري"],["💎","نيرز",10,"gem","تفاعل"]];
// Decorative luck previews only: no paid stakes, prizes, points, wallet changes or cash value.
const GOODS=[['👑','👑 إطار فاخر',0,'frame'],['🏎️','🏎️ دخول سيارة فاخرة',0,'ride'],['🖼️','إطار فضي',250,'frame'],['💜','إطار بنفسجي',1200,'frame'],['👑','إطار أسطوري',5000,'frame'],['🚙','دخول بسيارة',1500,'ride'],['🏎️','دخول رياضي',4000,'ride'],['🚀','دخول بصاروخ',9000,'ride']];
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
    <Text style={[S.white,color===ORANGE&&!disabled&&S.orangeInk]}>{title}</Text>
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

function AuthField({label,placeholder=label,...input}){
  return <View style={{marginBottom:6}}>
    <Text style={[S.label,{color:theme.ink,textAlign:isRTL()?'right':'left'}]}>{label}</Text>
    <TextInput {...input} accessibilityLabel={label} placeholder={placeholder}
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

function Small({title,onPress,color=ORANGE,plain=false}){
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[S.small,S.compact,{backgroundColor:plain?'transparent':color}]}>
    <Text style={[S.white,color===ORANGE&&S.orangeInk]}>{title}</Text>
  </TouchableOpacity>;
}
function WindowControl({label,icon,onPress,style}){
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[S.roomMenuTrigger,style]}>
    <Text style={S.roomControlGlyph}>{icon}</Text>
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
  const landingAngle=wheelLandingAngle(winner,foods.length);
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
                {roomWheel&&!training?<RoomWheelFood index={i} size={foodSize*.52}/>:<Text style={S.gameFood}>{food[0]}</Text>}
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
  const idToken=await user.getIdToken();
  requireSameAccount();
  const response=await fetch(MEDIA_ENDPOINT+communityPath(path,body),{
    method:'POST',signal,
    headers:{Authorization:'Bearer '+idToken,'Content-Type':'application/json',
      ...(appCheckToken?{'X-Firebase-AppCheck':appCheckToken}:{})},
    body:JSON.stringify(body?.op?.startsWith('short')?{...body,includePhotos:true}:body),
  });
  const result=await (response.ok?response.json():response.json().catch(()=>({})));
  requireSameAccount();
  if(!response.ok)enforceAccountSuspension(result,user);
  if(!response.ok)throw Object.assign(new Error(appText(result.error)||appText('تعذّر الاتصال بالخدمة (')+response.status+')'),{status:response.status});
  return result;
}

class RoomFailureBoundary extends React.Component {
  state={failed:false,attempt:0};
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(error){console.warn('Clipi screen rendering failed',error?.message)}
  render(){
    if(this.state.failed)return <View style={S.panel}><Text style={S.white}>{appText("تعذّر تشغيل ")}{this.props.label}</Text>
      <Small title={appText("إعادة المحاولة")} onPress={()=>this.setState(({attempt})=>({attempt:attempt+1,failed:false}))}/>
      {this.props.onExit&&<Small title={appText("رجوع")} onPress={this.props.onExit}/>}</View>;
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

function RoomMicrophones({room,people=[],participants=[],lockedSlots=[],allMicsLocked,onSeat,toggleMic,micOn,gameSeats}){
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
    const micName=main?appText('المايك الرئيسي'):appText('المايك')+' '+slot;
    const live=participants.find(p=>p.identity===person?.uid);
    const press=showMenu=>onSeat({slot,person,anchor:seatRefs.current[slot],micName,showMenu,
      toggleMic,micOn});
    return <TouchableOpacity key={slot} ref={node=>{seatRefs.current[slot]=node}}
      testID={'room-mic-'+slot} accessibilityRole="button" accessibilityLabel={micName+(person?' · '+person.name:'')}
      style={compact?{alignItems:'center',width:54}:main?S.hostSeat:S.seatItem} disabled={!onSeat} onPress={()=>press(false)} onLongPress={()=>press(true)}>
      <MicFace compact={compact} main={main} person={person} host={!!person&&person.uid===room.ownerUid}
        locked={locked} speaking={!!live?.isMicrophoneEnabled&&!person?.muted}/>
      <Text numberOfLines={1} style={[!compact&&main?S.hostSeatName:S.tiny,S.micCaption,compact&&{fontSize:10}]}>{person?.name||(main?micName:slot)}</Text>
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
  return <>{renderMic(0)}<View style={S.seatGrid}>{Array.from({length:AUDIO_GUEST_SEATS},(_,i)=>renderMic(i+1))}</View></>;
}

async function androidVideoPermissions(){
  const {CAMERA,RECORD_AUDIO}=PermissionsAndroid.PERMISSIONS;
  const result=await PermissionsAndroid.requestMultiple([CAMERA,RECORD_AUDIO]);
  const granted=PermissionsAndroid.RESULTS.GRANTED;
  return {camera:result[CAMERA]===granted,mic:result[RECORD_AUDIO]===granted};
}

function BroadcastPreview({startup}){
  const track=useSyncExternalStore(startup.subscribe,startup.getSnapshot);
  if(!track)return null;
  const {VideoView}=loadRoomMediaRuntime();
  return <VideoView videoTrack={track} style={StyleSheet.absoluteFillObject}/>;
}

function OpeningRoomStage({room,onBack,error}){
  const audio=room.type==='audio';
    return <View testID="room-opening-stage" style={[S.room,{backgroundColor:audio?theme.canvas:theme.ink}]}>
      {audio&&<GoldFrame stage tone="audioRoom"/>}
      {room.startup&&<BroadcastPreview startup={room.startup}/>}
      <View style={S.roomTopRow}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('رجوع')} style={S.roomMenuTrigger} onPress={onBack}><Text style={[S.roomControlGlyph,!audio&&S.onVideo]}>✕</Text></TouchableOpacity>
        <Text numberOfLines={1} style={[S.roomName,!audio&&S.onVideo]}>{room.name}</Text>
      </View>
      {audio&&<RoomMicrophones room={room}/>}
      {(error||!audio)&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{error||appText('جارٍ الاتصال بالبث…')}</Text>}
    </View>;
}

function RoomMedia(props){
  const [runtime,setRuntime]=useState(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const {audio}=props;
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
    const task=audio||Platform.OS!=='android'?InteractionManager.runAfterInteractions(start):null;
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
    {runtime?<RoomFailureBoundary label={appText("الصوت والفيديو")}>
      <RoomMediaSession key={String(props.canPublish)+':'+String(props.mediaRevision)} {...props} runtime={runtime}/>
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
function RoomMediaSession({onGiftPacket,room,userId,canPublish,guestMedia,audio,blocked,guests,runtime,session,onSeat,lockedSlots,allMicsLocked,people,initialMedia,speakerMuted,onMediaControls,gameSeats,pkHost}){
  const {LiveKitRoom,voiceRoomOptions}=runtime;
  const [credentials,setCredentials]=useState(()=>initialMedia?.canPublish===canPublish?initialMedia:null);
  const firstToken=useRef(credentials);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!MEDIA_CONFIGURED)return;
    if(firstToken.current&&attempt===0){firstToken.current=null;return}
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),12000);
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
  useEffect(()=>{setError('');},[canPublish]);

  const seats=audio?<RoomMicrophones {...{room,people,lockedSlots,allMicsLocked,onSeat,gameSeats}}/>:null;
  if(error)return <>{seats}<View style={mediaStyles.notice}><Text style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{appText(error)}</Text><Small title={appText("إعادة الاتصال")} onPress={()=>{setCredentials(null);setError('');setAttempt(v=>v+1)}}/></View></>;
  if(!credentials||credentials.canPublish!==canPublish)return seats;

  return <LiveKitRoom serverUrl={credentials.serverUrl} token={credentials.token} connect audio={false} video={false}
    options={audio&&Platform.OS==='android'?voiceRoomOptions:undefined}
    onError={()=>setError(appText('تعذر الاتصال بالبث'))}
    onDisconnected={()=>setError(appText('انقطع اتصال البث'))}>
    <ConnectedMedia onGiftPacket={onGiftPacket} gameSeats={gameSeats} onMediaControls={onMediaControls} runtime={runtime} room={room} guestMedia={guestMedia} canPublish={canPublish} audio={audio} blocked={blocked} guests={guests} people={people} lockedSlots={lockedSlots} allMicsLocked={allMicsLocked} onSeat={onSeat} speakerMuted={speakerMuted} pkHost={pkHost}/>
  </LiveKitRoom>;
}

function ConnectedMedia({onGiftPacket,onMediaControls,room,canPublish,guestMedia,audio,blocked,guests,runtime,session,onSeat,lockedSlots,allMicsLocked,people,speakerMuted,gameSeats,pkHost}){
  const {useDataChannel,VideoTrack,isTrackReference,useConnectionState,useLocalParticipant,useParticipants,useTracks,ConnectionState,Track}=runtime;
  useDataChannel('clipi.gift',onGiftPacket);
  const state=useConnectionState();
  const {localParticipant,isMicrophoneEnabled,isCameraEnabled}=useLocalParticipant();
  const localSeat=people.find(p=>p.uid===localParticipant?.identity);
  const micAllowed=!localSeat?.muted&&!localSeat?.videoMicLocked;
  const cameraAllowed=!localSeat?.videoCameraLocked;
  const [microphoneReady,retryMicrophone]=useMicrophoneRecovery({
    participant:localParticipant,source:Track.Source.Microphone,
    enabled:canPublish&&micAllowed&&isMicrophoneEnabled&&state===ConnectionState.Connected
  });
  const tracks=useTracks([Track.Source.Camera],{onlySubscribed:true});
  const participants=useParticipants();
  useEffect(()=>{
    for(const participant of participants){
      if(participant===localParticipant||typeof participant.setVolume!=='function')continue;
      const volume=speakerMuted||blocked.includes(participant.identity)?0:1;
      participant.setVolume(volume);
      participant.setVolume(volume,Track.Source.ScreenShareAudio);
    }
  },[participants,localParticipant,speakerMuted,blocked,Track]);
  const guestCamera=tracks.find(track=>Object.prototype.hasOwnProperty.call(guests,track.participant.identity)&&!blocked.includes(track.participant.identity)
    &&!people.some(person=>person.uid===track.participant.identity&&person.videoCameraLocked)&&isTrackReference(track));
  const camera=tracks.find(track=>track.participant.identity===room.ownerUid&&isTrackReference(track));
  const hostBlocked=blocked.includes(room.ownerUid);
  const showingHost=!!camera&&!hostBlocked&&(!pkHost||!camera.publication.isMuted);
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
    if(startup){
      const startMic=async()=>{
        if(!micAllowed)return;
        if(!(await startup.permissions).mic)throw Error('Microphone permission denied');
        if(active)await localParticipant.setMicrophoneEnabled(true);
      };
      const startCamera=async()=>{
        if(!cameraAllowed){startup.close();return;}
        if(!(await startup.permissions).camera)throw Error('Camera permission denied');
        await startup.ready;
        if(!active)return;
        const preview=startup.getSnapshot();
        if(!preview){await localParticipant.setCameraEnabled(true,{facingMode:'user'});return;}
        try{
          await localParticipant.publishTrack(preview,{source:Track.Source.Camera});
          startup.close({published:true});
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
      const wantsMic=micAllowed&&(!guestMedia||guestMedia.mic);
      const wantsCamera=!audio&&cameraAllowed&&(!guestMedia||guestMedia.camera);
      let permissions={mic:true,camera:true};
      if(Platform.OS==='android'&&wantsMic&&wantsCamera){
        try{permissions=await androidVideoPermissions();}
        catch{permissions={mic:false,camera:false};}
      }
      if(!active)return;
      const results=await Promise.allSettled([
        wantsMic&&permissions.mic?localParticipant.setMicrophoneEnabled(true):null,
        wantsCamera&&permissions.camera?localParticipant.setCameraEnabled(true,{facingMode:'user'}):null
      ]);
      const failed=(wantsMic&&!permissions.mic)||(wantsCamera&&!permissions.camera)||
        results.some(result=>result.status==='rejected');
      if(active&&failed)setDeviceIssue(appText(audio?'تحقق من أذونات الميكروفون.':'تحقق من أذونات الكاميرا والميكروفون.'));
    })().finally(()=>{
      pending.current=false;
      setBusy(false);
    });
    return()=>{active=false;};
  },[canPublish,state,audio,localParticipant,room.startup,Track]);
  async function toggle(source, enabled){
    if(state!==ConnectionState.Connected||pending.current||(source==='camera'?!cameraAllowed:!micAllowed))return;
    if(source==='microphone'&&enabled!==false&&isMicrophoneEnabled&&!microphoneReady){await retryMicrophone();return;}
    pending.current=true;
    setBusy(true);
    setDeviceIssue('');
    try{
      if(source==='camera')await localParticipant.setCameraEnabled(!isCameraEnabled);
      else await localParticipant.setMicrophoneEnabled(enabled??!isMicrophoneEnabled);
    }catch{
      Alert.alert(appText('تعذر تشغيل الوسائط'),appText('تحقق من أذونات الكاميرا والميكروفون.'));
    }finally{
      pending.current=false;
      setBusy(false);
    }
  }
  const facing=useRef('user');
  useEffect(()=>{
    if(state!==ConnectionState.Connected||!localParticipant)return;
    if(!cameraAllowed&&isCameraEnabled)void localParticipant.setCameraEnabled(false).catch(()=>{});
    if(localSeat?.videoMicLocked&&isMicrophoneEnabled)void localParticipant.setMicrophoneEnabled(false).catch(()=>{});
  },[cameraAllowed,localSeat?.videoMicLocked,isCameraEnabled,isMicrophoneEnabled,state,localParticipant,ConnectionState.Connected]);
  async function switchCamera(){
    if(pending.current||!canPublish||!isCameraEnabled)return;
    const track=localParticipant.getTrackPublication(Track.Source.Camera)?.track;
    if(!track?.restartTrack)return Alert.alert(appText('تعذّر تبديل الكاميرا'));
    pending.current=true;setBusy(true);
    try{
      const current=track.mediaStreamTrack?.getSettings?.().facingMode||facing.current;
      const next=current==='user'?'environment':'user';
      await track.restartTrack({facingMode:{exact:next}});
      facing.current=next;
    }catch{Alert.alert(appText('تعذّر تبديل الكاميرا'))}
    finally{pending.current=false;setBusy(false)}
  }
  const canControl=canPublish&&state===ConnectionState.Connected;
  const actions=useRef(null);
  actions.current={mic:()=>toggle('microphone'),camera:()=>toggle('camera'),flip:switchCamera};
  useEffect(()=>{
    if(!canControl)return;
    onMediaControls({micOn:microphoneReady,cameraOn:isCameraEnabled,busy,
      mic:()=>actions.current.mic(),camera:()=>actions.current.camera(),flip:()=>actions.current.flip()});
    return ()=>onMediaControls(null);
  },[onMediaControls,canControl,microphoneReady,isCameraEnabled,busy]);
  return <>
    {!audio&&!showingHost&&state!==ConnectionState.Connected&&<Text accessibilityLiveRegion="polite"
      style={[mediaStyles.status,mediaStyles.videoStatus]}>{appText('جارٍ الاتصال بالبث…')}</Text>}
    {!audio&&showingHost&&<VideoTrack trackRef={camera} style={StyleSheet.absoluteFillObject}/>}
    {!audio&&!pkHost&&guestCamera&&<View pointerEvents="none" style={mediaStyles.guest}><VideoTrack trackRef={guestCamera} style={StyleSheet.absoluteFillObject}/></View>}
    {audio?<RoomMicrophones {...{room,people,participants,lockedSlots,allMicsLocked,onSeat,gameSeats}} micOn={microphoneReady} toggleMic={()=>toggle('microphone')}/>:
      state===ConnectionState.Connected&&(!room.startup||!busy)&&(pkHost
        ?!showingHost&&<PkCameraOff name={pkHost.name} avatar={hostBlocked?null:pkHost.avatar}/>
        :!camera&&<Text style={[mediaStyles.status,mediaStyles.videoStatus]}>{appText("كاميرا المضيف مغلقة")}</Text>)}
    {!!deviceIssue&&<Text accessibilityLiveRegion="polite" style={[mediaStyles.status,!audio&&mediaStyles.videoStatus]}>{deviceIssue}</Text>}
  </>;
}

const mediaStyles=StyleSheet.create({
  status:{textAlign:'center',color:theme.ink,padding:10},
  videoStatus:{marginTop:140,color:'#FFF',textShadowColor:'#10241D',textShadowOffset:{width:0,height:1},textShadowRadius:3},
  notice:{alignItems:'center'},
  requests:{maxHeight:110,backgroundColor:theme.paper},
  guest:{position:'absolute',end:12,bottom:185,width:116,maxWidth:'29%',aspectRatio:116/150,zIndex:2,overflow:'hidden',borderRadius:12,borderWidth:2,borderColor:GOLD},
});

const RoomHeader=Platform.OS==='ios'?SafeAreaView:View;

function Room({room,helpCoverImage,onHelpCoverChange,inviteFriends,locale,onHostProfile,userId,username,avatar,equipped,diamonds,onBet,onCredit,onExit,onMinimize,onWallet,onShop,minimized}){
  useEffect(()=>()=>room.startup?.close(),[room.startup]);
  const [gamePanel,setGamePanel]=useState(null);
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
  const [pin,setPin]=useState('');
  const giftNonces=useRef(new Map()),giftSending=useRef(false);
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
  const [pkOpen,setPkOpen]=useState(false);
  const [roomMenu,setRoomMenu]=useState(null);
  const [closingRoom,setClosingRoom]=useState(false);
  const [speakerMuted,setSpeakerMuted]=useState(false);
  const [mediaControls,setMediaControls]=useState(null);
  const [giftNotice,setGiftNotice]=useState('');
  const [giftIssue,setGiftIssue]=useState('');
  const [giftOpen,setGiftOpen]=useState(false),[keyboardOn,setKeyboardOn]=useState(false);
  const roomRef=firestore().collection('rooms').doc(room.id);
  const [legacyChat,setLegacyChat]=useState([]);
  const [policyOrigin,setPolicyOrigin]=useState(null);
  const [roomMusicOpen,setRoomMusicOpen]=useState(false);
  function openRoomPolicy(page){
    setPolicyOrigin(roomMenu==='settings'?'settings':null);
    setRoomMenu(page);
  }
  const [stagePanelVisible,setStagePanelVisible]=useState(false),[blocked,setBlocked]=useState([]);
  const sendingRef=useRef(false),roomClosedRef=useRef(false),exitHandledRef=useRef(false),closingByHostRef=useRef(false);
  function exitRoomOnce(){if(!exitHandledRef.current){exitHandledRef.current=true;onExit()}}
  const [effects,setEffects]=useState([]);
  const eventCursor=useRef({});
  const played=useRef(new Set());
  function showGift(eventKey,gift){
    if(!gift||played.current.has(eventKey))return;
    played.current.add(eventKey);
    if(played.current.size>256)played.current.delete(played.current.values().next().value);
    if(!minimized)setEffects(queue=>[...queue,{key:eventKey,gift}]);
  }
  const handleGiftPacket=useRef(null);
  handleGiftPacket.current=({payload,from})=>{
    if(from||!payload||payload.length>2048)return;
    try{
      const event=JSON.parse(decodeURIComponent(Array.from(payload,byte=>'%'+byte.toString(16).padStart(2,'0')).join('')));
      if(typeof event.sender!=='string'||typeof event.nonce!=='string'||(event.trial===true&&!ANDROID_TRIAL_DIAMONDS))return;
      showGift(event.sender+'|'+event.nonce,GIFTS.find(gift=>gift[1]===event.gift));
    }catch{}
  };
  const onGiftPacket=useCallback(packet=>handleGiftPacket.current(packet),[]);
  const fx=effects[0];
  function finishGift(){setEffects(queue=>queue.slice(1))}
  const entrance=useRoomEntrances(minimized,blocked);
  const membership=useRoomSession(room.id,isHost?(room.ownerName||username):username,equipped,entrance.add,reason=>{if(closingByHostRef.current){exitRoomOnce();return;}if(exitHandledRef.current)return;Alert.alert(appText('الغرفة'),uiError(reason));exitRoomOnce()},avatar,isHost?room.initialGame:null,minimized,ANDROID_TRIAL_DIAMONDS,Platform.OS==='android'&&!audio);
  const audioTable=membership.state?.audioTable,roomGame=audioTable?.kind;
  const gameFinished=audioTable?.game?.winner!=null;
  const tableVisible=audio&&!!roomGame&&!minimized&&!keyboardOn;
  const [showGameMics,setShowGameMics]=useState(false);
  const pk=useActivePk(membership.state?.pk);
  const pkSplit=!!pk&&!audio&&!minimized;
  const pkRequests=membership.state?.pkInvitationCount??0;
  const closePkPanel=useCallback(()=>setPkOpen(false),[]);
  useEffect(()=>{
    if(minimized||keyboardOn)closePkPanel();
  },[minimized,keyboardOn,closePkPanel]);
  const pkVideoHeight=roomHeight?Math.round(roomHeight*.54):250;
  useEffect(()=>{
    for(const field of ['giftEvents','paidGiftEvents']){
      const events=membership.state?.[field];
      if(!Array.isArray(events))continue;
      const previous=eventCursor.current[field];
      for(const event of events){
        if(previous!=null&&event.id>previous){
          showGift(event.sender+'|'+event.nonce,GIFTS.find(gift=>gift[1]===event.gift));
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
  const seatedKey=audio?JSON.stringify(roster.filter(person=>person.uid!==room.ownerUid&&
    audioSlot(person,room.ownerUid)!==null&&!blocked.includes(person.uid)).map(person=>person.uid).sort()):'[]';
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
  const videoCanPublish=isHost?(self?.seat??0)>=0:isGuest;
  const audioCanPublish=onStage&&!self?.muted;
  useStartInvites(!!(inviteFriends&&isHost&&(mediaControls?.micOn||mediaControls?.cameraOn)),membership.act);
  const micFree=membership.state?.micFree===true;
  const micModeKnown=typeof membership.state?.micFree==='boolean';
  const canApprove=isHost||membership.state?.roomAdmin||membership.state?.appStaff;
  const canEditCover=isHost||(officialHelp&&membership.state?.appStaff);
  const canModerate=uid=>uid===room.ownerUid?!!membership.state?.appStaff:canApprove;
  const canManageRoomPresence=person=>!person.removalProtected&&canModerate(person.uid);
  const activeVideoGuest=!audio&&people.find(person=>person.uid!==room.ownerUid&&person.seat>0);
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
    if(!person||audio||!canApprove)return [];
    const uid=person.uid;
    return [
      {text:appText(person.videoCameraLocked?'السماح بكاميرا الضيف':'إيقاف كاميرا الضيف'),onPress:()=>act('videoGuestControl',{uid,source:'camera',locked:!person.videoCameraLocked})},
      {text:appText(person.videoMicLocked?'السماح بميكروفون الضيف':'كتم ميكروفون الضيف'),onPress:()=>act('videoGuestControl',{uid,source:'mic',locked:!person.videoMicLocked})},
      ...(!person.removalProtected?[{text:appText('إنهاء اتصال الضيف'),onPress:()=>Alert.alert(appText('إنهاء اتصال الضيف'),appText('سيبقى الضيف في البث كمشاهد.'),[
        {text:appText('إلغاء'),style:'cancel'},{text:appText('إنهاء اتصال الضيف'),style:'destructive',onPress:()=>act('videoGuestEnd',{uid})}
      ])}]:[])
    ];
  }
  const broadcast=broadcastWords(locale);
  const requests=people.filter(p=>p.waiting&&!blocked.includes(p.uid));
  const showStageRequests=canApprove&&stagePanelVisible&&!keyboardOn&&(audio||requests.length>0);
  useEffect(()=>{
    if(!audio&&(!canApprove||requests.length===0))setStagePanelVisible(false);
  },[audio,canApprove,requests.length]);
  const requested=self?.waiting;
  const act=(op,extra)=>membership.act(op,extra).catch(e=>Alert.alert(appText('الغرفة'),uiError(e)));
  const [seatMenu,setSeatMenu]=useState(null);
  const roomSurface=useRef(null);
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
    setGiftIssue('');
    setGiftNotice('');
    setGiftTarget(uid&&(uid!==userId||allowSelfGift)?uid:null);
  }
  function openGifts(uid){
    if(giftSending.current)return;
    Keyboard.dismiss();
    closePkPanel();
    selectGiftRecipient(uid);
    setGiftOpen(true);
  }
  const giftPeople=people.filter(person=>!blocked.includes(person.uid))
    .map(person=>person.uid===userId?{...person,avatar}:person)
    .sort((a,b)=>Number(b.uid===room.ownerUid)-Number(a.uid===room.ownerUid));
  const selectedPerson=roomGiftRecipient(giftPeople,{ownerUid:room.ownerUid,userId,targetUid:giftTarget,allowSelf:allowSelfGift,defaultToSelf:allowSelfGift&&(trialGift||!!pk),
    selfRecipient:membership.state?{uid:userId,name:username,avatar}:null});
  const recipientUid=selectedPerson?.uid;
  const recipientReady=giftOpen&&!minimized&&!!selectedPerson&&(recipientUid!==userId||allowSelfGift);
  useEffect(()=>{
    if(!giftNotice)return;
    const timer=setTimeout(()=>setGiftNotice(''),6500);
    return ()=>clearTimeout(timer);
  },[giftNotice]);
  async function sendRoomGift(gift){
    if(giftSending.current)return;
    if(roomClosedRef.current){setGiftIssue("الغرفة مغلقة");return}
    if(!recipientReady){
      setGiftIssue(appText(giftTarget?'المستلم غير متاح':'اختر مستلمًا للهدية'));
      return;
    }
    setGiftIssue('');
    const key=JSON.stringify([room.id,giftSource,recipientUid,gift[1],gift[2]]);
    giftSending.current=true;
    try{
      const nonce=giftNonces.current.get(key)??Crypto.randomUUID();
      giftNonces.current.set(key,nonce);
      const receipt=trialGift
        ?await membership.act('phoneTrialGift',{recipient:recipientUid,nonce,gift:gift[1],cost:gift[2]})
        :await membership.act('paidGift',{recipient:recipientUid,nonce,gift:gift[1],cost:gift[2]});
      if(receipt?.nonce!==nonce||((receipt.trial===true)!==trialGift)||receipt.recipient!==recipientUid||receipt.diamonds!==gift[2]||receipt.gift!==gift[1]){
        throw Error(appText("تعذّر تأكيد الهدية. أعد المحاولة."));
      }
      giftNonces.current.delete(key);
      setGiftOpen(false);
      setGiftNotice("أُضيفت الهدية إلى هدف"+' '+selectedPerson.name+' · '+fmt(receipt.diamonds)+' 💎');
      showGift(userId+'|'+nonce,gift);
    }catch(error){
      setGiftIssue(uiError(error));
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
      <MicFace compact person={person} host={person.uid===room.ownerUid} speaking={local&&mediaControls?.micOn&&!person.muted}/>
      <Text numberOfLines={1} style={{maxWidth:74,color:'#fff',fontSize:11,textAlign:'center'}}>{person.name}</Text>
      {secured!=null&&<Text style={{color:'#f5d693',fontSize:9}}>{secured}/4</Text>}
      {(person.muted||local&&mediaControls?.micOn===false)&&<Text accessibilityLabel={appText('الميكروفون مكتوم')} style={{fontSize:9,position:'absolute',top:13,right:0}}>🔇</Text>}
    </TouchableOpacity>;
  }
  function requestGameMic(){
    const slot=Array.from({length:8},(_,i)=>i+1).find(n=>!membership.state.lockedSlots?.includes(n)&&!people.some(p=>audioSlot(p,room.ownerUid)===n));
    if(!slot){Alert.alert(appText('لا يوجد مقعد متاح'));return;}
    if(canApprove||(micFree&&!membership.state.locked))moveToMic(slo…24180 tokens truncated…k=()=>{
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
  function header(title,onBack=back){return <View style={S.header}><TouchableOpacity accessibilityRole="button" onPress={onBack}><Text style={S.white}>{appText("❮ رجوع")}</Text></TouchableOpacity><Text style={S.headerTitle}>{title}</Text>{page!=='wallet'&&page!=='earningsWallet'&&<TouchableOpacity onPress={()=>go('wallet')}><Text style={S.gold}>{funded?'💎 '+fmt(funded.diamonds):appText('المحفظة')}</Text></TouchableOpacity>}</View>}
  function nav(){
    const items=[
      {id:'home',icon:'⌂',label:appText('الرئيسية')},
      {id:'rooms',icon:'◫',label:appText('الغرف')},
      {id:'create',icon:'+',label:appText('رفع فيديو')},
      {id:'inbox',icon:'✉',label:appText('الرسائل')},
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
  const shortPlayerProps={onAuthor:openShortAccount,translate:appText,liveRooms:rooms.filter(r=>!blockedUsers.includes(r.ownerUid)),onVisitLive:async room=>{
    const uid=user?.uid;
    if(!uid)return;
    if(activeRoom?.id===room.id){setMini(false);return}
    if(activeRoom?.ownerUid===uid){Alert.alert(appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'));return}
    if(room.id===helpRoom.id){enterRoom(helpRoom);return;}
    try{
      const snap=await firestore().collection('rooms').doc(room.id).get();
      if(auth().currentUser?.uid!==uid)return;
      if(!snap.exists||snap.data()?.status!=='open'){Alert.alert(appText('انتهى البث'));return}
      enterRoom({...snap.data(),id:room.id});
    }catch(e){Alert.alert(appText('تعذر الاتصال'),uiError(e))}
  },
    onHiddenClip:id=>setInitialShort(current=>current===id?null:current),
    followRevision,onFollowChange,followLabels:menu,
    viewer:{uid:user?.uid,name:name||user?.displayName||'مستخدم كليبي',avatar},
    playable:!activeRoom&&!uploadOpen,gifts:GIFTS,onWallet:()=>go('wallet'),onShop:()=>go('diamondShop'),
    onReport:(id,comment=null)=>{setReportComment(comment);setInitialShort(id);go('reportShort');}
  };
  const myProfile=<View style={S.card}><AccountPhoto avatar={avatar} onPress={pickAccountPhoto} label={appText("اختيار صورة من الاستوديو")}/><Text style={S.title}>{name||user?.displayName||appText('مستخدم')} {ownerDemo?'👑':''}</Text><CopyableId id={visibleNumber?.number} style={S.gold}>{appText('معرّف الحساب')} · {visibleNumber?.number||'…'}</CopyableId>{SHOW_UNRELEASED_DEMOS&&<Text style={S.big}>💎 {fmt(total)}</Text>}<Text style={S.white}>{appText(equipped.frame)}</Text><Text style={S.white}>{appText(equipped.ride)}</Text>{SHOW_UNRELEASED_DEMOS&&<Text style={S.muted}>{appText("دعم تجريبي تم إرساله: ")}{fmt(spent)}{appText(" ماسة")}</Text>}</View>;

  const languageButton=<View style={{paddingTop:loginLanguages?languageSpace:0}}>
    <TouchableOpacity ref={languageField} accessibilityRole="button" accessibilityLabel={menu.changeLanguage} accessibilityState={{expanded:loginLanguages}}
    onPress={()=>{Keyboard.dismiss();setLanguageSpace(0);setLoginLanguages(true)}} style={S.languageButton}>
    <Text style={S.languageFocus}>{menu.changeLanguage} · {menu.languageName}  ⌃</Text>
    </TouchableOpacity></View>;
  function renderPage(){
    if(openingRoom&&user)return <OpeningRoomStage room={openingRoom} onBack={leaveOpeningRoom} error={openingRoom.error}/>;
  if(registrationAge.form)return registrationAge.form;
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
    return <HubScreen scrollable={false} title={peer?.name||appText('الرسائل')} action={{label:menu.back,onPress:back}} dock={nav()}>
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
      {authError?<Text style={{color:theme.danger}}>{uiError(authError)}</Text>:null}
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
  if(page==='home')return <RoomFailureBoundary key={user?.uid} label={appText('الفيديوهات')}><ShortVideoHome onSearch={()=>{searchMemory.current={};go('clipiSearch');}} roomLabels={menu} {...shortPlayerProps} canDeleteAsAppOwner={Platform.OS==='android'&&supervision?.manage===true} dock={nav()} initialId={initialShort} request={mediaRequest} endpoint={MEDIA_ENDPOINT}
    onRooms={kind=>{setDiscoveryFilter(kind);setRoomSearch('');go('rooms');}}/></RoomFailureBoundary>;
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
    </HubScreen>;
  }
  if(page==='create')return <RoomStudio hostField={hostField} name={roomName} setName={setRoomName} kind={roomType} setKind={setRoomType} onStart={()=>createRoom(roomType,roomName)} onClose={back} busy={busy} copy={{close:"رجوع",title:appText("إنشاء غرفة"),name:"اسم الغرفة",mode:"نوع الغرفة",audio:"🎙 صوت",video:"📹 فيديو",start:"فتح الغرفة",note:appText("الغرفة عامة للمستخدمين المسجلين.")}}/>;
  if(page==='wallet'){
   const renderWallet=(balance,error,refresh)=>layout(appText('محفظة كليبي'),<>
    {SHOW_UNRELEASED_DEMOS&&<TrialWallet key={user.uid} request={mediaRequest} nonce={Crypto.randomUUID} gifts={GIFTS} Game={GlobalGreedyPreview}/>}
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

  if(['vipBenefits','premiumBenefits','royalPreviews'].includes(page)){
    const vip=page==='vipBenefits',catalogOnly=page==='royalPreviews';
    const title=appText(catalogOnly?'معاينة المقتنيات ومؤثرات الدخول':vip?'العضوية الملكية':'خدمات كليبي');
    return layout(title,<PremiumBenefits key={user.uid+'|'+page} request={mediaRequest} name={name||user.displayName}
      avatar={avatar} locale={locale} vip={vip} catalogOnly={catalogOnly} onAppearanceChange={onFollowChange}/>,back);
  }
  if(['store','inventory','premiumNumbers'].includes(page))return <HubScreen title={appText(page==='premiumNumbers'?'أرقام مميزة':page==='inventory'?'حقيبتي':'المتجر')} action={{label:appText("رجوع"),onPress:back}} dock={nav()}>
    <HubRows items={[
      {label:appText(page==='inventory'?'المتجر':'حقيبتي'),onPress:()=>go(page==='inventory'?'store':'inventory')},
      {label:appText('معاينة المقتنيات ومؤثرات الدخول'),onPress:()=>go('royalPreviews')},
    ]}/>
    <ClipiCollection key={page} initialTab={page==='premiumNumbers'?'numbers':undefined} inventoryOnly={page==='inventory'} copy={{store:"المتجر",frame:"إطارات",ride:"مؤثرات الدخول",numbers:"أرقام مميزة",owned:"مقتنياتي",buy:"شراء",equip:"تفعيل",remove:"إزالة",retry:"إعادة تحميل الأرقام",translate:appText}}
      goods={GOODS} identity={visibleNumber} inventory={inventory} equipped={equipped} error={numberError}
      onEntranceStyle={entryStyle=>setEquipped(v=>({...v,entryStyle}))} onNumber={numberAction} onCustomNumber={Platform.OS==='android'?numbers:undefined} onBuy={buyGood} onEquip={g=>setEquipped(v=>({...v,...(g[3]==='ride'?{entryStyle:0}:{}),[g[3]]:v[g[3]]===g[1]?'':g[1]}))}/>
  </HubScreen>;
  if(page==='gifts')return layout(appText('الهدايا'),<><Text style={S.muted}>{appText("الهدايا تُرسل من داخل غرفة صوت أو فيديو")}</Text><View style={S.giftGrid}>{GIFTS.map((g,i)=><View key={i} style={S.giftTile}><GiftMark gift={g} size={22}/><Text style={S.giftName}>{g[1]}</Text><Text style={S.giftCost}>{g[2]} 💎</Text></View>)}</View><Btn title={appText("استعراض الغرف")} onPress={()=>go('rooms')}/></>);
  const canModerateAccounts=Platform.OS==='android'&&!!(supervision?.manage||supervision?.supervise);
  if(canModerateAccounts&&(page==='accountModeration'||(page==='profileModeration'&&shortAuthor)))
    return <HubScreen title={appText('إدارة حسابات كليبي')} action={{label:menu.back,onPress:back}} dock={nav()}>
      <AccountModeration key={page==='profileModeration'?shortAuthor.uid:'directory'} target={page==='profileModeration'?shortAuthor:null}
        request={supportRequest} newId={Crypto.randomUUID}
        onPhotoRemoved={uid=>setShortAuthor(current=>current?.uid===uid?{...current,avatar:'👤'}:current)}/>
    </HubScreen>;
  if(page==='shortAuthor' && shortAuthor)return <HubScreen scrollable={false} title={shortAuthor.name} action={{label:appText('رجوع'),onPress:backFromPerson}} dock={nav()}>
    <ProfileShorts header={<><AccountHub socialProfile={socialProfile(shortAuthor.uid)} name={shortAuthor.name} avatar={shortAuthor.avatar} copy={menu} photoLabel={shortAuthor.name}/>
      {Platform.OS==='android'&&<ProfileCommunity key={shortAuthor.uid} page="profileShowcase" request={supportRequest} uid={user.uid} owner={shortAuthor.uid}/>}
      {canModerateAccounts&&shortAuthor.uid!==user.uid&&<HubRows items={[{label:appText('إدارة الحساب'),onPress:()=>go('profileModeration')}]}/>}</>} playerProps={shortPlayerProps} key={user.uid+'|'+shortAuthor.uid} request={mediaRequest} endpoint={MEDIA_ENDPOINT} authorUid={shortAuthor.uid}/>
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
  if(page==='profileClips')return <HubScreen scrollable={false} title={appText('المقاطع المنشورة')}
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
    {page==='profileMessageSettings'&&<HubRows items={[{label:appText('الرسائل'),onPress:()=>go('inbox')}]}/>}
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
      avatar={avatar} number={visibleNumber?.number||supervision?.number} socialProfile={socialProfile(user.uid)} copy={menu}/>
    <RoomFailureBoundary key={user.uid} label={appText('الشارات')}>
      <ProfileCommunity page="profileShowcase" request={supportRequest} uid={user.uid}/>
    </RoomFailureBoundary>
    <HubRows items={[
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
    <HubRows items={Object.entries(accountLabels).map(([code,labels])=>({
      label:(code===locale?'✓ ':'')+labels.languageName,onPress:()=>selectLanguage(code)
    }))}/>
  </HubScreen>;
  if(page==='accountSettings'||page==='supervisors'){
    return <HubScreen title={menu.settings} action={{label:menu.back,onPress:back}} dock={nav()}>

      <HubRows items={[
        ...(supervision?.manage||supervision?.supervise?[{label:appText(supervision.manage?'تعيين مشرفين':'بلاغات الإشراف')+(supervision.unread?' · '+supervision.unread:''),onPress:()=>go('supervisors')}]:[]),
        ...(canModerateAccounts?[{label:appText('إدارة حسابات كليبي'),onPress:()=>go('accountModeration')}]:[]),
        ...(supervision?.failed?[{label:appText('تحديث صلاحيات الحساب'),onPress:retryAccess}]:[]),
        {label:menu.edit,onPress:openOwnProfileEdit},
        {label:menu.changeLanguage,onPress:()=>go('accountLanguage')},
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
  const content=<View style={{flex:1}}><StatusBar barStyle={captureVisible?'light-content':'dark-content'} backgroundColor={captureVisible?'#101415':theme.canvas}/>
    <View style={[{flex:1},captureVisible&&{opacity:0}]} pointerEvents={captureVisible?'none':'auto'}
      importantForAccessibility={captureVisible?'no-hide-descendants':'auto'} accessibilityElementsHidden={captureVisible}>
      {renderPage()}
      {loginLanguages&&(page==='login'||page==='verify')&&<LoginLanguageSheet locale={locale} menu={menu} fieldRef={languageField} space={languageSpace} setSpace={setLanguageSpace}
        onClose={()=>setLoginLanguages(false)} onSelect={selectLanguage}/>}
      <PolicyModal page={policy} endpoint={MEDIA_ENDPOINT} onClose={()=>setPolicy(null)}/>
      {activeRoom?.id&&user?.uid&&<View style={mini?{position:'absolute',width:1,height:1,overflow:'hidden',opacity:0,pointerEvents:'none'}:StyleSheet.absoluteFillObject}><RoomFailureBoundary key={activeRoom.id} label={appText("الغرفة")} onExit={()=>{setActiveRoom(null);setMini(false)}}><Room key={activeRoom.id} helpCoverImage={helpCoverImage} onHelpCoverChange={setHelpCover} inviteFriends={inviteRoomId===activeRoom.id} room={activeRoom} onHostProfile={openHostProfile} locale={locale} userId={user.uid} username={name||'مستخدم'} avatar={avatar} equipped={equipped} diamonds={available} onShop={()=>{setMini(true);go('diamondShop')}} onWallet={()=>{setMini(true);go('wallet')}} onBet={spend}
        onCredit={prize=>{if(auth().currentUser?.uid===user.uid)setBalance({...walletRef.current,welcome:walletRef.current.welcome+prize});}} minimized={mini} onMinimize={()=>setMini(true)} onExit={()=>{setActiveRoom(null);setMini(false)}}/></RoomFailureBoundary></View>}
      {user?.uid&&<InviteInbox key={user.uid} roomId={activeRoom?.id} locale={locale} blocked={blockedUsers} request={mediaRequest} onJoin={async id=>{
        if(activeRoom?.ownerUid===user.uid)throw Error(locale==='ar'?appText('أنهِ بثك الحالي قبل الانضمام إلى غرفة أخرى.'):appText('End your current broadcast before joining another room.'));
        if(id===helpRoom.id){enterRoom(helpRoom);return;}
        const doc=await firestore().collection('rooms').doc(id).get();
        if(auth().currentUser?.uid!==user.uid)throw Error(menu.retry);
        if(!doc.exists||doc.data()?.status!=='open')throw Error(appText('انتهى البث'));
        enterRoom({...doc.data(),id});
      }}/>}
      {mini&&activeRoom&&<WindowControl label={appText("تكبير الغرفة")} icon="⤢" style={{position:"absolute",right:12,bottom:72}} onPress={()=>setMini(false)}/>}
    </View>
    {captureVisible&&<View style={[StyleSheet.absoluteFill,{backgroundColor:'#101415'}]} accessibilityViewIsModal>
      <ShortUpload key={user.uid} viewer={shortPlayerProps.viewer} endpoint={MEDIA_ENDPOINT}
        request={mediaRequest} getToken={()=>auth().currentUser.getIdToken()}
        onClose={closeUpload} onDone={id=>{closeUpload();setInitialShort(id);go('home')}}/>
    </View>}
  </View>;
  if(!PLAY_STORE_TEST)return content;
  return <SafeAreaProvider><InsetsView style={{flex:1,backgroundColor:captureVisible?'#101415':theme.canvas}}>
    {content}
  </InsetsView></SafeAreaProvider>;
}

const S=StyleSheet.create({
  languageButton:{minHeight:48,marginTop:12,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:theme.line,borderRadius:14,backgroundColor:'#fff'},
  languageSheet:{position:'absolute',paddingHorizontal:8,paddingVertical:6,borderWidth:1,borderColor:'#bcced2',borderRadius:16,backgroundColor:'rgba(255,255,255,.96)',elevation:8},
  languageHighlight:{position:'absolute',left:0,right:0,backgroundColor:'#e7f3fb',borderTopWidth:1,borderBottomWidth:1,borderColor:'#4385bb'},
  languageFooter:{flexDirection:'row',gap:6,marginTop:4},
  languageApply:{flex:1,borderRadius:10,backgroundColor:'#086d60',alignItems:'center',justifyContent:'center'},
  languageApplyText:{color:'#fff',fontWeight:'700'},languageClose:{width:44,alignItems:'center',justifyContent:'center'},
  languageCloseIcon:{fontSize:24,color:'#173e38'},languageName:{color:'#546966',fontSize:15},
  languageNear:{fontSize:16},languageFocus:{color:theme.ink,fontSize:17,fontWeight:'700'},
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
  hostSeat:{alignSelf:'stretch',width:'100%',alignItems:'center',paddingVertical:5},

  micCaption:{color:'#123747',backgroundColor:'#F4FDFF',borderRadius:6,overflow:'hidden',paddingHorizontal:4},
  hostSeatName:{fontWeight:'900',color:theme.ink,marginTop:2,fontSize:15},
  videoChrome:{backgroundColor:theme.glass},
  pkDockGlyph:{color:theme.accent,fontWeight:'800',fontSize:18},
  pkDockBadge:{position:'absolute',top:1,end:0,minWidth:16,height:16,paddingHorizontal:3,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:'#a32232'},
  pkDockCount:{color:'#fff',fontSize:10,fontWeight:'800'},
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
  roomSeatAction:{alignSelf:'flex-end',marginBottom:5},

  homeHero:{backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line,borderRadius:23,padding:20,alignItems:'flex-end',marginBottom:10},
  homeBrand:{color:theme.ink,fontSize:13,fontWeight:'900',letterSpacing:2},homeTitle:{fontSize:27,color:theme.ink,fontWeight:'900',marginVertical:5},homeSubtitle:{color:theme.secondary,fontSize:14},
  navItem:{minWidth:64,minHeight:46,justifyContent:'center',alignItems:'center',borderRadius:13,paddingHorizontal:8},navActive:{backgroundColor:theme.mint},
  navIcon:{fontSize:20},navLabel:{fontSize:11,color:theme.secondary,fontWeight:'700'},

  starPage:{flex:1,backgroundColor:theme.canvas},starTopBar:{backgroundColor:theme.paper,paddingTop:Platform.OS==='ios'?45:12,paddingBottom:9,paddingHorizontal:9,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},starRules:{color:theme.ink,fontWeight:'900',fontSize:12,backgroundColor:theme.paper,padding:6,borderRadius:14},starBrand:{backgroundColor:theme.mint,borderRadius:7,borderWidth:2,borderColor:theme.line,paddingHorizontal:9,paddingVertical:5},starBrandText:{color:theme.ink,fontWeight:'900',fontSize:19},starRound:{color:theme.ink,fontSize:10,fontWeight:'800'},starScroll:{paddingHorizontal:10,paddingBottom:32,alignItems:'stretch'},starWheel:{width:326,height:326,alignSelf:'center',marginTop:7,marginBottom:3,position:'relative'},starWheelRing:{position:'absolute',width:244,height:244,left:41,top:41,borderRadius:122,borderWidth:15,borderColor:theme.brass,backgroundColor:theme.mint,shadowColor:theme.secondary,shadowOpacity:0.14,shadowRadius:10,elevation:7},starFood:{position:'absolute',width:78,height:78,borderRadius:39,backgroundColor:theme.paper,borderWidth:4,borderColor:theme.line,alignItems:'center',justifyContent:'center',elevation:4},starFoodLit:{backgroundColor:theme.peach,borderColor:theme.gold,borderWidth:5},starFoodEmoji:{fontSize:28},starFoodLabel:{color:theme.secondary,fontWeight:'900',fontSize:10},starStake:{color:theme.ink,fontSize:9,fontWeight:'900'},starCenter:{position:'absolute',top:114,left:114,width:98,height:98,borderRadius:49,backgroundColor:theme.sea,borderWidth:7,borderColor:theme.line,alignItems:'center',justifyContent:'center',elevation:9},starCenterTop:{fontSize:11,color:theme.ink,fontWeight:'900'},starCenterTime:{fontSize:29,color:theme.ink,fontWeight:'900'},starBanner:{backgroundColor:theme.mint,borderWidth:3,borderColor:theme.line,borderRadius:7,padding:7,marginTop:3},starBannerText:{color:theme.ink,fontWeight:'900',textAlign:'center',fontSize:13},starBetTray:{flexDirection:'row',justifyContent:'space-between',backgroundColor:theme.sea,padding:6,borderRadius:12,marginTop:7,borderWidth:3,borderColor:theme.line},starBetChip:{backgroundColor:theme.mint,borderRadius:8,paddingVertical:10,paddingHorizontal:4,minWidth:'18%',alignItems:'center',borderWidth:2,borderColor:theme.line},starBetActive:{backgroundColor:theme.mint,borderColor:theme.line},starBetText:{fontSize:11,fontWeight:'900',color:theme.ink},starInfoRow:{flexDirection:'row',gap:5,marginTop:9},starInfoPill:{flex:1,backgroundColor:theme.mint,borderRadius:24,borderWidth:2,borderColor:theme.line,alignItems:'center',justifyContent:'center',paddingVertical:7},starInfoText:{fontSize:10,color:theme.ink,fontWeight:'800'},starInfoValue:{fontSize:14,color:theme.ink,fontWeight:'900'},starBottomStrip:{flexDirection:'row',justifyContent:'space-around',marginTop:10,marginBottom:8,backgroundColor:theme.sea,borderRadius:16,paddingVertical:7},starMiniFood:{width:30,height:30,borderRadius:15,backgroundColor:theme.paper,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:theme.line},starDisclaimer:{color:theme.ink,fontSize:11,textAlign:'center',marginTop:8,fontWeight:'700'},

  choiceWrap:{flexDirection:'row',flexWrap:'wrap',marginVertical:5},choice:{paddingHorizontal:10,paddingVertical:10,borderRadius:12,backgroundColor:theme.paper,margin:3,borderWidth:1,borderColor:theme.line},choiceActive:{backgroundColor:theme.mint,borderColor:GOLD},
  page:{flex:1,backgroundColor:theme.canvas},gamePage:{flex:1,backgroundColor:theme.canvas},content:{padding:16,paddingBottom:40},white:{color:theme.ink,fontWeight:'700'},gold:{color:GOLD,fontWeight:'900'},muted:{color:theme.secondary,marginVertical:8,lineHeight:19},title:{color:theme.ink,fontSize:19,fontWeight:'900',marginVertical:10},label:{color:theme.secondary,fontWeight:'800',marginTop:13,marginBottom:6},logo:{color:theme.ink,fontSize:52,fontWeight:'900',textAlign:'center',marginTop:46},big:{color:GOLD,fontSize:28,fontWeight:'900',marginVertical:9},input:{backgroundColor:theme.paper,color:theme.ink,padding:13,borderRadius:12,marginVertical:5,borderColor:theme.line,borderWidth:1},btn:{padding:13,borderRadius:12,alignItems:'center',marginVertical:6,minWidth:82},small:{paddingVertical:8,paddingHorizontal:10,borderRadius:10,marginHorizontal:3,alignItems:'center',justifyContent:'center'},header:{paddingTop:48,paddingBottom:15,paddingHorizontal:12,backgroundColor:theme.paper,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomColor:theme.line,borderBottomWidth:1},headerTitle:{color:theme.ink,fontWeight:'900',fontSize:19},nav:{backgroundColor:theme.paper,flexDirection:'row',justifyContent:'space-around',paddingVertical:15},banner:{backgroundColor:PINK,padding:19,borderRadius:16,marginBottom:12},card:{backgroundColor:theme.paper,padding:18,borderRadius:16,alignItems:'center',marginVertical:9,borderColor:theme.line,borderWidth:1},panel:{backgroundColor:theme.paper,padding:14,borderRadius:13,marginVertical:9,borderColor:theme.line,borderWidth:1},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',flexWrap:'wrap'},shop:{backgroundColor:theme.paper,padding:12,borderRadius:12,marginBottom:8,flexDirection:'row',alignItems:'center'},avatarChoice:{backgroundColor:theme.paper,padding:10,margin:5,borderRadius:10},hostSettingsShade:{flex:1,backgroundColor:theme.scrim,justifyContent:'flex-end'},hostSettingsPanel:{backgroundColor:theme.paper,padding:18,paddingBottom:34,borderTopLeftRadius:24,borderTopRightRadius:24},hostSettingsHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12,borderBottomColor:theme.line,borderBottomWidth:1,paddingBottom:5},room:{flex:1},miniRoom:{flex:1,backgroundColor:theme.paper,justifyContent:'center',padding:25,gap:18},videoBlank:{...StyleSheet.absoluteFillObject,backgroundColor:theme.paper,alignItems:'center',justifyContent:'center',padding:20},liveHeader:{paddingTop:49,paddingBottom:9,paddingHorizontal:11,flexDirection:'row',alignItems:'center',backgroundColor:theme.paper},tiny:{color:theme.secondary,fontSize:10,textAlign:'center',fontWeight:'600'},liveTag:{backgroundColor:PINK,borderRadius:17,padding:9},avatars:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingVertical:8,backgroundColor:theme.paper},guestAvatar:{width:59,height:58,borderRadius:13,borderWidth:1,borderColor:GOLD,backgroundColor:theme.paper,marginRight:8,alignItems:'center',justifyContent:'center'},videoControls:{flexDirection:'row',justifyContent:'center',marginTop:8},pip:{position:'absolute',bottom:205,right:12,width:142,borderRadius:13,borderWidth:2,borderColor:GOLD,backgroundColor:theme.paper,padding:5,alignItems:'center',zIndex:8},pipPreview:{height:112,width:'100%',backgroundColor:theme.paper,borderRadius:8,alignItems:'center',justifyContent:'center'},callPanel:{position:'absolute',top:175,left:12,right:12,backgroundColor:theme.paper,borderWidth:1,borderColor:GOLD,padding:15,borderRadius:15,alignItems:'center',zIndex:20},seatHeading:{color:GOLD,fontSize:18,fontWeight:'900',textAlign:'center',marginTop:20,marginBottom:18},seatGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',paddingHorizontal:12},seatItem:{width:'24%',alignItems:'center',marginBottom:10},throneCrown:{position:'absolute',top:-19,fontSize:25,color:GOLD},seatGem:{position:'absolute',bottom:-10,fontSize:14,color:theme.ink},seatRequest:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',backgroundColor:theme.paper,padding:8,marginHorizontal:12,marginBottom:5,borderRadius:12},actions:{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:9,marginBottom:5},bubble:{backgroundColor:theme.glass,borderRadius:10,padding:8,alignSelf:'flex-start',marginTop:4},composer:{flexDirection:'row',alignItems:'center',paddingHorizontal:10,paddingTop:8,paddingBottom:Platform.OS==='ios'?20:10,backgroundColor:theme.paper},composerGift:{width:43,height:43,borderRadius:22,backgroundColor:theme.sea,alignItems:'center',justifyContent:'center',marginRight:7},messageInput:{flex:1,minWidth:0,height:42,borderRadius:16,backgroundColor:theme.paper,color:theme.ink,paddingHorizontal:14,textAlign:'right',borderWidth:1,borderColor:theme.line},sendButton:{width:34,height:39,borderRadius:12,backgroundColor:theme.mint,justifyContent:'center',alignItems:'center',marginLeft:7},giftDrawer:{position:'absolute',bottom:Platform.OS==='ios'?78:63,left:8,right:8,height:260,padding:9,borderRadius:18,borderWidth:1,borderColor:theme.line,backgroundColor:theme.sea,zIndex:25,elevation:15},drawerHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:9},giftGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',paddingBottom:10},giftTile:{width:'19%',height:72,marginBottom:7,borderRadius:9,backgroundColor:theme.sea,alignItems:'center',justifyContent:'center',padding:2},giftName:{color:theme.ink,fontSize:9,fontWeight:'800',textAlign:'center'},giftCost:{color:GOLD,fontSize:9},fxOverlay:{...StyleSheet.absoluteFillObject,zIndex:100,elevation:100,alignItems:'center',justifyContent:'center'},fxCenter:{alignItems:'center',justifyContent:'center'},fxIcon:{fontSize:112,textAlign:'center'},fxSpark:{color:GOLD,fontSize:28,textAlign:'center',textShadowColor:'#fff5bb',textShadowRadius:10},fxFire:{fontSize:75,textAlign:'center'},wheel:{width:296,height:296,borderRadius:148,borderWidth:8,borderColor:GOLD,backgroundColor:theme.sea,alignSelf:'center',marginVertical:24,position:'relative'},slot:{position:'absolute',width:64,height:64,borderRadius:32,backgroundColor:theme.sea,borderWidth:2,borderColor:theme.line,alignItems:'center',justifyContent:'center'},slotLit:{backgroundColor:theme.sea,borderColor:theme.line,borderWidth:4},slotLabel:{fontSize:10,color:theme.secondary,fontWeight:'900'},wheelMiddle:{position:'absolute',left:99,top:99,width:82,height:82,borderRadius:41,backgroundColor:theme.sea,borderWidth:4,borderColor:GOLD,alignItems:'center',justifyContent:'center'}
});

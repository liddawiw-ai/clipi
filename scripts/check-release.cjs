#!/usr/bin/env node
const fs=require('fs'),assert=require('assert');
const source=fs.readFileSync('App.js','utf8');
const rules=fs.readFileSync('firestore.rules','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const app=JSON.parse(fs.readFileSync('app.json','utf8'));
const eas=JSON.parse(fs.readFileSync('eas.json','utf8'));
assert(source.includes("collection('rooms')")&&source.includes("collection('messages')"), 'Shared rooms/messages missing');
assert(source.includes('isHost')&&source.includes('حذف الرسالة'), 'Host moderation missing');
assert(source.includes('closeMyRoom'), 'Close room action missing');
assert(!source.includes('setRole('), 'Unsecured fake moderator role toggle remains');
assert(source.includes('SHOW_UNRELEASED_DEMOS=__DEV__'), 'Unreleased demos are not hidden');
assert(rules.includes("resource.data.status == 'open'"), 'Closed room protections missing');
assert(rules.includes('reporterUid == request.auth.uid'), 'Report identity constraint missing');
const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
assert(pkg.dependencies['expo-file-system']&&lock.packages['node_modules/expo-file-system'],
  'The Android image picker needs the top-level Expo FileSystem package for AppDirectories');
assert(pkg.dependencies['@react-native-firebase/auth']&&pkg.dependencies['@react-native-firebase/firestore']);
assert(pkg.main==='node_modules/expo/AppEntry.js', 'Expo entry must call registerRootComponent; direct App.js main causes launch crash');
assert(/export default function App\s*\(/.test(source), 'Expo AppEntry needs App.js default component export');
assert(eas.build.preview.android.buildType==='apk');
assert(eas.build.production.android.buildType==='app-bundle', 'Play Store production requires AAB');
const configured=require('../app.config.js').expo;
assert(configured.android.versionCode===(configured.extra.playStore ? (process.env.EAS_BUILD_PROFILE === "playArcade77" ? 77 : process.env.EAS_BUILD_PROFILE === "playArcade76" ? 76 : process.env.EAS_BUILD_PROFILE === "playArcade75" ? 75 : process.env.EAS_BUILD_PROFILE === "playAuth74" ? 74 : 73) : process.env.EAS_BUILD_PROFILE === "facebookDirect63" ? 63 : process.env.EAS_BUILD_PROFILE === "walletDirect62" ? 62 : process.env.EAS_BUILD_PROFILE === "walletDirect61" ? 61 : process.env.EAS_BUILD_PROFILE === "walletDirect60" ? 60 : configured.extra.internalAndroidApk && process.env.CLIPI_APK_57_OTA === "1" ? 57 : 59), 'Incorrect Android versionCode for distribution');
if (configured.extra.playStore) {
  for (const permission of ['com.google.android.gms.permission.AD_ID','android.permission.ACCESS_ADSERVICES_AD_ID',
    'android.permission.READ_MEDIA_IMAGES','android.permission.READ_MEDIA_VIDEO','android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK']) {
    assert(configured.android.blockedPermissions.includes(permission), 'Google Play build must exclude '+permission);
  }
}
if(['production', 'playAuth74', 'playArcade75', 'playArcade76', 'playArcade77', 'walletDirect62', 'facebookDirect63'].includes(process.env.EAS_BUILD_PROFILE)){
  assert(configured.extra.facebookConfigured===true, 'Android release must enable Facebook login');
  assert(configured.plugins.some(plugin=>Array.isArray(plugin)&&plugin[0]==='react-native-fbsdk-next'),
    'The Android release must include the native Facebook plugin');
}
if(configured.extra.playStore){
  const native=configured.plugins.find(item=>Array.isArray(item)&&item[0]==='expo-build-properties')[1].android;
  assert(native.compileSdkVersion===36&&native.targetSdkVersion===36,'Google Play requires Android API 36');
  assert(!configured.extra.directCheckout&&!configured.extra.internalAndroidApk,'Store distribution cannot open APK checkout');
}
assert(configured.ios.buildNumber==='1', 'iOS buildNumber must be explicit');
assert(configured.android.package===configured.ios.bundleIdentifier, 'App identifiers must match the intended package');
assert(source.includes('blockedUsers.map(uid=>')&&source.includes('unblockUser'), 'Blocked-user management missing');
assert(source.includes('roomSearch')&&source.includes('blockedUsers.includes(r.ownerUid)'), 'Room discovery safety missing');
assert(source.includes('FACEBOOK_CONFIGURED')&&source.includes('busy||!FACEBOOK_CONFIGURED'), 'Disabled OAuth guard missing');
assert(source.includes('canPublish&&state===ConnectionState.Connected')&&source.includes('canPublish={videoCanPublish}')&&source.includes('videoCanPublish=isHost?(self?.seat??0)>=0:!pk&&isGuest'), 'Viewer camera guard missing');
assert(source.includes('const update={avatar:photo,updatedAt:')&&source.includes('transaction.set(profile,update,{merge:true})')&&source.includes('onPhoto={pickAccountPhoto}'), 'Profile avatar save missing');
assert(!source.includes('roomPass')&&!source.includes('joinPass')&&!source.includes("page==='password'"), 'Unsupported password-room UI remains');
assert(source.includes('الغرفة عامة للمستخدمين المسجلين'), 'Public-room disclosure missing');
assert(source.includes('sendingRef=useRef(false)'), 'Synchronous message send guard missing');
assert(source.includes('sendingRef.current=true')&&source.includes('sendingRef.current=false'), 'Duplicate message send locking missing');
assert(source.includes("setMessage(current=>current.trim()===text?'':current)"), 'Chat draft race protection missing');
assert(source.includes('maxLength={500}'), 'Chat composer length guard missing');
assert(source.includes(String.raw`!/^\d{6}$/.test(smsCode.trim())`), 'SMS code validation missing');
assert(source.includes('auth().currentUser?.uid!==u.uid'), 'Session-switch safety missing');
assert(source.includes("displayName.length>35"), 'Profile name length validation missing');
assert(source.includes("setRooms([]);setRoomError('')"), 'Room-list stale error reset missing');

// Stage 15: prevent regressions in wallet authentication and financial safety.
const walletScreen=fs.readFileSync('EarningsWalletScreen.js','utf8');
const backend=fs.readFileSync('functions/index.js','utf8');
const legacyStore=fs.readFileSync('components/Store.js','utf8');
assert(walletScreen.includes('deviceGrant')&&fs.readFileSync('WalletDeviceAccess.js','utf8').includes('device.sign('),'Wallet device authentication missing');
assert(walletScreen.includes('requestEpochRef.current+=1'),'Wallet stale-request protection missing');
assert(walletScreen.includes("state==='background'"),'Wallet background lock missing');
assert(backend.includes(String.raw`/^\d{6}$/`),'Server PIN must accept exactly six numeric digits');
assert(!backend.includes(String.raw`/^\\d{6}$/`),'Server PIN incorrectly matches literal backslash');
assert(backend.includes('PIN_MAX_FAILURES=5')&&backend.includes('PIN_LOCK_MS='),'PIN lockout missing');
assert(backend.includes('minConversionPoints:2000')&&backend.includes('POINTS_MIN=2000'),'Wallet minimum must be 2000 points');
assert(backend.includes("secrets:['TREMENDOUS_API_KEY',WALLET_DEVICE_KEY]") && backend.includes('payouts.execute('),'Withdrawals require the server payout provider and wallet device proof');
assert(!source.includes("'الطاووس الملكي',30000,'peacock'"),'Unrequested peacock gift must be removed');
const tray=fs.readFileSync('RoomControls.js','utf8');
assert(tray.includes('gifts.filter(')&&tray.includes('setCategory(item)'),'Gift categories missing');
const currentGifts=fs.readFileSync('room-video-gifts.mjs','utf8');
assert(!source.includes('const GIFTS=')&&!source.includes('GIFTS.find('),'Retired gift list must not load in the app');
assert(currentGifts.includes("'هدايا صغيرة'")&&currentGifts.includes("'فاخر'")&&
  currentGifts.includes("'هدايا الحظ'")&&source.includes('roomVideoGiftByName.get(event.gift)'),
  'Current gift groups and playback catalog must remain available');
assert(source.includes('membership.state?.luckTest?roomGiftsWithLuckPreview:roomVideoGifts'),
  'Luck gifts must remain available through the owner preview');
assert(tray.includes('Boolean(selected && gifts.includes(selected) && !pending')&&tray.includes('disabled={!canSend}'),
  'Only a gift still in the catalog can enable the send action');
assert(source.includes('(!repeatRequest&&!recipientReady)')&&source.includes("membership.act('paidGift'"), 'Room sends still need an eligible recipient');
assert(source.includes('ANDROID_TRIAL_DIAMONDS=DIRECT_ANDROID||PLAY_STORE_TEST')&&
  source.includes('walletWheel={!trainingGame&&ANDROID_TRIAL_DIAMONDS}')&&source.includes('onBet={ANDROID_TRIAL_DIAMONDS?undefined:onBet}')&&
  source.includes('onCredit={ANDROID_TRIAL_DIAMONDS?undefined:onCredit}')&&source.includes("membership.act('phoneTrialGift'"),
  'Android trial wheel and trial gifts must use the server trial ledger');
assert(source.includes('practice={trainingGame}')&&source.includes('if(!visible||walletWheel||training)return')&&
  source.includes('creditRef.current=practice?changePracticeBalance:onCredit'),
  'Training must use local points and skip the room server clock');
assert(!source.includes("setFx(['🏎️'")&&!fs.readFileSync('GiftMotion.js','utf8').includes('const beams='),'Opening a room must not launch a gift or light beams');
assert(source.includes('setMini(true)')&&source.includes('setMini(false)'),'Room minimize/restore controls missing');
assert(!legacyStore.includes('setDiamonds('),'Legacy store must not mint diamonds from the client');
assert(legacyStore.includes('الشراء غير مفعّل'),'Legacy store must clearly mark purchases disabled');

assert(source.includes('const roomSettings=<Modal')&&source.includes("roomMenu==='themes'&&canApprove"),'Room moderator theme controls missing');
assert(source.includes("update({status:'closed'})")&&source.includes('confirmCloseHostedRoom'),'Host room closure must update Firestore');
assert(source.includes('setMini(true)')&&source.includes("setRoomMenu('settings')")&&source.includes("setRoomMenu('themes')"),'Room menu controls missing');
assert(source.includes('exitHandledRef=useRef(false)')&&source.includes('function exitRoomOnce()'),'Room exit must be idempotent');
assert(source.includes('onPress={isHost?closeHostedRoom:exitRoomOnce}')&&source.includes('مغادرة الغرفة'),'Leaving must not be labeled as closing for everyone');
assert(source.includes('إغلاق الغرفة للجميع')&&source.includes("update({status:'closed'})"),'Only confirmed host closure may close shared room');

// Room support is purchased-diamond spending recorded by the shared Worker.
assert(source.includes("membership.act('paidGift'")&&source.includes('receipt?.nonce!==nonce'),'Gift sends must wait for the matching ledger receipt');
assert(!source.includes("هدايا تجريبية محلية")&&!source.includes('onSendGift={'),'A room must not send simulated gifts');
assert(source.includes('receipt.recipient!==recipientUid')&&source.includes('recipientPicker={<GiftRecipients')&&source.includes('recipientUid=selectedPerson?.uid')&&source.includes('onSelect={selectGiftRecipient}'),'Confirm the chosen room participant or default recipient');
assert(!/(?:balance|funded)\??\.(?:rewardPi|progress)/.test(source),'The phone wallet must omit the Pi reward and its gift target');
assert(source.includes('balance.receivedDiamonds'),'The phone wallet must still show received gift diamonds');
const policyContent=fs.readFileSync('policy-content.json','utf8');
assert(!/Pi (incentive reward|reward|payout)|مكافأة|مكافآت/.test(policyContent),'Phone policies must omit the Pi reward');
assert(source.includes('closingByHostRef.current=true')&&source.includes('if(closingByHostRef.current){exitRoomOnce();return;}'),'Host must not receive remote-closure alert for own action');
assert(source.includes('if(!exitHandledRef.current){exitHandledRef.current=true;')&&source.includes('function exitRoomOnce()'),'Closed-room listener must suppress duplicate alerts');
assert(source.includes("if(!Number.isSafeInteger(cost)||cost<=0)return null;"),'Preview wallet must reject invalid spending amounts');
assert(source.includes("if(![next.welcome,next.purchased,next.owner].every"),'Preview wallet must reject corrupted balances');
assert(!source.includes('setSpent(v=>v+g[2]);setReceived(v=>v+g[2]);'),'Gift sender must not be credited as recipient');
assert(source.includes('currentSessionUidRef.current!==u?.uid'),'Account switch must reset local demo data');
assert(source.includes('setPayoutDrafts([]);setPayoutAccount(\'\');setPayoutHolder(\'\');'),'Account switch must clear payout drafts and sensitive input');
assert(source.includes('setSpent(0);setReceived(0);setSupportLog([]);'),'Account switch must clear local support history');
assert(source.includes('setBalance({welcome:WELCOME,purchased:0,owner:0});'),'Account switch must reset local demo diamonds');
assert(source.includes("activeRoom?.id&&user?.uid&&<View"),'Room must not render without an active room and signed-in user');
assert(source.includes("{index&&<HubRows items={[{label:appText('وكالتي'),onPress:()=>go('myAgency')}]}/>}")&&
  source.includes("if(page==='myAgency')")&&
  source.includes("<MyAgencyScreen request={supportRequest}"),
  'The Android Agencies page must link to My Agency');
assert(fs.readFileSync('ClipiProfileMenu.js','utf8').includes("['agencies','الوكالات',"),
  'The profile menu must keep the Agencies directory available to all users');
console.log('Clipi release guards passed (static assertions only).');

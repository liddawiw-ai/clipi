import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {roomViewerCount,roomSessionGiftTotal,micSlots,royalRoom} from '../royal-room-ui.mjs';
import {ui,setInterfaceLanguage} from '../interface-language.mjs';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('header uses distinct active room presence, not partial bootstrap or fake counts',()=>{
  assert.equal(roomViewerCount(null,'host',false),null);
  assert.equal(roomViewerCount({bootstrap:true,people:[{uid:'host'},{uid:'me'}]},'host',false),null);
  const state={people:[{uid:'host'},{uid:'alice'},{uid:'alice'},{uid:'bob'},{uid:''}]};
  assert.equal(roomViewerCount(state,'host',false),2);
  assert.equal(roomViewerCount(state,'host',true),3);
  assert.equal(roomViewerCount({people:[{uid:'host'}]},'host',false),0);
});
test('current session diamond counter never falls back to personal wallet or historical room total',()=>{
  assert.equal(roomSessionGiftTotal({roomTotal:10000,available:300}),null);
  assert.equal(roomSessionGiftTotal({sessionTotal:0,roomTotal:10000}),0);
  assert.equal(roomSessionGiftTotal({sessionTotal:12060,roomTotal:10000}),12060);
  for(const invalid of [-1,1.5,'1000',NaN,Infinity,undefined])assert.equal(roomSessionGiftTotal({sessionTotal:invalid}),null);
  const host=code('RoomHostCard.js');
  assert.match(host,/roomTotal:true,sessionTotal:true/);
  assert.match(host,/testID="room-session-gift-total"/);
  assert.doesNotMatch(host,/historicalTotal=\{total\}/);
  assert.match(host,/sessionSupporters:true,sessionTotal:true/);
  assert.match(host,/person.amount/);
  assert.match(host,/Number\.isSafeInteger\(sessionTotal\).*sessionTotal\.toLocaleString/);
});
test('voice room retains authoritative slot identities, one central host and two rows of four; actual speaking controls pulse',()=>{
  assert.deepEqual(micSlots,[0,1,2,3,4,5,6,7,8]);
  const app=code('App.js'),face=code('MicFace.js');
  assert.match(app,/renderMic\(micSlots\[0\]\)/);
  assert.match(app,/micSlots\.slice\(1,5\)\.map/);
  assert.match(app,/micSlots\.slice\(5\)\.map/);
  assert.match(app,/onSeat\(\{slot,person,anchor:seatRefs\.current\[slot\]/);
  assert.match(app,/onLongPress=\{\(\)=>press\(true\)\}/);
  assert.match(app,/RoomEvent\.ActiveSpeakersChanged/);
  assert.match(app,/activeSpeakers\?\.has\(person.uid\)/);
  assert.match(face,/testID="royal-speaking-pulse"/);
  assert.match(face,/hasRoyalFrame\(person\?\.premiumFrame\)/);
  assert.match(face,/locked\?'🔒':'🛋️'/);
  assert.match(face,/pointerEvents="none"/);
  assert.equal(royalRoom.canvas,'#0B292B');
});
test('live header physical order close, participant count, video LIVE and identity; video overlay cannot swallow taps',()=>{
  const chrome=code('RoyalRoomChrome.js');
  const close=chrome.indexOf('{closeButton}'),count=chrome.indexOf('testID="royal-room-viewers"'),live=chrome.indexOf('testID="royal-room-live"'),children=chrome.indexOf('{children}',live);
  assert.ok(close<count&&count<live&&live<children);
  assert.match(chrome,/!audio&&live&&/);
  assert.match(chrome,/direction:'ltr',flexDirection:'row'/);
  assert.match(chrome,/RoyalVideoShade[\s\S]*pointerEvents="none"/);
  const app=code('App.js');assert.match(app,/royal-room-close/);
  assert.match(app,/StatusBar barStyle="light-content"/);
  assert.match(app,/Platform\.OS==='android'\?\(StatusBar\.currentHeight\|\|0\):0/);
  assert.match(app,/paddingBottom:Platform\.OS==='ios'\?16:9/);
});
test('actual Royal room screen keeps chat photos, comments, mic and camera guards, PK, guest, music, gift, moderation, legal links, and custom themes',()=>{
  const app=code('App.js'),chat=code('RoomLiveChat.js'),controls=code('RoomControls.js');
  for(const feature of ['room-chat-photo','pickRoomChatPhoto','chatDraftValid(message,chatPhoto,500,messageSticker)','room-gift-open','pk-dock-button','PkChallenges','PkVideoStage','PkScore','openGuestControls(activeVideoGuest)','room-music-library','openRoomMusic','roomTheme&&!officialHelp','roomSettings','onMinimize','مشاركة الغرفة','شروط الخدمة','سياسة الخصوصية','GiftFX','RoomEntrance','chatMounted','mediaControls.cameraBusy||cameraLocked'])assert.ok(app.includes(feature),feature);
  assert.match(chat,/bottom-stageBottom/);
  assert.match(chat,/ProtectedChatPhoto compact/);
  assert.match(chat,/onLongPress=\{\(\)=>onModerate\(message\)\}/);
  assert.match(controls,/disabled=\{disabled\} onPress=\{onPress\}/);
  assert.match(controls,/royalGift/);
  assert.match(app,/royalToolbar:\{direction:'ltr',flexDirection:'row-reverse'/);
});
test('manual EAS workflow guards Android 74 production JS only, with no native build or automatic trigger',()=>{
  const y=code('.eas/workflows/update-android-74-royal.yml');
  assert.match(y,/workflow_dispatch/);assert.doesNotMatch(y,/^\s*push:/m);
  assert.match(y,/type: update/);assert.match(y,/EAS_BUILD_PROFILE: playAuth74/);assert.match(y,/platform: android/);
  assert.match(y,/channel: production/);assert.match(y,/expo.android.versionCode, 74/);
  assert.match(y,/expo.version, '1.1.0'/);assert.match(y,/expo.android.runtimeVersion.policy, 'nativeVersion'/);
  assert.match(y,/expo.android.package, 'com.walid.clipi'/);assert.match(y,/expo.extra.facebookConfigured, true/);
  assert.doesNotMatch(y,/type: build|eas build|submit/);
});
test('new total labels and header captions have immediate English mappings',()=>{
  setInterfaceLanguage('en');
  assert.equal(ui('إجمالي ماسات هذا البث'),'Total diamonds gifted in this broadcast');
  assert.equal(ui('هدايا البث'),'Broadcast gifts');
  assert.equal(ui('إجمالي دعم الغرفة'),'Room support history total');
  assert.equal(ui('المشاهدون'),'Viewers');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {shortPreloadWindow,createShortPlayback} from '../short-playback.mjs';
import {astronautGiftId,isAstronautGift,isIlluminatedGift,wealthGateGiftId,faresGiftId} from '../gift-frame.mjs';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('cold feed preloads a bounded adjacent window without waiting for current playback',()=>{
  const window=(active,playable)=>Array.from({length:30},(_,i)=>i).filter(i=>shortPreloadWindow(i,active,playable));
  assert.deepEqual(window(0,true),[0,1]);
  assert.deepEqual(window(1,true),[0,1,2]);
  assert.deepEqual(window(15,true),[14,15,16]);
  assert.deepEqual(window(29,true),[28,29]);
  assert.deepEqual(window(15,false),[15]);
  const app=code('ShortVideoHome.js');
  assert.match(app,/shortPreloadWindow\(index,active,playable\)/);
  assert.doesNotMatch(app,/const preloadNext=/);
  assert.match(app,/mountedSurface=\{isCurrent&&playable\}/);
});
test('cold native readiness can play only selected foreground clip; swipe preserves the old player and single owner',()=>{
  const p=createShortPlayback(),events=[];
  const first={start:()=>events.push('first play'),stop:()=>events.push('first stop')};
  const second={start:()=>events.push('second play'),stop:()=>events.push('second stop')};
  p.select('x');p.attach('y',second);p.focus();assert.equal(events.length,0);
  p.attach('x',first);p.select('y');assert.deepEqual(events,['first play','first stop','second play']);
  assert.equal(p.owns(first),false);p.blur();
  assert.equal(events.at(-1),'second stop');
  const src=code('ShortMedia.js');
  assert.match(src,/status==='readyToPlay'&&foreground&&playback.owns\(control\)&&!player.playing/);
  assert.match(src,/silent=!foreground\|\|!playback.owns\(control\)\|\|latest.current.muted/);
  assert.match(src,/minBufferForPlayback: 0.35, maxBufferBytes: 4 \* 1024 \* 1024/);
  assert.doesNotMatch(src,/currentTime\s*=/); // No reset of existing seek/progress on handoff.
});
test('Android resume keeps current Room instead of closing; recovery only restores previously allowed camera/mic',()=>{
  const app=code('App.js');
  assert.match(app,/const videoResume=Platform.OS==='android'&&everConnected.current&&wasBackgrounded.current/);
  assert.match(app,/AppState.currentState==='background'\|\|AppState.currentState==='inactive'/);
  assert.match(app,/audioIntent.current!==false&&\(!guestMedia\|\|guestMedia.mic\)/);
  assert.match(app,/cameraIntent.current!==false&&\(!guestMedia\|\|guestMedia.camera\)/);
  assert.match(app,/if\(!enable\)cameraIntent.current=false/);
  assert.match(app,/if\(!enable\)\{audioIntent.current=false;setKeepMicrophone\(false\);\}/);
  assert.match(app,/canRestore:keepMicrophone===true/);
  assert.match(app,/AppState.currentState!=='active'\|\|pending.current\|\|cameraIntent.current!==true/);
  assert.match(app,/PermissionsAndroid.check\(PermissionsAndroid.PERMISSIONS.CAMERA\)/);
  assert.match(app,/if\(publication\?\.isMuted\)return/);
  assert.match(app,/activeRoom\?\.id&&user\?\.uid&&<View/);
  const config=code('app.config.js');
  assert.match(config,/android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK/); // blocked on existing store runtime.
});
test('exact astronaut gift only receives the existing illuminated room frame; no entrance or similar-title match',()=>{
  const gift=id=>[null,'رائد الفضاء',100,id,'فاخر',null,null,{path:'/custom-gift-media/'+id,mime:'video/mp4'}];
  assert.equal(isAstronautGift(gift(astronautGiftId)),true);
  assert.equal(isIlluminatedGift(gift(astronautGiftId)),true);
  assert.equal(isIlluminatedGift(gift(wealthGateGiftId)),true);
  assert.equal(isIlluminatedGift(gift(faresGiftId)),true);
  assert.equal(isIlluminatedGift(gift('unrelated')),false);
  assert.equal(isAstronautGift([null,'رائد الفضاء']),false);
});
test('revision-specific true alpha is optional, starts audio once, finishes full native original and falls back safely',()=>{
  const src=code('CustomGiftEffect.js');
  assert.match(src,/astronaut&&gift\[7\].alphaPath==='\/gift-scenes\/astronaut-alpha-v1.webp'/);
  assert.match(src,/AstronautAlphaMovie/);assert.match(src,/autoplay=\{false\}/);
  assert.match(src,/!displayed\|\|!ready\|\|started.current/);
  assert.match(src,/await image.current.startAnimating\(\)/);
  assert.match(src,/if\(alive.current\)\{player.play\(\);clockStarted.current=true;\}/);
  assert.match(src,/addListener\('playToEnd',onDone\)/);
  assert.match(src,/if\(!clockStarted.current\)fail\(\)/);
  assert.match(src,/matte&&!fallback\?<AstronautAlphaMovie/);
  assert.match(src,/astronaut\?90000:25000/);
  assert.match(src,/astronautFrame:\{backgroundColor:'transparent'\}/);
  assert.match(src,/if\(!ended.current\)\{ended.current=true;done.current\(\);\}/);
});

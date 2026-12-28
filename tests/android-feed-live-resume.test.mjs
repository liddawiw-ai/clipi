import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {shortPreloadWindow,createShortPlayback} from '../short-playback.mjs';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('cold feed mounts only bounded adjacent UI shells and warms player after current frame',()=>{
  const window=(active,playable)=>Array.from({length:30},(_,i)=>i).filter(i=>shortPreloadWindow(i,active,playable));
  assert.deepEqual(window(0,true),[0,1]);
  assert.deepEqual(window(1,true),[0,1,2]);
  assert.deepEqual(window(15,true),[14,15,16]);
  assert.deepEqual(window(29,true),[28,29]);
  assert.deepEqual(window(15,false),[15]);
  const app=code('ShortVideoHome.js');
  assert.match(app,/shortPreloadWindow\(index,active,playable&&!editorOpen\)/);
  assert.doesNotMatch(app,/const preloadNext=/);
  assert.match(app,/mountedSurface=\{isCurrent&&playable\}/);
  assert.match(app,/const mountPlayer=isCurrent\|\|\(playable&&preloadReady&&!preloadFailed\)/);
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

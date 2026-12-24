import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {isWealthGateGift,isFaresGift,isIlluminatedGift,faresGiftId,wealthGateFrameInset,wealthGateGiftId} from '../gift-frame.mjs';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const gift=(name,meta={})=>[null,name,100,null,'فاخر',null,null,{path:'/owner-media/abc',...meta}];

test('only the exact Wealth Gate catalog gift receives the owner-requested custom frame',()=>{
  assert.equal(isWealthGateGift(gift('بوابة الثراء')),true);
  assert.equal(isWealthGateGift(gift('something',{nameAr:' بوابة   الثراء '})),true);
  assert.equal(isWealthGateGift(gift('WEALTH GATE')),true);
  assert.equal(isWealthGateGift(gift('renamed',{path:'/custom-gift-media/'+wealthGateGiftId})),true);
  assert.equal(isWealthGateGift(gift('أخرى',{nameEn:'Wealth Gate'})),true);
  assert.equal(isWealthGateGift(gift('بوابة الثراء الخاصة')),false);
  assert.equal(isWealthGateGift(gift('Galaxy Sweeper')),false);
  assert.equal(isWealthGateGift([null,'Wealth Gate']),false);
  assert.equal(isWealthGateGift(null),false);
  assert.equal(wealthGateFrameInset,'12.5%');
});
test('only the verified Fares owner gift shares the Wealth Gate frame, with versioned source and subsequent owner edits',()=>{
  const path='/custom-gift-media/'+faresGiftId;
  assert.equal(isFaresGift(gift('دخول الفارس',{path})),true);
  assert.equal(isFaresGift(gift('دخول الفارس',{path:path+'?v=fares-audio-v1'})),true);
  assert.equal(isFaresGift(gift('دخول الفارس',{path:path+'?v=owner-edit'})),true);
  const renamed=gift('renamed',{path:'/owner-media/new-owner-upload'});renamed[3]=faresGiftId;
  assert.equal(isFaresGift(renamed),true);
  for(const unrelated of [gift('دخول الفارس'),gift('فارس'),gift('Galaxy Sweeper'),[null,'دخول الفارس'],null]){
    assert.equal(isFaresGift(unrelated),false);assert.equal(isIlluminatedGift(unrelated),false);
  }
  assert.equal(isIlluminatedGift(gift('بوابة الثراء')),true);
  assert.equal(isIlluminatedGift(gift('دخول الفارس',{path})),true);
  // Media remains exactly server-provided; no client rewrite can stale an edit.
  assert.match(code('CustomGiftEffect.js'),/const source=endpoint\+path/);
  assert.match(code('CustomGiftEffect.js'),/useVideoPlayer\(source,/);
});
test('custom gift frame preserves original asset dimensions and decorative lights cannot block room actions',()=>{
  const src=code('CustomGiftEffect.js');
  assert.match(src,/illuminated\?s.wealthFrame:gift\[4\]!=='فاخر'&&s.compact/);
  assert.match(src,/left:wealthGateFrameInset,right:wealthGateFrameInset,top:wealthGateFrameInset,bottom:wealthGateFrameInset/);
  assert.match(src,/contentFit="contain"/);assert.match(src,/resizeMode="contain"/);
  assert.match(src,/pointerEvents="none" accessible=\{false\} style=\{s.lights\}/);
  assert.match(src,/p.volume=1;p.muted=muted/);assert.match(src,/p.audioMixingMode='mixWithOthers'/);
  assert.match(src,/finish\(\)/);assert.match(src,/player\.volume=1;player\.muted=muted/);
});
test('header close, counts, LIVE and identity retain order before overflow; only menu minimizes',()=>{
  const app=code('App.js'),chrome=code('RoyalRoomChrome.js');
  assert.ok(chrome.indexOf('{children}',chrome.indexOf('royal-room-live'))<chrome.indexOf('royal-room-overflow'));
  assert.match(chrome,/onPress=\{onMenu\}/);assert.match(chrome,/width:35,flexShrink:0/);
  assert.match(app,/onMenu=\{\(\)=>setRoomMenu\('settings'\)\}/);
  assert.equal((app.match(/\{minimizeOption\}/g)||[]).length,1);
  assert.doesNotMatch(app,/caption=\{appText\('تصغير'\)\}/);
  assert.match(app,/closeRoomMenu\(\);onMinimize\(\)/);
});

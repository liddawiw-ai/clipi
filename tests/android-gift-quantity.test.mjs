import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {giftQuantities,giftQuantityPresets,giftQuantityCost,roomGiftLabel} from '../room-gift-presentation.mjs';
test('seven visible presets and historical legacy quantities remain valid',()=>{
  assert.deepEqual(giftQuantityPresets,[1,2,4,8,16,32,64]);
  assert.deepEqual(giftQuantities,[1,2,4,6,8,10,16,20,32,64]);
  assert.equal(roomGiftLabel({senderName:'s',recipientName:'r',recipient:'r',quantity:20},['','gift'],'r',x=>x),'s أهداك 20 × gift');
});
test('normal gift computes integer total and rejects malformed or unsupported quantities',()=>{
  assert.equal(giftQuantityCost(20,64),1280);
  for(const count of [0,-1,3,65,1.5,'4',NaN,null])assert.equal(giftQuantityCost(20,count),null);
  for(const unit of [0,-1,1.5,'10',NaN,Number.MAX_SAFE_INTEGER])assert.equal(giftQuantityCost(unit,2),null);
});
test('actual shared gift panel reserves visible controls and preserves owner-only chance logic',()=>{
  const controls=readFileSync(new URL('../RoomControls.js',import.meta.url),'utf8');
  const app=readFileSync(new URL('../App.js',import.meta.url),'utf8');
  assert.match(controls,/!luckSelected&&<View style=\{s.quantityPanel\}/);
  assert.match(controls,/giftQuantityPresets.map\(count=>/);
  assert.match(controls,/quantityPanel:\{flexShrink:0/);
  assert.match(controls,/catalog:\{maxHeight:234,minHeight:50,flexGrow:0,flexShrink:1\}/);
  assert.match(controls,/recipientReady&&total!==null&&!insufficient/);
  assert.match(controls,/await onSend\(selected,luckSelected\?1:quantity\)/);
  assert.match(app,/membership.state\?\.luckTest\?roomGiftsWithLuckPreview:roomVideoGifts/);
  assert.match(app,/const cost=giftQuantityCost\(gift\[2\],quantity\);/);
  assert.match(app,/giftNonces.current.set\(key,nonce\)/);
  assert.match(app,/receipt\?\.nonce!==nonce/);
  assert.match(app,/receipt.diamonds!==cost/);
});

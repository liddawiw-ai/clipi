import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {giftRepeatMs,repeatSeconds,repeatMatches,repeatCatalogueGift,repeatPollBalance,confirmLargeGift,repeatEffectOverlaps,activateRepeat} from '../gift-repeat.mjs';
const gift=['🌹','rose',20,'rose','normal'];
const record={scope:'room-session-user-paid',gift,recipientUid:'other',recipientName:'friend',quantity:4,cost:80,expires:8000};
const context={scope:record.scope,people:[{uid:'other'}],userId:'me',allowSelf:false,blocked:false,pickerOpen:false};
test('8 second repeat expires, scope lock or missing recipient prevents replay',()=>{
 assert.equal(giftRepeatMs,8000);assert.equal(repeatSeconds(record,0),8);assert.equal(repeatSeconds(record,7999),1);assert.equal(repeatSeconds(record,8000),0);
 assert(repeatMatches(record,context,7999));
 assert(!repeatMatches(record,context,8000));assert(!repeatMatches(record,{...context,scope:'other account'},1));
 for(const changed of [{blocked:true},{pickerOpen:true},{people:[]},{people:[{uid:'other',waiting:true}]}])assert(!repeatMatches(record,{...context,...changed},1));
});
test('exact current gift/total and fresh selected balance are required',()=>{
 assert.equal(repeatCatalogueGift(record,[],[gift]),gift);
 for(const changed of [[...gift.slice(0,2),21,...gift.slice(3)],[...gift.slice(0,3),'other','normal'],[...gift.slice(0,4),'هدايا الحظ']])assert.equal(repeatCatalogueGift(record,[changed],[gift]),null);
 assert.equal(repeatCatalogueGift(record,null,[gift]),null);
 assert.equal(repeatPollBalance({supportBalance:80,paidSupportBalance:50},true,true),80);
 assert.equal(repeatPollBalance({supportBalance:80,paidSupportBalance:50},false,true),50);
 assert.equal(repeatPollBalance({supportBalance:80},false,true),null);
 assert(confirmLargeGift(16,100));assert(confirmLargeGift(2,100000));assert(!confirmLargeGift(8,99999));
});
test('repeat only explicit tap, current session poll + catalogue check, nonce retention and matching receipt before rearm',()=>{
 const app=readFileSync(new URL('../App.js',import.meta.url),'utf8'),panel=readFileSync(new URL('../RoomControls.js',import.meta.url),'utf8');
 assert.match(app,/if\(repeatLock.current\|\|giftSending.current\|\|!repeatIsCurrent\(record\)\)/);
 assert.match(app,/if\(!await approveLargeNormalGift/);assert.match(app,/membership.act\('poll'\),/);
 assert.match(app,/mediaRequest\('\/account-number',\{op:'customGiftList'\}\)/);
 assert.match(app,/freshBalance<cost/);assert.match(app,/repeatRef.current!==repeatRequest/);
 assert.match(app,/giftNonces.current.get\(key\)\?\?Crypto.randomUUID/);assert.match(app,/giftNonces.current.delete\(key\);[\s\S]*?armRepeat\(\{\.\.\.intent,effectKey:userId/);
 assert.match(app,/if\(repeatRequest\|\|!membership.state\?\.luckTest\)return/);
 assert.match(panel,/testID="room-repeat-send"[\s\S]*?onPress=\{onRepeat\}/);
 assert.doesNotMatch(panel,/onLongPress=\{onRepeat\}/);
 assert.match(app,/if\(!seconds\)dismissRepeat\(\);else setRepeatCountdown\(seconds\)/);
});

test('overlapping long effect does not consume eight seconds; compact non-overlapping starts immediately',()=>{
 const pending={...record,pending:true,pendingUntil:60000,expires:0};
 assert(repeatMatches(pending,context,25000));
 assert(!repeatMatches(pending,context,60000));
 assert.equal(repeatSeconds(pending,25000),0);
 assert.equal(activateRepeat(pending,true,25000),pending);
 const active=activateRepeat(pending,false,25000);
 assert.equal(active.expires,33000);assert.equal(repeatSeconds(active,25000),8);
 assert(!repeatMatches(active,context,33000));
 assert(repeatEffectOverlaps(gift,360,600)); // full-screen base gift
 const compact=[...gift,0,'',{path:'/fixture',mime:'video/mp4'}];
 assert(!repeatEffectOverlaps(compact,800,1000));
 assert(repeatEffectOverlaps(compact,360,600));
});

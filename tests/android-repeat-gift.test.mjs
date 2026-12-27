import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {giftRepeatMs,repeatSeconds,repeatMatches,repeatCatalogueGift,repeatPollBalance,confirmLargeGift,startRepeat,pendingRepeat,resumeRepeat,repeatElapsed,repeatRingSegments} from '../gift-repeat.mjs';
const gift=['🌹','rose',20,'rose','normal'];
const record={scope:'room-session-user-paid',gift,recipientUid:'other',recipientName:'friend',quantity:4,cost:80,expires:3000};
const context={scope:record.scope,people:[{uid:'other'}],userId:'me',allowSelf:false,blocked:false,pickerOpen:false};
test('3 second repeat expires, scope lock or missing recipient prevents replay',()=>{
 assert.equal(giftRepeatMs,3000);assert.equal(repeatSeconds(record,0),3);assert.equal(repeatSeconds(record,2999),1);assert.equal(repeatSeconds(record,3000),0);
 assert(repeatMatches(record,context,2999));
 assert(!repeatMatches(record,context,3000));assert(!repeatMatches(record,{...context,scope:'other account'},1));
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

test('receipt starts immediately, wall clock circumference and pending tap preserve explicit intent',()=>{
 const active=startRepeat(record,1000);assert.equal(active.expires,4000);
 assert.equal(repeatElapsed(active,1000),0);assert.equal(repeatElapsed(active,2500),.5);assert.equal(repeatElapsed(active,4000),1);
 assert.equal(repeatRingSegments(.5).filter(x=>x.elapsed).length,30);
 assert.equal(repeatRingSegments(1).filter(x=>x.elapsed).length,60);
 const pending=pendingRepeat(active,3999);assert.equal(pending.pending,true);assert.equal(pending.recipientUid,'other');assert.equal(pending.cost,80);assert.equal(pending.quantity,4);
 assert.equal(pendingRepeat(pending,4000),null);assert.equal(pendingRepeat(active,4000),null);
 assert(repeatMatches(pending,context,9000));assert(!repeatMatches(pending,{...context,scope:'left room'},9000));
 assert.equal(resumeRepeat(pending,4000),null);assert.equal(resumeRepeat(pending,3999).expires,4000);
 assert.equal(startRepeat(pending,5000).expires,8000);
 const app=readFileSync(new URL('../App.js',import.meta.url),'utf8'),panel=readFileSync(new URL('../RoomControls.js',import.meta.url),'utf8');
 assert.doesNotMatch(app,/repeatQueueOverlap|activeRepeatOverlap|activateRepeat/);
 assert.match(app,/repeatGift\.pending\|\|repeatCountdown>0/);
 assert.match(panel,/zIndex:180,elevation:36/);assert.doesNotMatch(panel,/room-repeat-dismiss|room-repeat-reopen/);
});

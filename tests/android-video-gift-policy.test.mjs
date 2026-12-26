import test from 'node:test';
import assert from 'node:assert/strict';
import {hostOnlyVideoGift,filterVideoGiftRecipients,validVideoGiftTarget,ANDROID_HOST_FINANCE_V2} from '../android-video-gift-policy.mjs';
const people=[{uid:'host'},{uid:'video-guest'},{uid:'other-host'}];
const video={audio:false,version:ANDROID_HOST_FINANCE_V2,ownerUid:'host'};
test('enabled Android v2 video targets only actual host; explicit guest never redirects',()=>{
 assert.deepEqual(filterVideoGiftRecipients(people,video),[{uid:'host'}]);
 assert.equal(validVideoGiftTarget('video-guest',video),false);
 assert.equal(validVideoGiftTarget('other-host',video),false);
 assert.equal(validVideoGiftTarget('host',video),true);
 assert.equal(validVideoGiftTarget(null,video),true);
 assert.deepEqual(filterVideoGiftRecipients(people,{...video,ownerUid:'other-host'}),[{uid:'other-host'}]);
});
test('legacy and voice keep actual recipients including seated guests',()=>{
 for(const p of [{...video,audio:true},{...video,version:null}]){
  assert.equal(hostOnlyVideoGift(p.audio,p.version),false);
  assert.deepEqual(filterVideoGiftRecipients(people,p),people);
  assert.equal(validVideoGiftTarget('video-guest',p),true);
 }
});

test('repeat shortcut cannot preserve a guest recipient across the v2 switch',async()=>{
 const {repeatMatches}=await import('../gift-repeat.mjs');
 const record={scope:'legacy',recipientUid:'video-guest',expires:8000,gift:['🌹','rose',20,'rose','normal'],quantity:1,cost:20};
 const oldContext={scope:'legacy',people,userId:'sender',allowSelf:false,blocked:false,pickerOpen:false};
 assert(repeatMatches(record,oldContext,1));
 assert(!repeatMatches(record,{...oldContext,scope:'v2',people:filterVideoGiftRecipients(people,video)},1));
 const app=(await import('node:fs')).readFileSync(new URL('../App.js',import.meta.url),'utf8');
 assert.match(app,/function openGifts\(uid\)\{\s*if\(!validVideoGiftTarget/);
 assert.match(app,/function selectGiftRecipient\(uid\)\{[\s\S]*?if\(!validVideoGiftTarget/);
 assert.match(app,/giftPeople=filterVideoGiftRecipients/);
 assert.match(app,/repeatScope=JSON\.stringify\(\[[^\n]*financeVersion\?\?null/);
 assert.match(app,/snapshot\.androidFinancePolicyVersion\?\?null/);
 assert.match(app,/if\(!validVideoGiftTarget\(recipientUid,videoGiftPolicy\)\)/);
});

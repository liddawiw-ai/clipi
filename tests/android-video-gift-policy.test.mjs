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

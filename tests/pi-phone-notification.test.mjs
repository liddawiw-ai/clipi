import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationDestination} from '../notification-model.mjs';
import {communityPath} from '../community-path.mjs';
import {readFileSync} from 'node:fs';

test('Pi notification payload cannot open any phone account private destination',()=>{
  assert.deepEqual(notificationDestination({kind:'piRelay',recipient:'phone'}),{page:'piRelay'});
  for(const target of ['pi:other-user','private-message','room','https://malicious.test'])
    assert.deepEqual(notificationDestination({kind:'piRelay',target,id:'private'}),{page:'piRelay'});
  assert.deepEqual(notificationDestination({kind:'message',target:'phone-friend'}),{page:'message',target:'phone-friend'});
  assert.deepEqual(notificationDestination({kind:'ownerNotice',target:'notice'}),{page:'inbox'});
});
test('Android relay operations use authenticated community endpoint; Pi-only operations never route through it',()=>{
  for(const op of ['phonePiStatus','phonePiCode','phonePiRevoke'])
    assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
  for(const op of ['piPhoneStatus','piPhonePair','piPhoneRevoke'])
    assert.equal(communityPath('/account-number',{op}),'/account-number');
});
test('relay code is tied to registered account token, and taps check current recipient',()=>{
  const hook=readFileSync(new URL('../SocialNotifications.js',import.meta.url),'utf8');
  const app=readFileSync(new URL('../App.js',import.meta.url),'utf8');
  const view=readFileSync(new URL('../PhonePiLinkSettings.js',import.meta.url),'utf8');
  assert.match(hook,/data\.recipient!==uid/);
  assert.match(hook,/registeredDevice\?\.uid===uid/);
  assert.match(hook,/event\.request\.content\.data\.kind!=='piRelay'/);
  assert.match(app,/if\(data\?\.kind==='piRelay'\)\{openNotification\(data\);return;\}/);
  assert.match(app,/if\(targetPage==='piRelay'\)\{/);
  assert.match(view,/op==='phonePiCode'\?\{consent:true\}/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CHAT_PHOTO_MAX_EDGE,CHAT_PHOTO_MAX_BYTES,chatPhotoData,isChatPhoto,isChatPhotoId,chatDraftValid,sameChatDraft} from '../chat-photo.mjs';
import {communityPath} from '../community-path.mjs';
import {ui,setInterfaceLanguage} from '../interface-language.mjs';
import {roomChatRows} from '../room-gift-presentation.mjs';
const example='data:image/jpeg;base64,/9j/AA==';
const photoId='01234567-89ab-4cde-8f01-23456789abcd';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('chat photo input rejects remote URLs, wrong MIME and oversized data; sender may submit a photo-only message',()=>{
  assert.equal(CHAT_PHOTO_MAX_BYTES,307200);assert.equal(CHAT_PHOTO_MAX_EDGE,1280);
  assert.equal(chatPhotoData('/9j/AA=='),example);
  assert.equal(isChatPhoto(example),true);
  for(const other of ['https://example.com/image.jpg','data:image/png;base64,/9j/AA==','data:image/jpeg;base64,abcd','data:image/jpeg;base64,/9j/!A==']){
    assert.equal(isChatPhoto(other),false);assert.equal(chatDraftValid('caption',other,1000),false);
  }
  assert.equal(chatPhotoData('/9j/'+'A'.repeat(409600)),null);
  assert.equal(chatDraftValid('',example,500),true);
  assert.equal(chatDraftValid('hello',null,1000),true);
  assert.equal(chatDraftValid('  ',null,500),false);
  assert.equal(chatDraftValid('a'.repeat(501),example,500),false);
});
test('photo identifiers and retrieval stay on authenticated mobile-community routes; public routes and text sends remain unchanged',()=>{
  assert.ok(isChatPhotoId(photoId));
  assert.equal(isChatPhotoId('https://example.com/secret.jpg'),false);
  assert.equal(communityPath('/account-number',{op:'dmPhoto',peer:'friend',photoId}),'/mobile-community/account-number');
  assert.equal(communityPath('/room-control',{op:'roomPhoto',roomId:'room',session:'login',photoId}),'/mobile-community/room-control');
  assert.equal(communityPath('/account-number',{op:'dmSend'}),'/mobile-community/account-number');
  assert.equal(communityPath('/room-control',{op:'message'}),'/mobile-community/room-control');
  assert.equal(communityPath('/unrelated',{op:'dmPhoto'}),'/unrelated');
});
test('retry same DM draft preserves nonce but new photo or caption uses a fresh nonce',()=>{
  const previous={body:'caption',photo:example,nonce:'one'};
  assert.equal(sameChatDraft(previous,'caption',example),true);
  assert.equal(sameChatDraft(previous,'new caption',example),false);
  assert.equal(sameChatDraft(previous,'caption',null),false);
});
test('room photo-only rows appear in ordinary chat, while existing blocks still filter them',()=>{
  const row={id:101,userUid:'friend',text:'',photoId};
  assert.deepEqual(roomChatRows([], [row], [], []),[{key:'room:101',message:row}]);
  assert.deepEqual(roomChatRows([], [row], [], ['friend']),[]);
});
test('copy remains available for user content and not for app-owned labels',()=>{
  const dm=code('DirectMessages.js'),app=code('App.js'),hub=code('ClipiHub.js'),room=code('RoomLiveChat.js');
  assert.match(dm,/Text selectable style=\{s.message\}/);
  assert.match(dm,/Text selectable=\{false\} style=\{s.actionText\}/);
  assert.match(app,/appText\('نسخ الرسالة'\).*copyText\(m.text\)/);
  assert.match(app,/appText\('نسخ الاسم'\).*copyText\(m.userName\)/);
  assert.match(hub,/Text selectable=\{false\} numberOfLines=\{1\} style=\{\[s.dockLabel/);
  assert.match(hub,/Text selectable style=\{\[s.profileName/);
  assert.match(code('PolicySheet.js'),/Text key=\{line\} selectable/);
  assert.match(room,/ProtectedChatPhoto compact/);
});
test('actual chat components reference vetted input and protected fetch; photo request does not replace room snapshot',()=>{
  const dm=code('DirectMessages.js'),app=code('App.js'),loader=code('useRoomSession.js'),photo=code('ChatPhoto.js');
  assert.match(dm,/pickPhoto/);assert.match(dm,/op:'dmSend',peer:peer.uid,body,nonce,.+photo/);
  assert.match(dm,/op:'dmPhoto',peer:peer.uid,photoId/);
  assert.match(app,/membership\.act\('message',\{text,.*photo/);
  assert.match(app,/membership\.act\('roomPhoto',\{photoId\},signal\)/);
  assert.match(loader,/if\(\['roomPhoto',.*\]\.includes\(op\)\)return data/);
  assert.match(photo,/cachePolicy="none"/);
  assert.doesNotMatch(photo,/Clipboard|https:\/\//);
  setInterfaceLanguage('en');assert.equal(ui('إرفاق صورة'),'Attach photo');
  assert.equal(ui('حذف المرفق'),'Remove attachment');
});

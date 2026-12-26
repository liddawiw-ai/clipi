import test from 'node:test';
import assert from 'node:assert/strict';
import {chatStickers,validSticker,stickerText,stickerCaption,chatEmoji,appendEmoji,quickChatPayload,stickerLabels} from '../../chat-stickers.mjs';
import {stickerArt} from '../chat-sticker-art.mjs';
test('fixed eight original local images, prototype and URL rejected, fallback old client body preserved',()=>{
 assert.equal(Object.keys(chatStickers).length,8);
 for(const [id,emoji] of Object.entries(chatStickers)){
  assert.ok(validSticker(id));assert.equal(stickerText('',id),emoji);
  assert.equal(stickerCaption(emoji,id),'');assert.equal(stickerCaption('caption',id),'caption');
  const data=Buffer.from(stickerArt[id].split(',')[1],'base64');
  assert.equal(data.subarray(1,4).toString(),'PNG');assert.equal(data.readUInt32BE(16),128);assert.equal(data.readUInt32BE(20),128);
 }
 for(const id of [null,undefined,'__proto__','constructor','https://example.invalid',{},[]])assert.equal(validSticker(id),false);
 assert.equal(stickerText('plain',null),'plain');assert.equal(stickerCaption('plain',null),'plain');
});
test('emoji appends without splitting unicode or exceeding existing message limits',()=>{
 assert.equal(chatEmoji.length,36);assert.equal(appendEmoji('abc','😂',5),'abc😂');
 assert.equal(appendEmoji('abc','😂',4),'abc');assert.equal(appendEmoji('abc','<script>',500),'abc');
});
test('picker and cancellation labels cover all thirty Clipi interfaces immediately',()=>{
 const languages=['ar','en','zh-Hans','zh-Hant','es','fr','de','pt','it','tr','ru','uk','pl','nl','fa','ur','he','hi','bn','ta','id','ms','fil','vi','th','ja','ko','sw','el','ro'];
 for(const lang of languages){const labels=stickerLabels(lang);assert.equal(labels.length,4);assert.ok(labels.every(x=>typeof x==='string'&&x.length));if(lang!=='en')assert.notDeepEqual(labels,stickerLabels('en'));}
});

test('one-tap quick payload is independent of draft text and photo and rejects unknown selections',()=>{
 for(const emoji of chatEmoji)assert.deepEqual(quickChatPayload('emoji',emoji),{text:emoji,stickerId:null});
 for(const id of Object.keys(chatStickers))assert.deepEqual(quickChatPayload('sticker',id),{text:'',stickerId:id});
 for(const invalid of [null,'constructor','https://example.invalid','<script>'])assert.equal(quickChatPayload('sticker',invalid),null);
 assert.equal(quickChatPayload('emoji','custom'),null);
 assert.equal(quickChatPayload('photo','happy'),null);
});

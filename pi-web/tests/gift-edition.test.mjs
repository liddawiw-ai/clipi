import test from 'node:test';
import assert from 'node:assert/strict';
import {sameGiftEdition,giftEditionMessage} from '../gift-edition.mjs';
test('gift eligibility is limited to sender account edition without merging identity',()=>{
  assert.equal(sameGiftEdition('pi:sender','pi:recipient'),true);
  assert.equal(sameGiftEdition('phoneSender','phoneRecipient'),true);
  assert.equal(sameGiftEdition('pi:sender','phoneRecipient'),false);
  assert.equal(sameGiftEdition('phoneSender','pi:recipient'),false);
  for(const recipient of [null,undefined,'',123])assert.equal(sameGiftEdition('pi:sender',recipient),false);
  assert.equal(sameGiftEdition(undefined,'pi:recipient'),false);
});
test('gift restriction has a clear Arabic and English message',()=>{
  assert.match(giftEditionMessage('ar-JO'),/نفس النسخة/);
  assert.match(giftEditionMessage('en'),/same edition/);
});

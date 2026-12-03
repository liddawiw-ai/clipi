import assert from 'node:assert/strict';
import test from 'node:test';
import {roomGiftRecipient} from '../room-gift-recipient.mjs';

const host = {uid:'host'};
const guest = {uid:'guest'};
const audience = {uid:'audience'};
const people = [guest, host, audience];

test('a viewer sends to the host by default, and a host can send to a guest', () => {
  assert.equal(roomGiftRecipient(people, {ownerUid:'host',userId:'guest'}), host);
  assert.equal(roomGiftRecipient(people, {ownerUid:'host',userId:'host'}), guest);
  assert.equal(roomGiftRecipient([host], {ownerUid:'host',userId:'host'}), null);
});

test('an explicit recipient cannot silently change to another user', () => {
  const context = {ownerUid:'host',userId:'guest',targetUid:'audience'};
  assert.equal(roomGiftRecipient(people, context), audience);
  assert.equal(roomGiftRecipient([guest, host], context), null);
});

test('only the existing PK host mode permits selecting oneself', () => {
  const context = {ownerUid:'host',userId:'host',targetUid:'host'};
  assert.equal(roomGiftRecipient(people, context), null);
  assert.equal(roomGiftRecipient(people, {...context, allowSelf:true}), host);
});

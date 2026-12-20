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

test('self-support is available only when the caller is the host and permits it', () => {
  const context = {ownerUid:'host',userId:'host',targetUid:'host'};
  assert.equal(roomGiftRecipient(people, context), null);
  assert.equal(roomGiftRecipient(people, {...context, allowSelf:true}), host);
});

test('an ordinary host can deliberately gift themselves without becoming the default recipient', () => {
  const context = {ownerUid:'host',userId:'host',allowSelf:true,defaultToSelf:false};
  assert.equal(roomGiftRecipient(people, context), guest);
  assert.equal(roomGiftRecipient([host], context), null);
  assert.equal(roomGiftRecipient([host], {...context,targetUid:'host'}), host);
  assert.equal(roomGiftRecipient(people, {...context,defaultToSelf:true}), host);
});

test('a joined host can explicitly select themselves while the room roster omits them', () => {
  const context = {ownerUid:'host', userId:'host', allowSelf:true, defaultToSelf:false, selfRecipient:host};
  assert.equal(roomGiftRecipient([guest], {...context,targetUid:'host'}), host);
  assert.equal(roomGiftRecipient([guest], context), guest);
  assert.equal(roomGiftRecipient([guest], {...context,targetUid:'host',selfRecipient:null}), null);
  assert.equal(roomGiftRecipient([guest], {...context,targetUid:'host',allowSelf:false}), null);
  assert.equal(roomGiftRecipient([guest], {...context,targetUid:'host',ownerUid:'someone-else'}), null);
});

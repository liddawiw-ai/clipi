import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifiedTrialGiftOutcome} from '../room-gift-presentation.mjs';
const expected={nonce:'request',gift:'fixture',cost:20};
test('owner preview presents only validated server outcome including zero; no local reward calculation',()=>{
  const base={...expected,hostShare:14,platformShare:4};
  assert.deepEqual(verifiedTrialGiftOutcome({...base,multiplier:0,award:0},expected),{multiplier:0,award:0,hostShare:14,platformShare:4});
  assert.equal(verifiedTrialGiftOutcome({...base,multiplier:10,award:200},expected).award,200);
  for(const x of [{nonce:'other'},{gift:'other'},{cost:21},{multiplier:1.5},{award:-1},{award:2000},{hostShare:null}])
    assert.equal(verifiedTrialGiftOutcome({...base,multiplier:10,award:200,...x},expected),null);
});
test('actual room shows local, owner-only, trial-labelled result and existing shares without additional send',()=>{
  const source=readFileSync(new URL('../App.js',import.meta.url),'utf8');
  assert.match(source,/membership.act\('luckGiftTest',\{nonce,gift:gift\[1\],cost:gift\[2\]\}\)/);
  assert.match(source,/verifiedTrialGiftOutcome\(receipt,\{nonce,gift:gift\[1\],cost:gift\[2\]\}\)/);
  assert.match(source,/trialGiftOutcome.userId===userId&&trialGiftOutcome.roomId===room.id&&membership.state\?\.luckTest/);
  assert.match(source,/testID="owner-trial-gift-result" pointerEvents="none"/);
  assert.match(source,/المكافأة.*fmt\(trialGiftOutcome.award\)/);
  assert.match(source,/للمضيف.*fmt\(trialGiftOutcome.hostShare\).*للتطبيق.*fmt\(trialGiftOutcome.platformShare\)/);
});

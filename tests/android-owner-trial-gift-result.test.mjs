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
  assert.match(source,/<OwnerTrialGiftResult key=\{trialGiftOutcome.nonce\} outcome=\{trialGiftOutcome\}/);
  const panel=readFileSync(new URL('../RoomControls.js',import.meta.url),'utf8');
  assert.match(panel,/testID="owner-trial-gift-result" pointerEvents="box-none"/);
  assert.match(panel,/المكافأة.*outcome.award.toLocaleString/);
  assert.match(panel,/const \[expanded,setExpanded\]=useState\(false\)/);
  assert.match(panel,/testID="owner-trial-gift-details".*accessibilityState=\{\{expanded\}\}/);
  assert.match(panel,/expanded&&<View testID="owner-trial-gift-split"/);
  assert.match(panel,/للمضيف.*outcome.hostShare.toLocaleString/);
  assert.match(panel,/للتطبيق.*outcome.platformShare.toLocaleString/);
  assert.match(source,/const text=appText\(gift\[1\]\).*fmt\(receipt.award\)\+' 💎';/);
  assert.doesNotMatch(source,/fmt\(receipt.hostShare\)|fmt\(receipt.platformShare\)/);
});

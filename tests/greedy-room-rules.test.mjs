import assert from 'node:assert/strict';
import test from 'node:test';
import {roomWheelFoods, selectRoomWheelResult, wheelLandingAngle, wheelSectorAngle} from '../greedy-room-rules.mjs';

const food = name => roomWheelFoods.findIndex(([, label]) => label === name);
const fish = food('سمك');
const tomato = food('طماطم');
const shrimp = food('جمبري');
const steak = food('ستيك');

test('replaces an unaffordable result with the least expensive eligible wagered result', () => {
  const stakes = {[fish]:5000, [tomato]:5000, [shrimp]:5000, [steak]:5000};
  assert.deepEqual(selectRoomWheelResult(fish, stakes, 200_000), {winner:tomato, payout:25_000});
  delete stakes[tomato];
  assert.deepEqual(selectRoomWheelResult(fish, stakes, 200_000), {winner:shrimp, payout:50_000});
});

test('keeps the original result if affordable and pays the full multiplier, including at the cap', () => {
  const stakes = {[steak]:5000, [tomato]:5000};
  assert.deepEqual(selectRoomWheelResult(steak, stakes, 200_000), {winner:steak, payout:125_000});
  assert.deepEqual(selectRoomWheelResult(steak, stakes, 125_000), {winner:steak, payout:125_000});
});

test('an empty outcome pays nothing when no wagered outcome is affordable', () => {
  assert.deepEqual(selectRoomWheelResult(fish, {[fish]:5000}, 200_000), {winner:0, payout:0});
  assert.deepEqual(selectRoomWheelResult(fish, Array(8).fill(50_000), 200_000), {winner:null, payout:0});
});

test('invalid counts cannot increase a hypothetical prize budget', () => {
  assert.throws(() => selectRoomWheelResult(fish, {}, NaN), RangeError);
  assert.throws(() => selectRoomWheelResult(fish, {[fish]:-1}, 200_000), RangeError);
});

test('every winning sector comes to rest directly beneath the fixed top pointer', () => {
  for (let winner = 0; winner < roomWheelFoods.length; winner++) {
    const sector = wheelSectorAngle(winner, roomWheelFoods.length);
    const landing = wheelLandingAngle(winner, roomWheelFoods.length);
    assert.equal((sector + landing) % 360, 0);
  }
  assert.equal(wheelLandingAngle(null, roomWheelFoods.length), 0);
});

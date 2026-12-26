import test from 'node:test';
import assert from 'node:assert/strict';
import {configureGiftPlayer,watchGiftPlayer} from '../gift-playback.mjs';
test('native voice/video room gift sound mixes with call and retries once when ready, then disposes',()=>{
  const listeners={};let starts=0,pauses=0,ends=0,errors=0;
  const player={playing:false,currentTime:0,status:'loading',play(){starts++;},pause(){pauses++;},addListener(key,handler){listeners[key]=handler;return{remove(){delete listeners[key]}}}};
  configureGiftPlayer(player,false);assert.equal(player.audioMixingMode,'mixWithOthers');assert.equal(player.volume,1);assert.equal(player.muted,false);
  const stop=watchGiftPlayer(player,{onDone:()=>ends++,onUnavailable:()=>errors++});
  listeners.statusChange({status:'readyToPlay'});listeners.statusChange({status:'readyToPlay'});assert.equal(starts,2);
  listeners.playToEnd();listeners.playToEnd();listeners.statusChange({status:'error'});
  assert.equal(ends,1);assert.equal(errors,0);stop();assert.equal(pauses,1);assert.deepEqual(listeners,{});
});

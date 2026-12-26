import test from 'node:test';
import assert from 'node:assert/strict';
import {startGiftAudio} from '../gift-playback.mjs';
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(blocked=false){
  let play=0,pause=0,started=0,stopped=0,audible=0;
  const events=new EventTarget(),audio=new EventTarget();
  Object.assign(audio,{readyState:1,currentTime:0,duration:12,play:async()=>{play++;if(blocked)throw Object.assign(Error('Blocked'),{name:'NotAllowedError'});},pause:()=>pause++,removeAttribute(){},load(){}});
  const ctx={state:'running',destination:{},decodeAudioData:async()=>({duration:12}),createBufferSource:()=>({connect(){},disconnect(){},start(){started++;},stop(){stopped++;}}),createGain:()=>({connect(){},disconnect(){},gain:{}})};
  const dispose=startGiftAudio({source:'/gift.mp3',startedAt:0,now:()=>1000,events,audioFactory:()=>audio,context:()=>ctx,fetcher:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}),onAudible:()=>audible++});
  return {events,audio,ctx,dispose,counts:()=>({play,pause,started,stopped,audible}),unblock:()=>{blocked=false}};
}
test('native gift audio starts at full media level, seeks without a WebAudio graph and disposes',async()=>{
  const f=fixture();await flush();assert.equal(f.audio.volume,1);assert.equal(f.audio.currentTime,1);
  assert.deepEqual(f.counts(),{play:1,pause:0,started:0,stopped:0,audible:1});f.dispose();assert.equal(f.counts().pause,1);
});
test('autoplay rejection uses original buffer once; context interruption permits a native gesture retry without doubling',async()=>{
  const f=fixture(true);await flush();await flush();assert.equal(f.counts().started,1);
  f.events.dispatchEvent(new Event('pointerup'));await flush();assert.equal(f.counts().started,1);
  f.ctx.state='suspended';f.unblock();f.events.dispatchEvent(new Event('pointerup'));await flush();
  assert.equal(f.counts().stopped,1);assert.equal(f.counts().play,2);assert.equal(f.counts().audible,2);f.dispose();
});

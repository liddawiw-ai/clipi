import test from 'node:test';
import assert from 'node:assert/strict';
import {createGalaxyAudioFallback,galaxyAudioSourcePolicy} from './galaxy-wing-audio.mjs';
import {galaxyWingOriginalAudioBase64} from './galaxy-wing-original-audio.mjs';

test('the exact owner movie uses native original sound, ignoring only its stale separate audio field',()=>{
  assert.deepEqual(galaxyAudioSourcePolicy(true,'obsolete.mp3',false,false),{useSeparate:false,videoMuted:false,useMediaElementBoost:false});
  assert.equal(galaxyAudioSourcePolicy(true,'obsolete.mp3',true,false).videoMuted,true);
  assert.equal(galaxyAudioSourcePolicy(true,null,false,true).videoMuted,true);
  assert.deepEqual(galaxyAudioSourcePolicy(false,'other.mp3',false,false),{useSeparate:true,videoMuted:true,useMediaElementBoost:false});
  assert.equal(galaxyAudioSourcePolicy(false,null,false,false).videoMuted,false);
});
function rig(){
  const starts=[],stops=[],states=[],contexts=new Set();
  let decodes=0;
  const context={
    state:'running',destination:{},addEventListener(name,fn){contexts.add(fn);},removeEventListener(name,fn){contexts.delete(fn);},
    async decodeAudioData(bytes){assert.equal(bytes.byteLength,2);decodes++;return {duration:12.011};},
    createBufferSource(){return {connect(){},disconnect(){},start(when,offset){starts.push([when,offset])},stop(){stops.push(1)}}},
    createGain(){return {gain:{value:0},connect(){},disconnect(){}}},
    notify(){for(const fn of contexts)fn();}
  };
  const video={paused:false,seeking:false,readyState:4,currentTime:1.5};
  const c=createGalaxyAudioFallback({video,contextProvider:()=>context,onAudible:value=>states.push(value),loadBytes:()=>new Uint8Array([1,2]).buffer});
  return {context,video,c,starts,stops,states,get decodes(){return decodes}};
}
test('one original track starts at actual playhead and stops/restarts when waiting or room muted',async()=>{
  const x=rig();
  await Promise.all([x.c.play(),x.c.play()]);
  assert.deepEqual(x.starts,[[0,1.5]]);
  x.c.stop();assert.equal(x.stops.length,1);
  x.video.currentTime=4.2;
  await x.c.play();
  assert.deepEqual(x.starts,[[0,1.5],[0,4.2]]);
  assert.equal(x.decodes,1);
  x.c.dispose();assert.equal(x.stops.length,2);
  await x.c.play();assert.equal(x.starts.length,2);
});
test('an interrupted iOS audio context stops the fallback and resumes at the media clock',async()=>{
  const x=rig();await x.c.play();
  x.context.state='interrupted';x.context.notify();assert.equal(x.stops.length,1);
  x.video.currentTime=7.2;
  x.context.state='running';x.context.notify();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(x.starts,[[0,1.5],[0,7.2]]);
  x.c.dispose();
});
test('the original fallback is an AAC-only MP4 container and carries no synthesized sound',()=>{
  const bytes=Buffer.from(galaxyWingOriginalAudioBase64,'base64');
  assert.ok(bytes.length>200000&&bytes.length<220000);
  assert.equal(bytes.subarray(4,8).toString(),'ftyp');
  assert.ok(bytes.includes(Buffer.from('mp4a')));
  assert.equal(bytes.includes(Buffer.from('avc1')),false);
});

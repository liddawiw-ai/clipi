import test from 'node:test';
import assert from 'node:assert/strict';
import {monitorMicrophone} from '../microphone-recovery.mjs';

function fixture(status){
  let publication=status==='waiting'?{}:status==='muted'?{isMuted:true}:undefined;
  const tasks=new Map(),readiness=[],events=new Map();let seq=0,calls=0,foreground=true;
  const input=Object.assign(new EventTarget(),{enabled:true,muted:false,readyState:'live'});
  const participant={getTrackPublication:()=>publication,on:(event,fn)=>events.set(event,fn),off:event=>events.delete(event)};
  const monitor=monitorMicrophone({participant,source:'microphone',foreground:()=>foreground,onReady:value=>readiness.push(value),
    publish:async()=>{calls++;publication={track:{mediaStreamTrack:input}};},
    schedule:fn=>{tasks.set(++seq,fn);return seq},cancel:id=>tasks.delete(id)});
  return {monitor,readiness,tasks,get calls(){return calls},input,set foreground(value){foreground=value},set publication(value){publication=value}};
}
test('stalled publication without local audio can retry when capture is wanted',async()=>{
  const f=fixture('waiting');assert.equal(f.readiness.at(-1),false);
  await f.monitor.retry();assert.equal(f.calls,1);assert.equal(f.readiness.at(-1),true);f.monitor.stop();
});
test('muted or hidden mic is never reopened by recovery',async()=>{
  const a=fixture('muted');await a.monitor.retry();assert.equal(a.calls,0);a.monitor.stop();
  const b=fixture('waiting');b.foreground=false;await b.monitor.retry();assert.equal(b.calls,0);b.monitor.stop();
});
test('disabled live input is not reported as healthy',async()=>{
  const f=fixture('waiting');f.input.enabled=false;f.publication={track:{mediaStreamTrack:f.input}};
  f.monitor.refresh();assert.equal(f.readiness.at(-1),false);
  f.input.enabled=true;f.monitor.refresh();assert.equal(f.readiness.at(-1),true);f.monitor.stop();
});

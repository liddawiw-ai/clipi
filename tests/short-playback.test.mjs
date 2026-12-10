import assert from 'node:assert/strict';
import test from 'node:test';
import {createShortPlayback,stopShortPlayback,shortBufferReady,shortBufferTarget} from '../short-playback.mjs';

test('a swipe or a route change silences the old player before a successor starts',()=>{
  const feed=createShortPlayback(),profile=createShortPlayback(),events=[];
  const player=id=>({start:()=>events.push('play '+id),stop:()=>events.push('stop '+id)});
  const first=player('first'),second=player('second'),third=player('third');
  feed.select('a');feed.focus();
  const detach=feed.attach('a',first);
  feed.attach('b',second);feed.attach('c',third);
  feed.select('b');feed.select('c');
  assert.deepEqual(events,['play first','stop first','play second','stop second','play third']);
  assert.ok(!feed.owns(first)&&!feed.owns(second)&&feed.owns(third));
  stopShortPlayback();
  assert.equal(events.at(-1),'stop third');
  feed.select('a');
  assert.ok(!feed.isSelected('a'));
  profile.select('a');profile.focus();profile.attach('a',player('profile'));
  detach();feed.blur();
  assert.equal(events.at(-1),'play profile');
  profile.blur();
  assert.equal(events.at(-1),'stop profile');
});

test('Android requires buffered frames before starting or resuming a video',()=>{
  const ready=options=>shortBufferReady({position:0,duration:20,waited:0,target:1.75,...options});
  assert.equal(ready({buffered:0.5}),false);
  assert.equal(ready({buffered:1.75}),true);
  assert.equal(ready({buffered:7,position:6,target:2.5}),false);
  assert.equal(ready({buffered:20,position:19.4,target:2.5}),true);
  assert.equal(ready({buffered:0.7,waited:4500}),true);
  assert.equal(ready({buffered:0,waited:10000}),false);
});

test('fast connections can start earlier while slow connections and refills keep a reserve',()=>{
  assert.equal(shortBufferTarget({resuming:false,measuredRate:2}),0.8);
  assert.equal(shortBufferTarget({resuming:false,measuredRate:0.9}),1.75);
  assert.equal(shortBufferTarget({resuming:true,measuredRate:2}),2.5);
});

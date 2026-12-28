import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shortPreloadWindow,warmShortIds,shortSourceKinds,shortSourceKind,failShortSource,coalescePending,canWarmShort} from '../short-playback.mjs';
const rows=['a','b','c','d','e'].map(id=>({id,allowDownload:true}));
const plan=(active,previous,settled,enabled=true)=>[...warmShortIds(rows,active,previous,settled,enabled)];
test('cold entry: old shell allocated 2/3 decoders, new startup allocates current only; first frame warms forward once',()=>{
 assert.equal(rows.filter((_,i)=>shortPreloadWindow(i,0,true)).length,2);
 assert.equal(rows.filter((_,i)=>shortPreloadWindow(i,2,true)).length,3);
 assert.deepEqual(plan(0,null,null),[]);
 assert.deepEqual(plan(2,null,null),[]);
 assert.deepEqual(plan(0,null,'a'),['b']);
 assert.deepEqual(plan(2,null,'c'),['d']);
});
test('swipes reuse an already warm next decoder and retain prior adjacent player without starting a third before first frame',()=>{
 assert.deepEqual(plan(1,'a','a'),['a']);
 assert.deepEqual(plan(1,'a','b'),['a','c']);
 assert.deepEqual(plan(2,'b','b'),['b']);
 assert.deepEqual(plan(2,'b','c'),['b','d']);
 assert.deepEqual(plan(1,'c','c'),['c']);
 assert.deepEqual(plan(1,'c','b'),['c']);
 assert.deepEqual(plan(1,'a','b',false),[]);
});
test('protected series, ordinary opt-out videos, and photos never prepare adjacent decoders',()=>{
 for(const row of [{id:'x',kind:'viewer-zero-founder',ownerPlayback:true},{id:'x',kind:'viewer-zero-redirect'},{id:'x',photoCount:1},{id:'x',allowDownload:false}]) {
  assert.equal(canWarmShort(row),false);
  assert.deepEqual([...warmShortIds([rows[0],row],0,null,'a',true)],[]);
  assert.deepEqual([...warmShortIds([row,rows[1]],1,'x','b',true)],[]);
 }
 assert.equal(canWarmShort(rows[0]),true);
});
test('verified progressive plays first; HLS retained for legacy, alternate once then manual retry, paid grant has no raw fallback',()=>{
 assert.deepEqual(shortSourceKinds({streamReady:1,progressiveReady:1}),['progressive','stream']);
 assert.deepEqual(shortSourceKinds({streamReady:true}),['stream','progressive']);
 assert.deepEqual(shortSourceKinds({streamReady:true},{android:true,preferOriginal:true}),['progressive']);
 assert.deepEqual(shortSourceKinds({streamReady:true,progressiveReady:true},{protectedGrant:true}),['protected']);
 const kinds=shortSourceKinds({streamReady:1});
 const first=failShortSource(kinds,[],shortSourceKind(kinds,[]));
 assert.deepEqual(first,{failed:['stream'],exhausted:false});
 const next=shortSourceKind(kinds,first.failed);assert.equal(next,'progressive');
 assert.deepEqual(failShortSource(kinds,first.failed,next),{failed:['stream','progressive'],exhausted:true});
 assert.equal(shortSourceKind(kinds,[]),'stream'); // only explicit retry resets
});
test('same pending metadata request reused across swipe-back; different account/revision isolated; fresh visit gets fresh data',async()=>{
 const ref={current:null};let calls=0,release;
 const first=coalescePending(ref,'a:id:1',()=>{calls++;return new Promise(r=>release=r);});
 const revisit=coalescePending(ref,'a:id:1',()=>{calls++;return Promise.resolve(0);});
 assert.equal(first,revisit);await Promise.resolve();assert.equal(calls,1);
 release(7);assert.equal(await revisit,7);
 const next=coalescePending(ref,'a:id:1',()=>{calls++;return 8;});
 assert.equal(await next,8);assert.equal(calls,2);
 const a=coalescePending(ref,'a:id:2',()=>9),b=coalescePending(ref,'b:id:2',()=>10);
 assert.notEqual(a,b);assert.deepEqual(await Promise.all([a,b]),[9,10]);
});
test('native entry preserves single surface + foreground watch, defers prefetch and avoids full listener reattachment',()=>{
 const home=readFileSync(new URL('../ShortVideoHome.js',import.meta.url),'utf8');
 const media=readFileSync(new URL('../ShortMedia.js',import.meta.url),'utf8');
 const watch=readFileSync(new URL('../useWatchVisit.js',import.meta.url),'utf8');
 assert.match(home,/warmShortIds\(items,active,warmHistory.current.previous,settledClip,playable&&!editorOpen\)/);
 assert.match(home,/preloadReady=\{warmIds.has\(item.id\)\}/);
 assert.match(home,/const mountPlayer=isCurrent\|\|\(playable&&preloadReady&&!preloadFailed\)/);
 assert.match(home,/mountedSurface=\{isCurrent&&playable\}/);
 assert.match(home,/if\(!isCurrent\)\{setPreloadFailed\(true\);return;\}/);
 assert.match(home,/if\(seriesPlayback\)\{onSeriesError\?\.\(\);return;\}/);
 assert.match(home,/coalescePending\(pendingState,viewer\?\.uid/);
 assert.match(media,/\},\[player,playback,clipId\]\)/);
 assert.match(media,/\},\[active,player,playback,clipId,source\]\)/);
 assert.match(watch,/active&&viewer\?\{id:nonce\(\)/);
 assert.match(watch,/!playback.isSelected\(clip\)/);
 assert.match(watch,/session.sending/);
 assert.match(watch,/visit:session.id/);
});

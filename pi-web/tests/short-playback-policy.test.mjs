import test from 'node:test';
import assert from 'node:assert/strict';
import {canWarmShortNeighbor,shortFeedMediaMode,shortFeedMediaOptions,shortPlaybackKind} from '../short-playback-policy.mjs';
const mode=(index,options={})=>shortFeedMediaMode({index,active:4,playable:true,visible:true,locked:false,warm:false,...options});
test('cold feed reserves automatic video loading for visible clip, then one adjacent metadata-only neighbor',()=>{
 assert.equal(mode(4),'active');
 assert.equal(mode(5),'idle');
 assert.equal(mode(6),'idle');
 assert.equal(mode(3),'hold');
 assert.equal(mode(5,{warm:true}),'warm');
 assert.equal(mode(6,{warm:true}),'idle');
 assert.deepEqual(shortFeedMediaOptions('active'),{preload:'auto',prepare:true,retain:false});
 assert.deepEqual(shortFeedMediaOptions('warm'),{preload:'metadata',prepare:true,retain:false});
 assert.deepEqual(shortFeedMediaOptions('hold'),{preload:'none',prepare:false,retain:true});
 assert.deepEqual(shortFeedMediaOptions('idle'),{preload:'none',prepare:false,retain:false});
});
test('background/locked/data-saving never begins a new adjacent preload',()=>{
 assert.equal(mode(4,{visible:false}),'hold');
 assert.equal(mode(5,{warm:true,visible:false}),'idle');
 assert.equal(mode(5,{warm:true,playable:false}),'idle');
 assert.equal(mode(5,{warm:true,locked:true}),'idle');
 assert.equal(canWarmShortNeighbor({saveData:true,effectiveType:'4g'}),false);
 assert.equal(canWarmShortNeighbor({effectiveType:'2g'}),false);
 assert.equal(canWarmShortNeighbor({effectiveType:'4g'}),true);
});
test('only server-proven Pi fast-start display prefers progressive; legacy adaptive remains and failures try alternative once',()=>{
 assert.equal(shortPlaybackKind({progressiveReady:1,streamReady:1}),'progressive');
 assert.equal(shortPlaybackKind({progressiveReady:true,streamReady:true}),'progressive');
 assert.equal(shortPlaybackKind({progressiveReady:0,streamReady:1}),'stream');
 assert.equal(shortPlaybackKind({poster:'/fake',streamReady:1}),'stream');
 assert.equal(shortPlaybackKind({streamReady:1},{stream:true}),'progressive');
 assert.equal(shortPlaybackKind({progressiveReady:1,streamReady:1},{progressive:true}),'stream');
 assert.equal(shortPlaybackKind({progressiveReady:1,streamReady:1},{stream:true,progressive:true}),null);
});

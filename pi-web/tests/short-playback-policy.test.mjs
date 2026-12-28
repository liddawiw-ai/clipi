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

test('one warm neighbor skips an intervening promotion but never touches paid media or distant tail',async()=>{
 const {nextPlayableNeighbor}=await import('../short-playback-policy.mjs');
 const ordinary={id:'1'},promo={kind:'viewer-zero-redirect',id:'2'},founder={kind:'viewer-zero-founder',ownerPlayback:true,id:'3'},photo={photoCount:1,id:'4'},next={id:'5'},legacyFree={kind:'viewer-zero',free:true,sourceClip:'free',id:'6'};
 assert.equal(nextPlayableNeighbor([ordinary,promo,next],0,2),2);
 assert.equal(nextPlayableNeighbor([ordinary,promo,next],0,1),-1);
 assert.equal(nextPlayableNeighbor([ordinary,promo,founder,next],0,2),-1);
 assert.equal(nextPlayableNeighbor([ordinary,photo,next],0,2),2);
 assert.equal(nextPlayableNeighbor([ordinary,legacyFree,next],0,2),2);
 assert.equal(nextPlayableNeighbor([ordinary,legacyFree,next],0,2,true),1);
 assert.equal(mode(6,{warm:true,warmIndex:6}),'warm');
 assert.equal(mode(5,{warm:true,warmIndex:6}),'idle');
});

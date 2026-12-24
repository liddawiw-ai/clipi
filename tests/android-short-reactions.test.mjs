import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {reactions,reactionSnapshot,optimisticReaction,mayViewReactions,validReaction} from '../short-reactions.mjs';
import {communityPath} from '../community-path.mjs';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('one reaction per account, total count only changes on adding/removing, legacy likes still read',()=>{
 assert.deepEqual(Object.keys(reactions),['like','love','laugh','wow','sad','angry']);
 assert.equal(validReaction('unknown'),false);assert.equal(validReaction(null),true);
 const state=reactionSnapshot({reaction:'love',reactionCounts:{love:3,like:4},reactions:7,liked:false,likes:4});
 assert.deepEqual(state,{reaction:'love',total:7});
 assert.deepEqual(optimisticReaction(state,'laugh'),{reaction:'laugh',total:7});
 assert.deepEqual(optimisticReaction(state,null),{reaction:null,total:6});
 assert.deepEqual(optimisticReaction({reaction:null,total:6},'like'),{reaction:'like',total:7});
 assert.deepEqual(reactionSnapshot({liked:true,likes:4}),{reaction:'like',total:4});
});
test('only actual owner sees identities; viewers get count and own selected reaction',()=>{
 assert.equal(mayViewReactions('owner','owner'),true);
 for(const viewer of ['moderator','viewer',undefined,null])assert.equal(mayViewReactions('owner',viewer),false);
 assert.equal(mayViewReactions(undefined,undefined),false);
 const app=code('ShortVideoHome.js'),list=code('ShortReactionPeople.js');
 assert.match(app,/canSeeReactions=mayViewReactions\(ownerUid,viewer\?\.uid\)/);
 assert.match(app,/dialog==='reactionPeople'&&isCurrent&&canSeeReactions/);
 assert.match(list,/if\(!allowed\|\|busy.current\)return/);
 assert.match(list,/request\('shortReactions'/);
 assert.match(app,/onDoubleTap=\{confirm=>like\(true,confirm\)\}/);
 assert.match(app,/reaction: wanted|reaction:wanted/);
 assert.match(app,/ShortCommentsSheet/);
});
test('native reaction operations remain routed through authenticated mobile-community only',()=>{
 for(const op of ['shortReaction','shortReactions','shortLike','shortState'])assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
});

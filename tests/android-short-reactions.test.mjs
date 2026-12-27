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
 assert.equal(state.reaction,'love');assert.equal(state.total,7);assert.equal(state.counts.love,3);assert.equal(state.counts.like,4);
 assert.equal(optimisticReaction(state,'laugh').total,7);assert.equal(optimisticReaction(state,'laugh').counts.laugh,1);assert.equal(optimisticReaction(state,'laugh').counts.love,2);
 assert.equal(optimisticReaction(state,null).total,6);
 assert.equal(optimisticReaction({reaction:null,total:6},'like').total,7);
 assert.equal(reactionSnapshot({liked:true,likes:4}).counts.like,4);
});
test('authenticated viewers request server-consented identities; preferences and account changes are guarded',()=>{
 assert.equal(mayViewReactions('owner','owner'),true);
 for(const viewer of ['moderator','viewer',undefined,null])assert.equal(mayViewReactions('owner',viewer),false);
 assert.equal(mayViewReactions(undefined,undefined),false);
 const app=code('ShortVideoHome.js'),list=code('ShortReactionPeople.js');
 assert.match(app,/canSeeReactions=!!viewer\?\.uid&&stats\?\.canViewReactions!==false/);
 assert.match(app,/sameReactionAccount=\(\)=>!!viewer\?\.uid&&auth\(\).currentUser\?\.uid===viewer.uid/);
 assert.match(app,/requireReactionAccount\(\);\s*reactionPreference.current=chosen/);
 assert.match(app,/const profile=wanted\?await shortProfile\(viewer\):null;\s*requireReactionAccount\(\);/);
 assert.match(app,/<ShortClipBoundary key=\{viewer\?\.uid\+':'\+item.id\+':'\+safeMediaRevision\(item.mediaRevision\)\}/);
 assert.match(app,/publicReaction:!!wanted&&reactionPreference.current===true/);
 assert.match(app,/sessionReactionPreferences.set\(uid,reactionPreference.current\)/);
 assert.match(list,/const allowed=!!viewer/);
 assert.match(list,/row.canFollow&&<Pressable/);
 assert.match(list,/request\('shortProfileFollow',\{owner:row.uid/);
 assert.match(list,/publicReaction:!ownPublic,publicPreference:!ownPublic/);
 assert.doesNotMatch(app,/setDialog\('react'\)|setDialog\('reactionPeople'\)/);
 assert.match(app,/renderPeople:filter=>canSeeReactions\?<ShortReactionPeople/);
 const sheet=code('ShortCommentsSheet.js');
 assert.match(sheet,/short-comment-engagement-tabs/);assert.match(sheet,/short-comment-reaction-actions/);
 assert.match(sheet,/engagement\?\.owner\?engagement.renderPeople\(reactionTab\)/);
 assert.match(sheet,/short-comment-composer/);assert.match(sheet,/CommentKeyboard/);
 assert.match(list,/items.filter\(row=>row.reaction===filter\)/);
 assert.match(app,/selected=\{reaction==='like'\} onPress=\{\(\)=>like\(\)\}/);
 assert.match(code('useClipReaction.js'),/wanted===true\?'like':current==='like'\?null:'like'/);
 assert.match(list,/if\(!allowed\|\|busy.current\)return/);
 assert.match(list,/request\('shortReactions'/);
 assert.match(app,/onDoubleTap=\{confirm=>like\(true,confirm\)\}/);
 assert.match(app,/reaction: wanted|reaction:wanted/);
 assert.match(app,/ShortCommentsSheet/);
});
test('native reaction operations remain routed through authenticated mobile-community only',()=>{
 for(const op of ['shortReaction','shortReactions','shortLike','shortState'])assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
});

test('Android feed rail uses Pi physical left without Android RTL mirroring; caption reserves the opposite side',()=>{
 const app=code('ShortVideoHome.js');
 assert.match(app,/actionLayout:\{\.\.\.StyleSheet\.absoluteFillObject,direction:'ltr'\}/);
 assert.match(app,/rail:\{position:'absolute',start:6,bottom:12,alignItems:'center'\}/);
 assert.match(app,/caption:\{position:'absolute',start:76,end:15,bottom:22,alignItems:'flex-end'\}/);
 const overlay=app.slice(app.indexOf('<View pointerEvents="box-none" style={s.actionLayout}>'),app.indexOf('{!isPhotoPost&&isCurrent&&playable',app.indexOf('<View pointerEvents="box-none" style={s.actionLayout}>')));
 const keys=["short-video-action-rail","عرض الملف الشخصي","إعجاب","التعليقات","مشاركة الفيديو","تنزيل الفيديو","المزيد","short-video-caption"];
 let index=-1;
 for(const key of keys){const next=overlay.indexOf(key,index+1);assert.ok(next>index,key+' in existing order');index=next;}
 assert.match(overlay,/<View testID="short-video-caption" pointerEvents="box-none"/);
});

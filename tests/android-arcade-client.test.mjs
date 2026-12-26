import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {progressPayload,arenaPayload,safeGameAccount} from '../android-arcade/bridge-contract.mjs';
import {arcadeProgressKey,createArcadeProgressSession} from '../android-arcade/source/arcade-progress.mjs';
import {communityPath} from '../community-path.mjs';
const visit='01234567-1234-4567-89ab-123456789abc';
test('progress bridge rejects payment operations and invalid stages, strips client account',()=>{
 assert.deepEqual(progressPayload('androidArcadeStageClear',{kind:'rally',completedStage:3,accountUid:'other',price:99}),{op:'androidArcadeStageClear',kind:'rally',completedStage:3});
 for(const op of ['premiumGuardianState','premiumGuardianEquip','premiumPhoneBuy','walletRead'])assert.throws(()=>progressPayload(op,{kind:'guardian'}));
 assert.throws(()=>progressPayload('androidArcadeStageClear',{kind:'rally',completedStage:4}));
 assert.equal(safeGameAccount('pi:abc'),false);
});
test('Arena bridge enforces room vs public and rejects external room IDs, bad fields',()=>{
 assert.deepEqual(arenaPayload('androidArenaPublicQueue',{visit,action:'join',accountUid:'pi:foo'},false),{op:'androidArenaPublicQueue',visit,action:'join'});
 assert.throws(()=>arenaPayload('androidArenaPublicTicket',{visit,geometryVersion:2,room:'arena-public-'+visit},false));
 assert.throws(()=>arenaPayload('androidArenaPublicQueue',{visit,action:'join'},true));
 assert.throws(()=>arenaPayload('androidArenaTicket',{create:true,geometryVersion:2},false));
 assert.deepEqual(arenaPayload('androidArenaInvite',{round:visit,recipientUid:'phone-friend'},true),{op:'androidArenaInvite',round:visit,uid:'phone-friend'});
 assert.throws(()=>arenaPayload('androidArenaInvite',{round:visit,recipientUid:'pi:foo'},true));
});
test('Android stage caches are isolated and persist monotonic completed stage',async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const returned=new Map();const request=async(_,p)=>{
  let remote=returned.get(p.accountUid)||1;
  if(p.op==='arcadeStageClear'&&p.completedStage===remote)returned.set(p.accountUid,++remote);
  return {nextStage:remote};
 };
 const a=createArcadeProgressSession({uid:'android:user1',kind:'guardian',storage,request});await a.sync();
 assert.equal(a.completeStage(1),2);await a.sync();a.dispose();
 const reopened=createArcadeProgressSession({uid:'android:user1',kind:'guardian',storage,request});await reopened.sync();assert.equal(reopened.snapshot().nextStage,2);
 const b=createArcadeProgressSession({uid:'android:user2',kind:'guardian',storage,request});await b.sync();assert.equal(b.snapshot().nextStage,1);
 assert.equal(arcadeProgressKey('pi:user1','guardian'),null);
});
test('mobile routes explicitly allow only Android game operations, no new wallet ops',()=>{
 for(const op of ['androidArenaPublicQueue','androidArenaInviteInbox','androidArcadeStageClear'])assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
 assert.equal(communityPath('/room-control',{op:'androidArenaTicket'}),'/mobile-community/room-control');
 assert.equal(communityPath('/account-number',{op:'arenaPublicQueue'}),'/account-number');
});
test('native-only menu, room overlay and release profile preserve runtime 74',()=>{
 const app=readFileSync('App.js','utf8'),profile=readFileSync('ProfileGames.js','utf8'),config=readFileSync('app.config.js','utf8'),client=readFileSync('AndroidArcade.js','utf8');
 assert.match(profile,/androidArcadeAvailable\(\).*<View/);assert.match(profile,/\['guardian','حارس سماء كليبي'/);
 assert.match(app,/arenaAvailable&&arenaOpen&&!minimized/);assert.match(client,/auth\(\)\.currentUser\?\.uid===uid/);assert.match(client,/arcadeAppCheckToken\(\)/);
 assert.match(config,/androidArcadeBuild \? 75 : androidAuthTest \? 74 : 73/);
});

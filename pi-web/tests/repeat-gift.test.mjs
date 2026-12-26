import test from 'node:test';
import assert from 'node:assert/strict';
import {repeatContextKey,makeRepeatGift,repeatSeconds,repeatMatchesContext,repeatBalanceAllows,repeatCatalogGift,nextGiftAttempt} from '../repeat-gift.mjs';
const sender={uid:'pi:sender',name:'Sender',seat:0},recipient={uid:'pi:host',name:'Host',seat:0};
const state={people:[sender,recipient],locked:false,protected:false,lockedSlots:[]};
const input={state,roomId:'room',ownerUid:'pi:host',userId:'pi:sender',session:'visit',recipientId:'pi:host',roomType:'audio'};
const key=repeatContextKey(input),context={key,recipientId:'pi:host',recipientName:'Host'};
const gift=['🌹','Rose',10,'rose','هدايا صغيرة'];
test('repeat snapshot is exact, positive, expires in three seconds and excludes chance/test gifts',()=>{
 const offer=makeRepeatGift(gift,64,false,context,10000);
 assert.equal(offer.total,640);assert.equal(offer.expiresAt,13000);assert.equal(repeatSeconds(offer,10000),3);
 assert.equal(repeatSeconds(offer,12999),1);assert.equal(repeatSeconds(offer,13000),0);
 assert.equal(repeatMatchesContext(offer,key,12999),true);assert.equal(repeatMatchesContext(offer,key,13000),false);
 for(const invalid of [0,3,128,NaN])assert.equal(makeRepeatGift(gift,invalid,false,context),null);
 assert.equal(makeRepeatGift(['🍀','Luck',20,'lucky','هدايا الحظ'],1,false,context),null);
 assert.equal(makeRepeatGift(['🎁','Bad',Number.MAX_SAFE_INTEGER,'overflow','فاخر'],64,false,context),null);
});
test('repeat fails closed on changed room, account, session, recipient, admission, role or lock',()=>{
 const offer=makeRepeatGift(gift,4,false,context,10000);
 for(const modified of [
  {...input,roomId:'other'}, {...input,userId:'other'}, {...input,session:'new'}, {...input,recipientId:'pi:sender'}, {...input,resumeRevision:1},
  {...input,state:{...state,locked:true}}, {...input,state:{...state,protected:true}},
  {...input,state:{...state,people:[{...sender,seat:2},recipient]}}, {...input,state:{...state,people:[sender]}},
  {...input,state:{...state,people:[sender,{...recipient,name:'Changed'}]}}
 ])assert.equal(repeatMatchesContext(offer,repeatContextKey(modified),11000),false);
});
test('repeat verifies actual current price, identity, balance and retains nonce on ambiguous retries only',()=>{
 const offer=makeRepeatGift(gift,64,false,context,10000);
 assert.equal(repeatCatalogGift(offer,[gift]),gift);
 assert.equal(repeatCatalogGift(offer,[[...gift.slice(0,2),11,...gift.slice(3)]]),null);
 assert.equal(repeatCatalogGift(offer,[]),null);
 assert.equal(repeatBalanceAllows(offer,639),false);assert.equal(repeatBalanceAllows(offer,640),true);assert.equal(repeatBalanceAllows(offer,null),false);
 let n=0;const nonce=()=>String(++n);
 const first=nextGiftAttempt(null,'room','pi:host',gift,false,64,nonce);
 assert.equal(nextGiftAttempt(first,'room','pi:host',gift,false,64,nonce),first);
 assert.notEqual(nextGiftAttempt(null,'room','pi:host',gift,false,64,nonce).nonce,first.nonce);
 assert.notEqual(nextGiftAttempt(first,'room','pi:host',gift,false,32,nonce).nonce,first.nonce);
});

test('long normal gift waits for safe reveal, then gets exactly one fresh three-second window',async()=>{
 const {repeatEffectBlocks,activateRepeatGift}=await import('../repeat-gift.mjs');
 const full=['🎁','Full movie',90,'movie','فاخر',null,null,{size:'full'}];
 assert.equal(repeatEffectBlocks(full),true);assert.equal(repeatEffectBlocks(gift),false);
 const deferred=makeRepeatGift(full,1,false,context,10000,true,'effect-key');
 assert.equal(deferred.expiresAt,null);assert.equal(repeatSeconds(deferred,35000),0);
 assert.equal(repeatMatchesContext(deferred,key,35000),false);
 const armed=activateRepeatGift(deferred,key,35000);
 assert.equal(armed.expiresAt,38000);assert.equal(repeatSeconds(armed,35000),3);
 assert.equal(activateRepeatGift(armed,key,36000),null);
 assert.equal(activateRepeatGift(deferred,'stale',35000),null);
 assert.equal(activateRepeatGift(deferred,key,70000),null);
});
test('preflight performs no debit and rejects fresh price, room or balance changes including during await',async()=>{
 const {preflightRepeatGift,giftReceiptMatches}=await import('../repeat-gift.mjs');
 const offer=makeRepeatGift(gift,64,false,context,10000);
 const plan={stillValid:()=>true,readRoom:async()=>({...state,supportBalance:640}),readCatalog:async()=>({gifts:[gift]}),contextInput:()=>input,baseGifts:[]};
 assert.equal((await preflightRepeatGift(offer,plan)).gift,gift);
 assert.deepEqual(await preflightRepeatGift(offer,{...plan,readRoom:async()=>({...state,supportBalance:639})}),{stale:true});
 assert.deepEqual(await preflightRepeatGift(offer,{...plan,readCatalog:async()=>({gifts:[]})}),{stale:true});
 assert.deepEqual(await preflightRepeatGift(offer,{...plan,readRoom:async()=>({...state,locked:true,supportBalance:1000})}),{stale:true});
 let valid=true;
 assert.deepEqual(await preflightRepeatGift(offer,{...plan,stillValid:()=>valid,readRoom:async()=>{valid=false;return {...state,supportBalance:640}}}),{cancelled:true});
 const expected={nonce:'n',recipientId:'pi:host',gift:'Rose',cost:640,moral:false};
 assert.ok(giftReceiptMatches({nonce:'n',recipient:'pi:host',gift:'Rose',diamonds:640},expected));
 for(const bad of [{nonce:'other'},{recipient:'other'},{gift:'Other'},{diamonds:1},{moral:true}])
  assert.equal(giftReceiptMatches({nonce:'n',recipient:'pi:host',gift:'Rose',diamonds:640,...bad},expected),false);
});

test('normal quantity selection and explicit repeat have no second confirmation',async()=>{const fs=await import('node:fs');const panel=fs.readFileSync(new URL('../RoomControls.js',import.meta.url),'utf8'),shortcut=fs.readFileSync(new URL('../RepeatGiftShortcut.jsx',import.meta.url),'utf8');assert.doesNotMatch(panel,/gift-quantity-confirmation|confirmKey/);assert.doesNotMatch(shortcut,/repeatNeedsConfirmation|clipi-repeat-confirm/);assert.match(shortcut,/onRepeat\(offer\)/);assert.match(panel,/if\(!canSend\|\|sending.current\)return/);});

test('progress runs only along the circumference for three seconds',async()=>{const {repeatFraction}=await import('../repeat-gift.mjs');const offer=makeRepeatGift(gift,64,false,context,10000);assert.equal(repeatFraction(offer,10000),1);assert.equal(repeatFraction(offer,11500),.5);assert.equal(repeatFraction(offer,13000),0);});

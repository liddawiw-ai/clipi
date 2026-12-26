import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomStore,roomControls} from './room-controls.mjs';
import {shortAccount} from './short-videos.mjs';
import {readWallet} from './diamond-wallet.mjs';
import {accountCheckout,externalPayment} from './external-checkout.mjs';
import {profileByPublicNumber} from './pi-number-store.mjs';
import {phoneProfileCommunity} from './phone-profile-community.mjs';
const json=(body,status=200)=>({status,...body});
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const db={prepare(query){return {query,bind(...args){return {run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)}}}},batch(statements){
  sql.exec('SAVEPOINT fixture');try{const result=statements.map(s=>s.all?s.all():sql.exec(s.query));sql.exec('RELEASE fixture');return Promise.resolve(result)}catch(e){sql.exec('ROLLBACK TO fixture; RELEASE fixture');throw e}
 }};
 return {sql,db};
}
test('shared room and clips remain visible; opposite-edition room and short gift requests commit no debit',async t=>{
 const {db}=fixture(t),q=await roomStore(db),env={PI_GIFTS_DB:db,PI_GIFTS_NETWORK:'mainnet',LIVEKIT_API_SECRET:'fixture'};
 const pi='pi:viewer',phone='phone-viewer',room='shared-room',visits=new Map();
 const call=(uid,op,extra={})=>{
  if(!visits.has(uid))visits.set(uid,crypto.randomUUID());
  return roomControls({env,mobile:!uid.startsWith('pi:'),room,user:uid,host:uid===pi,ownerUid:pi,type:'audio',path:'/room-control',input:{name:uid,op,session:visits.get(uid),...extra},json});
 };
 await call(pi,'join');await call(phone,'join');
 for(const uid of [pi,phone])assert.deepEqual((await call(uid,'poll')).people.map(x=>x.uid).sort(),[phone,pi].sort());
 await q('INSERT INTO diamond_purchase VALUES(?,?,?,?),(?,?,?,?)','verified-pi-pack',pi,100,'pi-tx','store:PLAY_STORE:phone',phone,100,'phone-tx').run();
 for(const [uid,recipient] of [[pi,phone],[phone,pi]]){
  const portrait=await call(uid,'giftRecipient',{recipient});assert.equal(portrait.recipient.uid,recipient);assert.equal(portrait.giftAllowed,false);
  const gift={recipient,gift:'وردة الحب',cost:10,nonce:crypto.randomUUID()};
  assert.equal((await call(uid,'paidGift',gift)).code,'GIFT_EDITION_MISMATCH');
  assert.equal((await call(uid,uid===pi?'moralGift':'phoneTrialGift',gift)).code,'GIFT_EDITION_MISMATCH');
  assert.equal((await readWallet(q,uid,null,uid===phone)).diamonds,100);
  const clip=crypto.randomUUID();await q('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)',clip,recipient,'public fixture','fixture.mp4').run();
  const s=async(op,fields={})=>shortAccount(q,uid,{op,clip,...fields},json,true,uid===phone,uid===pi);
  assert.ok((await s('shortList')).clips.some(x=>x.id===clip));
  assert.equal((await s('shortGift',{gift:'وردة الحب',nonce:crypto.randomUUID()})).code,'GIFT_EDITION_MISMATCH');
  assert.equal((await readWallet(q,uid,null,uid===phone)).diamonds,100);
 }
 assert.equal((await q('SELECT COUNT(*) AS n FROM paid_room_gift').first()).n,0);
 assert.equal((await q('SELECT COUNT(*) AS n FROM phone_gift_earnings').first()).n,0);
});
test('subject edition number lookup works on both clients and deleted Pi identifiers are hidden',async t=>{
 const {db}=fixture(t),q=await roomStore(db),pi='pi:subject',phone='phone-subject';
 await q("INSERT INTO public_numbers(number,uid,cost) VALUES('2000001',?,0),('2000002',?,0)",pi,phone).run();
 await q("INSERT INTO pi_owner_number(uid,number) VALUES(?,'111222')",pi).run();
 await q("INSERT INTO android_owner_number(uid,number) VALUES(?,'333444')",phone).run();
 await q("INSERT INTO short_profile(uid,name,avatar) VALUES(?,'Pi subject',''),(?,'Phone subject','')",pi,phone).run();
 for(const viewerPi of [false,true]){
  assert.equal((await profileByPublicNumber(q,'111222',viewerPi)).uid,pi);
  assert.equal((await profileByPublicNumber(q,'333444',viewerPi)).uid,phone);
 }
 await q("INSERT INTO pi_account_deletion(uid,actor,token,number,reason) VALUES(?,?,?,?,?)",pi,'pi:owner',crypto.randomUUID(),'111222','fixture').run();
 for(const viewerPi of [false,true]){
  assert.equal(await profileByPublicNumber(q,'111222',viewerPi),undefined);
  assert.equal(await profileByPublicNumber(q,'2000001',viewerPi),undefined);
  const uid=viewerPi?'pi:viewer':'phone-viewer';
  const search=await shortAccount(q,uid,{op:'shortSearch',kind:'accounts',query:'Pi subject'},json,true,!viewerPi,viewerPi);
  assert.deepEqual(search.items,[]);
  assert.equal((await shortAccount(q,uid,{op:'shortProfileSocial',owner:pi},json,true,!viewerPi,viewerPi)).status,404);
  assert.equal((await phoneProfileCommunity(q,uid,{action:'profile',owner:pi},json,Date.now(),viewerPi)).status,404);
 }
});
test('Pi cannot initiate native checkout; historical order recovery and authenticated native setup retained',async t=>{
 const {db}=fixture(t),env={PI_GIFTS_DB:db,PI_GIFTS_NETWORK:'mainnet',RC_APPLE_APP_ID:'fixture',RC_APPLE_PUBLIC_KEY:'appl_fixture',RC_WEBHOOK_SECRET:'fixture'};
 for(const op of ['externalCreate','externalStoreAccount']){
  const r=await accountCheckout(env,'pi:fixture',{op,store:'APP_STORE',method:'pi',dollars:1,id:crypto.randomUUID()},'https://fixture');
  assert.equal(r.status,403);
 }
 assert.equal((await accountCheckout(env,'pi:fixture',{op:'externalOrders'},'https://fixture')).status,200);
 assert.equal((await accountCheckout(env,'phone-fixture',{op:'externalStoreAccount',store:'APP_STORE'},'https://fixture')).status,200);
 const q=await roomStore(db);assert.equal((await q('SELECT COUNT(*) AS n FROM native_store_account WHERE uid=?','pi:fixture').first()).n,0);
});

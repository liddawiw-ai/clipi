import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomStore,roomControls} from './room-controls.mjs';
import {externalPayment} from './external-checkout.mjs';
import {readPhoneGiftEarnings} from './phone-gift-earnings.mjs';
import {readWallet} from './diamond-wallet.mjs';
import {androidPlayV2Skus,reconcileAndroidPaidSpends} from './android-paid-purchase-capture.mjs';
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const db={prepare(query){return {query,bind(...args){return {run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)}}}},batch(statements){
  sql.exec('SAVEPOINT fixture');try{const result=statements.map(s=>s.all?s.all():sql.exec(s.query));sql.exec('RELEASE fixture');return Promise.resolve(result)}catch(e){sql.exec('ROLLBACK TO fixture; RELEASE fixture');throw e}
 }};
 return {sql,db};
}
test('new exact Play packs captured while finance and catalog are OFF; legacy gift behavior and refund remain intact',async t=>{
 const {sql,db}=fixture(t),q=await roomStore(db),env={PI_GIFTS_DB:db,PI_GIFTS_NETWORK:'mainnet',CLIPI_ANDROID_FINANCE_V2:'0',CLIPI_ANDROID_PLAY_1000_V2:'0',LIVEKIT_API_SECRET:'fixture',CLIPI_OWNER_UID:'owner',RC_WEBHOOK_SECRET:'test',RC_ANDROID_APP_ID:'app',RC_GOOGLE_PUBLIC_KEY:'goog_demo',RC_PLAY_CHECKOUT_ENABLED:'true'};
 const sender='payer',host='recipient',visits=new Map(),room='legacy-74-room';
 const event=(id,product,type='NON_RENEWING_PURCHASE',environment='PRODUCTION',secret='test',app='app')=>externalPayment(new Request('https://fixture/external-checkout/store-webhook',{method:'POST',headers:{Authorization:'Bearer '+secret},body:JSON.stringify({event:{environment,type,store:'PLAY_STORE',app_id:app,transaction_id:id,product_id:product,app_user_id:'account'}})}),env);
 const availability=async context=>(await externalPayment(new Request('https://fixture/external-checkout/availability'),context)).json();
 assert.deepEqual(await availability(env),{play:true,usd:false});
 assert.deepEqual(await availability({...env,CLIPI_ANDROID_PLAY_1000_V2:'1'}),{play:true,usd:false,playCatalogVersion:'1000-v2'});
 assert.deepEqual(await availability({...env,RC_PLAY_CHECKOUT_ENABLED:'false',CLIPI_ANDROID_PLAY_1000_V2:'1'}),{play:false,usd:false});
 await event('missing','clipi_diamonds_670');
 await q("INSERT INTO native_store_account VALUES('account',?)",sender).run();
 assert.equal((await event('old','clipi_diamonds_670')).status,200);
 assert.equal((await readWallet(q,sender,null,true)).diamonds,670);
 const call=(uid,op,extra={})=>{if(!visits.has(uid))visits.set(uid,crypto.randomUUID());return roomControls({env,mobile:true,room,user:uid,host:uid===host,ownerUid:host,type:'audio',path:'/room-control',input:{name:uid,op,session:visits.get(uid),...extra},json:(body,status=200)=>({status,...body})})};
 await call(host,'join');await call(sender,'join');
 const gift=nonce=>call(sender,'paidGift',{recipient:host,gift:'وردة الحب',cost:40,quantity:4,nonce});
 assert.equal((await gift(crypto.randomUUID())).status,200); // spend before new receipt
 assert.equal((await event('bad','clipi_diamonds_1000','NON_RENEWING_PURCHASE','PRODUCTION','wrong')).status,401);
 assert.equal((await event('bad-app','clipi_diamonds_1000','NON_RENEWING_PURCHASE','PRODUCTION','test','other')).status,403);
 await event('sandbox','clipi_diamonds_1000','NON_RENEWING_PURCHASE','SANDBOX');
 await event('spoof','clipi_diamonds_01000');
 assert.equal((await readWallet(q,sender,null,true)).diamonds,630);
 assert.equal((await event('one','clipi_diamonds_1000')).status,200);
 assert.equal((await event('one','clipi_diamonds_1000')).status,200);
 assert.equal((await event('one','clipi_diamonds_5000')).status,409);
 assert.equal((await q("SELECT COUNT(*) AS n FROM android_paid_lot").first()).n,1);
 assert.equal((await q("SELECT spent FROM android_paid_spend_cursor WHERE uid=?",sender).first()).spent,40);
 const nonce=crypto.randomUUID();assert.equal((await gift(nonce)).status,200);assert.equal((await gift(nonce)).status,200);
 assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,5600);
 await q("INSERT INTO game_cosmetic_purchase(uid,item,cost,wallet_scope) VALUES(?,?,?,?)",sender,'cosmetic',200,'phone').run();
 assert.equal((await event('two','clipi_diamonds_5000')).status,200);
 assert.equal((await q("SELECT used FROM android_paid_lot WHERE payment='store:PLAY_STORE:one'").first()).used,240);
 assert.equal((await q("SELECT used FROM android_paid_lot WHERE payment='store:PLAY_STORE:two'").first()).used,0);
 assert.equal((await event('one','clipi_diamonds_1000','CANCELLATION')).status,200);
 assert.equal((await event('one','clipi_diamonds_1000','CANCELLATION')).status,200);
 assert.equal((await q("SELECT diamonds FROM native_purchase_reversal WHERE payment='store:PLAY_STORE:one'").first()).diamonds,1000);
 assert.equal((await gift(crypto.randomUUID())).status,200);
 // Simulate next v2 gift activation's pre-debit reconciliation, without enabling v2.
 await db.batch(reconcileAndroidPaidSpends(q,sender));await db.batch(reconcileAndroidPaidSpends(q,sender));
 assert.equal((await q("SELECT used FROM android_paid_lot WHERE payment='store:PLAY_STORE:one'").first()).used,240);
 assert.equal((await q("SELECT used FROM android_paid_lot WHERE payment='store:PLAY_STORE:two'").first()).used,40);
 assert.equal((await call(sender,'poll')).androidFinancePolicyVersion,undefined);
 assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,8400);
 assert.equal((await q('SELECT COUNT(*) AS n FROM android_paid_gift_receipt').first()).n,0);
 assert.equal((await q('SELECT COUNT(*) AS n FROM android_host_welcome').first()).n,0);
 assert.deepEqual(androidPlayV2Skus,[1000,5000,10000,30000,60000,100000]);
 // Full refund received before purchase: receipt remains idempotent and net zero.
 const before=(await readWallet(q,sender,null,true)).diamonds;
 assert.equal((await event('out-of-order','clipi_diamonds_10000','CANCELLATION')).status,200);
 assert.equal((await event('out-of-order','clipi_diamonds_30000')).status,409);
 assert.equal((await event('out-of-order','clipi_diamonds_10000')).status,200);
 assert.equal((await event('out-of-order','clipi_diamonds_10000')).status,200);
 assert.equal((await readWallet(q,sender,null,true)).diamonds,before);
 assert.equal((await q("SELECT used FROM android_paid_lot WHERE payment='store:PLAY_STORE:out-of-order'").first()).used,0);
 // Now exercise the actual future activation, not merely the cursor helper.
 env.CLIPI_ANDROID_FINANCE_V2='1';
 const v2Nonce=crypto.randomUUID();assert.equal((await gift(v2Nonce)).status,200);
 assert.equal((await gift(v2Nonce)).status,200);
 assert.equal((await q('SELECT COUNT(*) AS n FROM android_paid_gift_receipt').first()).n,1);
 assert.equal((await q('SELECT cost FROM android_verified_room_gift WHERE nonce=?',v2Nonce).first()).cost,40);
 const lots=(await q('SELECT payment,lot_offset,amount FROM android_paid_gift_source WHERE nonce=?',v2Nonce).all()).results;
 assert.deepEqual(lots.map(row=>({...row})),[{payment:'store:PLAY_STORE:two',lot_offset:40,amount:40}]);
 assert.equal((await q("SELECT used FROM android_paid_lot WHERE payment='store:PLAY_STORE:two'").first()).used,80);
 assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,8400);
 assert.equal((await call(sender,'poll')).androidFinancePolicyVersion,'android-2026-12-v2');
});

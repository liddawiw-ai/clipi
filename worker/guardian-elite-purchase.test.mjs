import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {premiumSchema,premiumAccount} from './premium.mjs';
import {appOwnerSchema} from './app-owners.mjs';
import {arcadeProgressSchema} from './arcade-progress.mjs';
import {guardianAircraft,eliteAircraft,commercePaidAircraft,defaultAircraft} from '../pi-web/sky-guardian-catalog.mjs';

const receiver='G'+'A'.repeat(55),otherReceiver='G'+'B'.repeat(55);
const txid='a'.repeat(64);
function fixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const sql of [...premiumSchema,appOwnerSchema,arcadeProgressSchema])db.exec(sql);
  const q=(sql,...args)=>{
    assert.ok(args.length<=100,'D1 bound parameter limit');
    const stmt=db.prepare(sql);
    return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})};
  };
  const env={PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture',CLIPI_GUARDIAN_PURCHASES:'1'};
  const invoke=(op,input={},uid='pi:pilot',verified=true,mobile=false)=>premiumAccount(q,uid,{op,...input},env,(data,status=200)=>({data,status}),verified,mobile);
  const enable=()=>{env.CLIPI_GUARDIAN_ELITE_PURCHASES='1';env.CLIPI_GUARDIAN_ELITE_RECEIVER=receiver;};
  const level=(next,uid='pi:pilot')=>db.prepare("INSERT INTO arcade_progress(uid,kind,next_stage) VALUES(?,'guardian',?) ON CONFLICT(uid,kind) DO UPDATE SET next_stage=excluded.next_stage").run(uid,next);
  return {db,env,invoke,enable,level};
}
test('120 Elite aircraft have exact authoritative prices and robust D1 inventory with old sales untouched; no receiving address means no sale',async t=>{
  const {db,env,invoke,enable,level}=fixture(t);
  const sku=eliteAircraft.at(-1).id,price=eliteAircraft.at(-1).price;
  const initial=(await invoke('premiumGuardianState')).data;
  assert.equal(initial.enabled,true);assert.equal(initial.eliteEnabled,false);
  assert.equal(Object.keys(initial.prices).length,124);assert.equal(commercePaidAircraft.length,123);
  assert.deepEqual(guardianAircraft.map(x=>initial.prices[x.id]),[0,1000000,2000000,3000000]);
  assert.equal((await invoke('premiumQuote',{sku,price})).status,403);
  env.CLIPI_GUARDIAN_ELITE_PURCHASES='1';
  assert.equal((await invoke('premiumQuote',{sku,price})).status,403);
  env.CLIPI_GUARDIAN_ELITE_RECEIVER='invalid';
  assert.equal((await invoke('premiumQuote',{sku,price})).status,403);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM premium_order').get().n,0);
  const legacy=guardianAircraft[1];
  assert.equal((await invoke('premiumQuote',{sku:legacy.id,price:legacy.price})).status,200);
  enable();
  assert.equal((await invoke('premiumGuardianState')).data.eliteEnabled,true);
  assert.equal((await invoke('premiumGuardianState')).data.guardianStage,1);
  const denied=await invoke('premiumQuote',{sku,price,level:99,nextStage:99,guardianStage:99});
  assert.equal(denied.status,403);assert.equal(denied.data.requiredLevel,10);
  const tier5=eliteAircraft.find(c=>c.level===5);
  assert.equal((await invoke('premiumQuote',{sku:tier5.id,price:tier5.price,level:5})).status,403);
  level(4);assert.equal((await invoke('premiumQuote',{sku:tier5.id,price:tier5.price})).status,403);
  level(5);assert.equal((await invoke('premiumQuote',{sku:tier5.id,price:tier5.price})).status,200);
  level(10);
  assert.equal((await invoke('premiumGuardianState')).data.guardianStage,10);
  for(const item of eliteAircraft){
    assert.equal((await invoke('premiumQuote',{sku:item.id,price:item.price+1})).status,409);
    const order=await invoke('premiumQuote',{sku:item.id,price:item.price});
    assert.equal(order.status,200);
    assert.equal(order.data.price,item.price);
    assert.equal((await invoke('premiumQuote',{sku:item.id,price:item.price})).data.id,order.data.id);
    assert.equal((await invoke('premiumGuardianEquip',{sku:item.id})).status,403);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM premium_guardian_elite_recipient').get().n,120);
  const state=(await invoke('premiumGuardianState')).data;
  assert.deepEqual(state.owned,[defaultAircraft]);
  assert.equal((await invoke('premiumQuote',{sku,price},'pi:pilot',true,true)).status,403);
  assert.equal((await invoke('premiumQuote',{sku,price},'pi:pilot',false,false)).status,403);
  assert.equal((await invoke('premiumQuote',{sku,price},'phone:pilot',true,false)).status,403);
  env.PI_GIFTS_NETWORK='testnet';env.PI_GIFTS_TESTNET='1';
  assert.equal((await invoke('premiumQuote',{sku,price})).status,403);
});
test('receiver, UID, amount, SKU, network, exact approval, verified completion and idempotent receipt control the Elite entitlement',async t=>{
  const {db,env,invoke,enable,level}=fixture(t);enable();level(10);
  const {id:sku,price}=eliteAircraft.at(-1);
  const first=(await invoke('premiumQuote',{sku,price})).data;
  env.CLIPI_GUARDIAN_ELITE_RECEIVER=otherReceiver;
  const order=(await invoke('premiumQuote',{sku,price})).data;
  assert.notEqual(first.id,order.id);
  assert.equal(db.prepare('SELECT closed FROM premium_order WHERE id=?').get(first.id).closed,1);
  assert.equal(db.prepare('SELECT receiver FROM premium_guardian_elite_recipient WHERE order_id=?').get(order.id).receiver,otherReceiver);
  let dto={identifier:'elite-receipt',direction:'user_to_app',network:'Pi Network',amount:price/1e6,user_uid:'pilot',to_address:otherReceiver,
    metadata:{kind:'premium_service',order:order.id,sku},status:{developer_approved:false,developer_completed:false,transaction_verified:false,cancelled:false,user_cancelled:false},transaction:null};
  let completed=0,approved=0,completeMode='bad-response';
  const response=()=>Response.json(dto);
  t.mock.method(globalThis,'fetch',async(url)=>{
    assert.ok(url.startsWith('https://api.minepi.com/v2/'));
    if(url.endsWith('/me'))return Response.json({uid:'pilot'});
    if(url.endsWith('/approve')){approved++;dto.status.developer_approved=true;return response()}
    if(url.endsWith('/complete')){
      completed++;
      if(completeMode==='bad-response')return Response.json({...dto,to_address:receiver,status:{...dto.status,developer_completed:true,transaction_verified:true},transaction:{txid,verified:true}});
      if(completeMode==='bad-tx')return Response.json({...dto,status:{...dto.status,developer_completed:true,transaction_verified:true},transaction:{txid,verified:false}});
      dto.status.developer_completed=true;dto.status.transaction_verified=true;dto.transaction={txid,verified:true};
      return response();
    }
    return response();
  });
  const receipt={paymentId:dto.identifier,accessToken:'fixture'};
  for(const [key,bad] of [['to_address',receiver],['amount',1],['user_uid','other'],['network','Pi Testnet'],['direction','app_to_user'],['identifier','wrong']]){
    const saved=dto[key];dto[key]=bad;assert.equal((await invoke('premiumApprove',receipt)).status,403);dto[key]=saved;
  }
  const savedSku=dto.metadata.sku;dto.metadata.sku=eliteAircraft[0].id;assert.equal((await invoke('premiumApprove',receipt)).status,403);dto.metadata.sku=savedSku;
  const savedOrder=dto.metadata.order;dto.metadata.order=first.id;assert.ok([403,409].includes((await invoke('premiumApprove',receipt)).status));dto.metadata.order=savedOrder;
  assert.equal(approved,0);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).status,403);
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).status,409);
  assert.equal((await invoke('premiumApprove',receipt,'pi:pilot',true,true)).status,403);
  level(1);
  assert.equal((await invoke('premiumApprove',{...receipt,level:10})).status,403);
  assert.equal(approved,0);
  level(10);
  assert.equal((await invoke('premiumApprove',receipt)).data.approved,true);
  assert.equal((await invoke('premiumApprove',receipt)).data.approved,true);assert.equal(approved,1);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).status,403);
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).status,409);
  completeMode='bad-tx';
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).status,409);
  assert.equal((await invoke('premiumGuardianState')).data.owned.includes(sku),false);
  completeMode='good';
  // Previously approved payments can recover even after a sales pause or a
  // wallet rotation; only the address bound to this order is accepted.
  delete env.CLIPI_GUARDIAN_ELITE_PURCHASES;
  env.CLIPI_GUARDIAN_ELITE_RECEIVER=receiver;
  level(1);
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).data.completed,true);
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).data.completed,true);assert.equal(completed,3);
  assert.deepEqual((await invoke('premiumGuardianState')).data.owned,[defaultAircraft,sku]);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).data.selected,sku);
  assert.equal((await invoke('premiumGuardianState')).data.selected,sku);
  assert.equal((await invoke('premiumGuardianEquip',{sku},'pi:other')).status,403);
  assert.equal((await invoke('premiumGuardianState',{},'pi:other')).data.owned.includes(sku),false);
  env.CLIPI_GUARDIAN_ELITE_PURCHASES='1';
  level(10);
  assert.equal((await invoke('premiumQuote',{sku,price})).status,409);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM premium_order WHERE granted IS NOT NULL AND sku=?').get(sku).n,1);
  const originalGrant=db.prepare('SELECT granted FROM premium_order WHERE id=?').get(order.id).granted;
  const originalExpiry=db.prepare('SELECT expires FROM premium_order_expiry WHERE order_id=?').get(order.id).expires;
  assert.equal(originalExpiry-originalGrant,7*86400);
  assert.equal((await invoke('premiumGuardianState')).data.expiries[sku],originalExpiry);
  // Advance the fixture expiration only; no user or real calendar changes.
  const expired=originalGrant-1;
  db.prepare('UPDATE premium_order_expiry SET expires=? WHERE order_id=?').run(expired,order.id);
  assert.equal((await invoke('premiumGuardianState')).data.owned.includes(sku),false);
  assert.equal((await invoke('premiumGuardianState')).data.selected,defaultAircraft);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).status,403);
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).data.completed,true);
  assert.equal(db.prepare('SELECT expires FROM premium_order_expiry WHERE order_id=?').get(order.id).expires,expired,'old receipt does not renew');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM premium_order WHERE sku=?').get(sku).n,2,'no auto-renewal; earlier closed quote and granted order only');
  const renewal=(await invoke('premiumQuote',{sku,price})).data;
  assert.notEqual(renewal.id,order.id);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).status,403);
  const renewalTx='c'.repeat(64);
  let renewalDto={...dto,identifier:'elite-renewal',to_address:receiver,metadata:{kind:'premium_service',order:renewal.id,sku},status:{developer_approved:true,developer_completed:true,transaction_verified:true},transaction:{txid:renewalTx,verified:true}};
  dto=renewalDto;
  const renewReceipt={paymentId:dto.identifier,accessToken:'fixture'};
  assert.equal((await invoke('premiumApprove',renewReceipt)).data.approved,true);
  assert.equal((await invoke('premiumComplete',{...renewReceipt,txid:renewalTx})).data.completed,true);
  assert.equal((await invoke('premiumGuardianState')).data.owned.includes(sku),true);
  const renewed=db.prepare('SELECT o.granted,e.expires FROM premium_order o JOIN premium_order_expiry e ON e.order_id=o.id WHERE o.id=?').get(renewal.id);
  assert.equal(renewed.expires-renewed.granted,7*86400);
  assert.equal((await invoke('premiumGuardianState')).data.expiries[sku],renewed.expires);
  const another=eliteAircraft[0];
  const anotherQuote=(await invoke('premiumQuote',{sku:another.id,price:another.price})).data;
  dto={...dto,identifier:'another-receipt',amount:another.price/1e6,to_address:receiver,metadata:{kind:'premium_service',order:anotherQuote.id,sku:another.id},status:{developer_approved:true,developer_completed:true,transaction_verified:true},transaction:{txid,verified:true}};
  const receipt2={paymentId:dto.identifier,accessToken:'fixture'};
  assert.equal((await invoke('premiumApprove',receipt2)).data.approved,true);
  assert.equal((await invoke('premiumComplete',{...receipt2,txid})).status,502,'unique transaction prevents reuse even for another order');
  assert.equal((await invoke('premiumGuardianState')).data.owned.includes(another.id),false);
});

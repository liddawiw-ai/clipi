import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {premiumSchema,premiumAccount} from './premium.mjs';
import {appOwnerSchema} from './app-owners.mjs';
import {arcadeProgressSchema} from './arcade-progress.mjs';
import {defaultAircraft,paidAircraft} from '../pi-web/sky-guardian-catalog.mjs';

test('Pi aircraft commerce is off by default and never authorizes Android',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const sql of [...premiumSchema,appOwnerSchema,arcadeProgressSchema])db.exec(sql);
  const q=(sql,...args)=>{const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}};
  const env={PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture'};
  const invoke=(op,input={},uid='pi:pilot',verified=true,mobile=false)=>premiumAccount(q,uid,{op,...input},env,(data,status=200)=>({data,status}),verified,mobile);
  const initial=(await invoke('premiumGuardianState')).data;
  assert.equal(initial.enabled,false);assert.deepEqual(initial.owned,[defaultAircraft]);assert.equal(initial.selected,defaultAircraft);
  assert.deepEqual(paidAircraft.slice(0,3).map(p=>initial.prices[p.id]),[1_000_000,2_000_000,3_000_000]);
  const sku=paidAircraft[0].id;
  assert.equal((await invoke('premiumQuote',{sku,price:1_000_000})).status,403);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).status,403);
  assert.equal((await invoke('premiumGuardianEquip',{sku:defaultAircraft})).status,200);
  assert.equal((await invoke('premiumGuardianState',{},'phone',false,true)).status,403);
  assert.equal((await invoke('premiumGuardianState',{},'pi:pilot',true,true)).status,403);
  assert.equal((await invoke('premiumGuardianState',{},'pi:pilot',false,false)).status,403);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM premium_order').get().n,0);
});

test('aircraft purchase receipts bind identity, exact catalog price, network and verified transaction; selection persists',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const sql of [...premiumSchema,appOwnerSchema,arcadeProgressSchema])db.exec(sql);
  const q=(sql,...args)=>{const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}};
  const env={PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture',CLIPI_GUARDIAN_PURCHASES:'1'};
  const invoke=(op,input={},uid='pi:pilot',verified=true,mobile=false)=>premiumAccount(q,uid,{op,...input},env,(data,status=200)=>({data,status}),verified,mobile);
  const sku=paidAircraft[0].id,price=paidAircraft[0].price;
  assert.deepEqual(paidAircraft.slice(0,3).map(a=>a.price),[1_000_000,2_000_000,3_000_000]);
  // Appending aircraft must advance by one Pi without changing existing SKUs.
  for(const [i,item] of paidAircraft.entries()){
    assert.equal(item.price,(i+1)*1_000_000);
    assert.equal((await invoke('premiumQuote',{sku:item.id,price:item.price+1})).status,409);
  }
  for(const [id,former] of [[paidAircraft[0].id,5_000_000],[paidAircraft[1].id,10_000_000],[paidAircraft[2].id,15_000_000]]){
    assert.equal((await invoke('premiumQuote',{sku:id,price:former})).status,409);
  }
  assert.equal((await invoke('premiumQuote',{sku:defaultAircraft,price:0})).status,400);
  // Exact authoritative prices and independent quote IDs for every paid aircraft.
  for(const item of paidAircraft.slice(1,3)){
    const quoted=await invoke('premiumQuote',{sku:item.id,price:item.price});
    assert.equal(quoted.status,200);assert.equal(quoted.data.price,item.price);
    assert.equal((await invoke('premiumQuote',{sku:item.id,price:item.price})).data.id,quoted.data.id);
  }
  db.prepare("INSERT INTO premium_order(id,uid,sku,network,price,created,granted,closed) VALUES('test-receipt','pi:pilot',?,'Pi Testnet',?,unixepoch(),unixepoch(),0)").run(sku,price);
  assert.deepEqual((await invoke('premiumGuardianState')).data.owned,[defaultAircraft]);
  assert.equal((await invoke('premiumQuote',{sku,price:1})).status,409);
  assert.equal((await invoke('premiumQuote',{sku,price},'pi:pilot',true,true)).status,403);
  const order=(await invoke('premiumQuote',{sku,price})).data;
  assert.equal(order.price,price);assert.equal((await invoke('premiumQuote',{sku,price})).data.id,order.id);
  let dto={identifier:'aircraft-receipt',direction:'user_to_app',network:'Pi Network',amount:1,user_uid:'pilot',
    metadata:{kind:'premium_service',order:order.id,sku},status:{developer_approved:false,developer_completed:false,transaction_verified:false},transaction:null};
  const txid='a'.repeat(64);let approved=0,completed=0;
  t.mock.method(globalThis,'fetch',async(url)=>{
    assert.ok(url.startsWith('https://api.minepi.com/v2/'));
    if(url.endsWith('/me'))return Response.json({uid:'pilot'});
    if(url.endsWith('/approve')){approved++;dto.status.developer_approved=true}
    if(url.endsWith('/complete')){completed++;dto.transaction={txid};dto.status.developer_completed=true;dto.status.transaction_verified=true}
    return Response.json(dto);
  });
  const receipt={paymentId:dto.identifier,accessToken:'fixture'};
  for(const [field,value] of [['amount',.2],['amount',5],['network','Pi Testnet'],['user_uid','other'],['direction','app_to_user']]){
    const old=dto[field];dto[field]=value;assert.equal((await invoke('premiumApprove',receipt)).status,403);dto[field]=old;
  }
  const oldSku=dto.metadata.sku;dto.metadata.sku=paidAircraft[1].id;assert.equal((await invoke('premiumApprove',receipt)).status,403);dto.metadata.sku=oldSku;
  delete env.CLIPI_GUARDIAN_PURCHASES;
  assert.equal((await invoke('premiumApprove',receipt)).status,403);assert.equal(approved,0);
  env.CLIPI_GUARDIAN_PURCHASES='1';
  assert.equal((await invoke('premiumApprove',receipt)).data.approved,true);
  assert.equal((await invoke('premiumApprove',receipt)).data.approved,true);assert.equal(approved,1);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).status,403);
  assert.equal((await invoke('premiumRestore',receipt)).status,409);
  delete env.CLIPI_GUARDIAN_PURCHASES;
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).data.completed,true);
  assert.equal((await invoke('premiumComplete',{...receipt,txid})).data.completed,true);assert.equal(completed,1);
  assert.deepEqual((await invoke('premiumGuardianState')).data.owned,[defaultAircraft,sku]);
  assert.equal((await invoke('premiumGuardianEquip',{sku})).data.selected,sku);
  assert.equal((await invoke('premiumGuardianState')).data.selected,sku);
  assert.deepEqual((await invoke('premiumGuardianState',{},'pi:other')).data.owned,[defaultAircraft]);
  assert.equal((await invoke('premiumGuardianEquip',{sku},'pi:other')).status,403);
  assert.equal((await invoke('premiumState')).data.owned.some(i=>i.sku===sku),false);
  assert.equal((await invoke('premiumEquip',{sku})).status,400);
  assert.equal((await invoke('premiumGuardianEquip',{sku:defaultAircraft})).data.selected,defaultAircraft);
});

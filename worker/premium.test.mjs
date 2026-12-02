import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {premiumSchema,premiumAccount,premiumAppearance} from './premium.mjs';
import {appOwnerSchema} from './app-owners.mjs';
import {premiumItems,royalFrames} from '../pi-web/premium-catalog.mjs';

for(const network of ['Pi Testnet','Pi Network']){
  test('Pi premium receipts, ownership, retries and expiry — '+network,async t=>{
    const db=new DatabaseSync(':memory:');t.after(()=>db.close());
    for(const sql of [...premiumSchema,appOwnerSchema])db.exec(sql);
    const q=(sql,...args)=>{const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}};
    const env={PI_NETWORK_API_KEY:'fixture',CLIPI_OWNER_UID:'pi:owner',...(network==='Pi Network'?{PI_GIFTS_NETWORK:'mainnet'}:{PI_GIFTS_TESTNET:'1'})};
    const invoke=(op,input={},user='pi:customer')=>premiumAccount(q,user,{op,...input},env,(data,status=200)=>({data,status}));
    assert.equal((await invoke('premiumPrice',{sku:'jade',price:250000})).status,403);
    assert.equal((await invoke('premiumPrice',{sku:'jade',price:250000},'pi:owner')).status,200);
    assert.equal((await invoke('premiumEquip',{sku:'jade'})).status,403);
    assert.equal((await invoke('premiumQuote',{sku:'boost',price:300000})).status,400);
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:1})).status,409);
    const quote=(await invoke('premiumQuote',{sku:'vip',price:500000})).data;
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:500000})).data.id,quote.id);
    let txid='d'.repeat(64);
    let dto={identifier:'receipt',direction:'user_to_app',user_uid:'customer',amount:.5,network,metadata:{kind:'premium_service',order:quote.id,sku:'vip'},status:{}};
    let approved=0,completed=0,cancelCalls=0,cancelOutcome='reject';
    const state=()=>invoke('premiumState');
    t.mock.method(globalThis,'fetch',async(url,opts)=>{
      if(url.endsWith('/me'))return Response.json({uid:'customer'});
      assert.equal(opts.headers.Authorization,'Key fixture');
      if(url.endsWith('/approve')){approved++;dto.status.developer_approved=true}
      if(url.endsWith('/complete')){completed++;dto.status.developer_completed=true;dto.status.transaction_verified=true;dto.transaction={txid}}
      if(url.endsWith('/cancel')){
        cancelCalls++;
        assert.equal(opts.method,'POST');
        if(cancelOutcome==='reject')return Response.json({}, {status:409});
        if(cancelOutcome==='race'){
          dto.transaction={txid};
          return Response.json({}, {status:409});
        }
        dto.status.cancelled=true;
      }
      return Response.json(dto);
    });
    const request={paymentId:'receipt',accessToken:'test'};
    for(const [field,other] of [['amount',.1],['network','wrong'],['direction','app_to_user'],['user_uid','other']]){
      const old=dto[field];dto[field]=other;assert.equal((await invoke('premiumApprove',request)).status,403);dto[field]=old;
    }
    assert.equal((await invoke('premiumApprove',request)).data.approved,true);
    assert.equal((await invoke('premiumApprove',request)).data.approved,true);assert.equal(approved,1);
    assert.equal((await state()).data.owned.length,0);
    assert.equal((await invoke('premiumRestore',request)).status,409);
    dto.transaction={txid};
    assert.equal((await invoke('premiumRestore',request)).data.completed,true);
    assert.equal((await invoke('premiumComplete',{...request,txid})).data.completed,true);
    assert.equal(completed,1);
    assert.equal((await state()).data.owned.length,1);assert.equal((await state()).data.appearance.vip,true);
    for(const [sku,price] of Object.entries({'emerald-crown':5,'silver-sapphire':5,'ember-dragon-frame':10,'golden-phoenix':10})){
      assert.ok(royalFrames.includes(sku));
      assert.equal(premiumItems[sku].slot,'frame');
      assert.equal((await state()).data.prices[sku],price*1000000);
      assert.equal((await invoke('premiumEquip',{sku})).status,403);
      assert.equal((await invoke('premiumQuote',{sku,price:1})).status,409);
    }
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:500000})).status,409);
    assert.equal((await invoke('premiumEquip',{sku:'jade'})).status,200);
    assert.equal((await premiumAppearance(q,'pi:customer')).frame,'jade');
    db.exec("UPDATE premium_order SET granted=unixepoch()-604801");
    assert.equal((await premiumAppearance(q,'pi:customer')).frame,'');
    const cancelled=(await invoke('premiumQuote',{sku:'jade',price:250000})).data;
    const unpaid=()=>({developer_approved:false,developer_completed:false,transaction_verified:false});
    dto={...dto,identifier:'jadeReceipt',amount:.25,metadata:{kind:'premium_service',order:cancelled.id,sku:'jade'},status:unpaid(),transaction:null};
    const jade={paymentId:'jadeReceipt',accessToken:'test'};
    await invoke('premiumApprove',jade);dto.status.user_cancelled=true;
    assert.equal((await invoke('premiumRestore',jade)).data.cancelled,true);
    const next=(await invoke('premiumQuote',{sku:'jade',price:250000})).data;
    assert.notEqual(next.id,cancelled.id);assert.equal((await state()).data.owned.length,0);

    assert.equal((await invoke('premiumPrice',{sku:'midnight-car',price:300000},'pi:owner')).status,200);
    const carQuote=()=>invoke('premiumQuote',{sku:'midnight-car',price:300000});
    const carOrder=(await carQuote()).data;
    const car={paymentId:'carReceipt',accessToken:'test'};
    const checkCar={...car,closeUnpaid:true};
    dto={...dto,identifier:car.paymentId,amount:.3,metadata:{kind:'premium_service',order:carOrder.id,sku:'midnight-car'},status:unpaid(),transaction:null};
    await invoke('premiumApprove',car);
    assert.equal((await invoke('premiumRestore',car)).status,409);
    assert.equal(cancelCalls,0);
    assert.equal((await invoke('premiumRestore',checkCar)).status,409);
    assert.equal((await carQuote()).data.payment,car.paymentId);
    cancelOutcome='cancel';
    assert.equal((await invoke('premiumRestore',checkCar)).data.cancelled,true);
    const retry=(await carQuote()).data;
    assert.notEqual(retry.id,carOrder.id);
    assert.equal(retry.payment,null);
    assert.equal((await state()).data.owned.length,0);

    const nextCar={...checkCar,paymentId:'carRetry'};
    dto={...dto,identifier:nextCar.paymentId,metadata:{...dto.metadata,order:retry.id},status:unpaid()};
    await invoke('premiumApprove',nextCar);
    cancelOutcome='race';
    // A transaction appears between lookup and the cancellation response.
    txid='e'.repeat(64);
    assert.equal((await invoke('premiumRestore',nextCar)).data.completed,true);
    assert.equal((await state()).data.owned[0].sku,'midnight-car');

    const frameSku='golden-phoenix';
    const frameOrder=(await invoke('premiumQuote',{sku:frameSku,price:10000000})).data;
    const frameRequest={paymentId:'phoenixReceipt',accessToken:'test'};
    txid='f'.repeat(64);
    dto={...dto,identifier:frameRequest.paymentId,amount:10,metadata:{kind:'premium_service',order:frameOrder.id,sku:frameSku},status:unpaid(),transaction:null};
    assert.equal((await invoke('premiumApprove',frameRequest)).data.approved,true);
    assert.equal((await invoke('premiumEquip',{sku:frameSku})).status,403);
    dto.transaction={txid};
    assert.equal((await invoke('premiumComplete',{...frameRequest,txid})).data.completed,true);
    assert.equal((await invoke('premiumEquip',{sku:frameSku})).status,200);
    const look=await premiumAppearance(q,'pi:customer');
    assert.equal(look.vip,false);
    assert.equal(look.frame,frameSku);
  });
}


test('owner benefits use verified owner access and leave paid checkout open',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const sql of [...premiumSchema,appOwnerSchema])db.exec(sql);
  const q=(sql,...args)=>{
    const stmt=db.prepare(sql);
    return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})};
  };
  const env={PI_NETWORK_API_KEY:'fixture',PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'pi:configured'};
  const invoke=(uid,op,input={})=>premiumAccount(q,uid,{op,...input},env,(data,status=200)=>({data,status}));
  const ship={sku:'royal-ocean-liner'};
  assert.equal((await invoke('pi:visitor','premiumEnableOwnerAccess',{uid:'pi:configured'})).status,403);
  assert.equal((await invoke('pi:configured','premiumEquip',ship)).status,403);
  assert.equal((await invoke('pi:configured','premiumEnableOwnerAccess')).status,200);
  assert.equal((await invoke('pi:configured','premiumEnableOwnerAccess')).status,200);
  assert.equal((await invoke('pi:configured','premiumEquip',ship)).status,200);
  assert.equal((await premiumAppearance(q,'pi:configured',env.CLIPI_OWNER_UID)).entrance,ship.sku);
  const state=(await invoke('pi:configured','premiumState')).data;
  assert.equal(state.ownerAccess,true);
  assert.equal(state.appearance.vip,true);
  assert.deepEqual(state.owned,[]);
  assert.equal(state.prices[ship.sku],50000000);
  assert.equal((await invoke('pi:configured','premiumQuote',{...ship,price:50000000})).status,200);
  assert.equal((await invoke('pi:configured','premiumQuote',{sku:'vip',price:500000})).status,200);
  assert.equal((await invoke('pi:visitor','premiumEquip',ship)).status,403);
  assert.equal((await premiumAppearance(q,'pi:configured','pi:new-owner')).entrance,'');
});

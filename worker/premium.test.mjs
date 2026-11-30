import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {premiumSchema,premiumAccount,premiumAppearance} from './premium.mjs';
import {appOwnerSchema} from './app-owners.mjs';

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
    const txid='d'.repeat(64);
    let dto={identifier:'receipt',direction:'user_to_app',user_uid:'customer',amount:.5,network,metadata:{kind:'premium_service',order:quote.id,sku:'vip'},status:{}};
    let approved=0,completed=0;
    const state=()=>invoke('premiumState');
    t.mock.method(globalThis,'fetch',async(url,opts)=>{
      if(url.endsWith('/me'))return Response.json({uid:'customer'});
      assert.equal(opts.headers.Authorization,'Key fixture');
      if(url.endsWith('/approve')){approved++;dto.status.developer_approved=true}
      if(url.endsWith('/complete')){completed++;dto.status.developer_completed=true;dto.status.transaction_verified=true;dto.transaction={txid}}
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
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:500000})).status,409);
    assert.equal((await invoke('premiumEquip',{sku:'jade'})).status,200);
    assert.equal((await premiumAppearance(q,'pi:customer')).frame,'jade');
    db.exec("UPDATE premium_order SET granted=unixepoch()-604801");
    assert.equal((await premiumAppearance(q,'pi:customer')).frame,'');
    const cancelled=(await invoke('premiumQuote',{sku:'jade',price:250000})).data;
    dto={...dto,identifier:'jadeReceipt',amount:.25,metadata:{kind:'premium_service',order:cancelled.id,sku:'jade'},status:{},transaction:null};
    const jade={paymentId:'jadeReceipt',accessToken:'test'};
    await invoke('premiumApprove',jade);dto.status.user_cancelled=true;
    assert.equal((await invoke('premiumRestore',jade)).data.cancelled,true);
    const next=(await invoke('premiumQuote',{sku:'jade',price:250000})).data;
    assert.notEqual(next.id,cancelled.id);assert.equal((await state()).data.owned.length,0);
  });
}

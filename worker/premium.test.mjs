import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {premiumSchema,premiumAccount,premiumAppearance} from './premium.mjs';
import {appOwnerSchema} from './app-owners.mjs';
import {roomStore} from './room-controls.mjs';
import {diamondBalance} from './diamond-wallet.mjs';
import {shopBundle,shopBundleItems,shopItems,shopByCategory,formerShopBundleId} from '../pi-web/shop-catalog.mjs';
import {piNumberSchema} from './pi-number-store.mjs';
import {premiumItems,royalFrames,limitedOffer,formerLimitedOfferId} from '../pi-web/premium-catalog.mjs';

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
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:500_000})).status,409);
    const quote=(await invoke('premiumQuote',{sku:'vip',price:100_000_000})).data;
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:100_000_000})).data.id,quote.id);
    assert.equal(quote?.price,100_000_000);
    assert.equal((await invoke('premiumState')).data.prices.vip,quote.price);
    let txid='d'.repeat(64);
    let dto={identifier:'receipt',direction:'user_to_app',user_uid:'customer',amount:100,network,metadata:{kind:'premium_service',order:quote.id,sku:'vip'},status:{}};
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
    for(const [field,other] of [['amount',.5],['network','wrong'],['direction','app_to_user'],['user_uid','other']]){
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
    for(const [sku,price] of Object.entries({'emerald-crown':30,'silver-sapphire':10,'ember-dragon-frame':30,'golden-phoenix':20})){
      assert.ok(royalFrames.includes(sku));
      assert.equal(premiumItems[sku].slot,'frame');
      assert.equal((await state()).data.prices[sku],price*1000000);
      assert.equal((await invoke('premiumEquip',{sku})).status,403);
      assert.equal((await invoke('premiumQuote',{sku,price:1})).status,400);
    }
    assert.equal((await invoke('premiumQuote',{sku:'vip',price:100_000_000})).status,409);
    assert.equal((await invoke('premiumEquip',{sku:'jade'})).status,200);
    assert.equal((await premiumAppearance(q,'pi:customer')).frame,'jade');
    db.exec("UPDATE premium_order SET granted=unixepoch()-604801");
    assert.equal((await premiumAppearance(q,'pi:customer')).frame,'');
    assert.equal((await invoke('premiumQuote',{sku:'jade',price:250000})).status,400);
    const cancelled=(await invoke('premiumQuote',{sku:'clipi-frame-pink-diamond',price:20000000})).data;
    const unpaid=()=>({developer_approved:false,developer_completed:false,transaction_verified:false});
    dto={...dto,identifier:'jadeReceipt',amount:20,metadata:{kind:'premium_service',order:cancelled.id,sku:'clipi-frame-pink-diamond'},status:unpaid(),transaction:null};
    const jade={paymentId:'jadeReceipt',accessToken:'test'};
    await invoke('premiumApprove',jade);dto.status.user_cancelled=true;
    assert.equal((await invoke('premiumRestore',jade)).data.cancelled,true);
    const next=(await invoke('premiumQuote',{sku:'clipi-frame-pink-diamond',price:20000000})).data;
    assert.notEqual(next.id,cancelled.id);assert.equal((await state()).data.owned.length,0);

    assert.equal((await invoke('premiumPrice',{sku:'red-flame-corvette',price:5000000},'pi:owner')).status,200);
    const carQuote=()=>invoke('premiumQuote',{sku:'red-flame-corvette',price:5000000});
    const carOrder=(await carQuote()).data;
    const car={paymentId:'carReceipt',accessToken:'test'};
    const checkCar={...car,closeUnpaid:true};
    dto={...dto,identifier:car.paymentId,amount:5,metadata:{kind:'premium_service',order:carOrder.id,sku:'red-flame-corvette'},status:unpaid(),transaction:null};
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
    assert.equal((await state()).data.owned[0].sku,'red-flame-corvette');

    const frameSku='clipi-frame-golden-scroll';
    const frameOrder=(await invoke('premiumQuote',{sku:frameSku,price:20000000})).data;
    const frameRequest={paymentId:'phoenixReceipt',accessToken:'test'};
    txid='f'.repeat(64);
    dto={...dto,identifier:frameRequest.paymentId,amount:20,metadata:{kind:'premium_service',order:frameOrder.id,sku:frameSku},status:unpaid(),transaction:null};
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
  assert.equal((await invoke('pi:configured','premiumEquip',ship)).status,200);
  assert.equal((await invoke('pi:configured','premiumEnableOwnerAccess')).status,200);
  assert.equal((await invoke('pi:configured','premiumEnableOwnerAccess')).status,200);
  assert.equal((await invoke('pi:configured','premiumEquip',ship)).status,200);
  assert.equal((await premiumAppearance(q,'pi:configured',env.CLIPI_OWNER_UID)).entrance,ship.sku);
  const state=(await invoke('pi:configured','premiumState')).data;
  assert.equal(state.ownerAccess,true);
  assert.equal(state.appearance.vip,true);
  assert.deepEqual(state.owned,[]);
  assert.equal(state.prices[ship.sku],20000000);
  assert.equal((await invoke('pi:configured','premiumQuote',{...ship,price:20000000})).status,200);
  assert.equal((await invoke('pi:configured','premiumQuote',{sku:'vip',price:100_000_000})).status,200);
  assert.equal((await invoke('pi:visitor','premiumEquip',ship)).status,403);
  assert.equal((await premiumAppearance(q,'pi:configured','pi:new-owner')).entrance,'');
  for(const sku of ['legend-fury','inferno-dragon','royal-fire-tiger','store-stars','store-portal']){
    assert.equal((await invoke('pi:visitor','premiumEquip',{sku})).status,403);
    assert.equal((await invoke('pi:configured','premiumEquip',{sku})).status,200);
    assert.equal((await premiumAppearance(q,'pi:configured',env.CLIPI_OWNER_UID)).entrance,sku);
    assert.equal((await invoke('pi:configured','premiumQuote',{sku,price:1000000})).status,409);
  }
});


test('Limited charges the approved price, expires after seven days, and has owner-only grants by account ID',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const sql of [...premiumSchema,appOwnerSchema,...piNumberSchema])db.exec(sql);
  db.exec(`CREATE TABLE public_numbers(number TEXT PRIMARY KEY,uid TEXT,cost INTEGER,wallet_scope TEXT);
    CREATE TABLE selected_number(uid TEXT PRIMARY KEY,number TEXT);
    CREATE TABLE short_profile(uid TEXT PRIMARY KEY,name TEXT,avatar TEXT);
    INSERT INTO public_numbers(number,uid,cost) VALUES('1234567','pi:recipient',0),('10001','pi:recipient',20);
    INSERT INTO selected_number VALUES('pi:recipient','10001');
    INSERT INTO short_profile VALUES('pi:recipient','Recipient','');`);
  const q=(sql,...args)=>{
    const statement=db.prepare(sql);
    return {first:()=>statement.get(...args),all:()=>({results:statement.all(...args)}),run:()=>({meta:statement.run(...args)})};
  };
  const env={PI_NETWORK_API_KEY:'fixture',PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'pi:owner'};
  const invoke=(uid,op,input={})=>premiumAccount(q,uid,{op,...input},env,(data,status=200)=>({data,status}));
  const recipient='pi:recipient',owner='pi:owner',number='10001',sku=limitedOffer.id;
  assert.equal((await invoke(recipient,'premiumGiftPreview',{number})).status,403);
  assert.equal((await invoke(owner,'premiumGiftPreview',{number:'1234567'})).status,404);
  const preview=(await invoke(owner,'premiumGiftPreview',{number})).data;
  assert.equal(preview.name,'Recipient');
  assert.equal(preview.recipient,recipient);
  const gift={number,recipient,sku,requestId:crypto.randomUUID()};
  assert.equal((await invoke(owner,'premiumGift',{...gift,recipient:'pi:other'})).status,409);
  assert.equal((await invoke('pi:supervisor','premiumGift',gift)).status,403);
  assert.equal((await invoke('pi:supervisor','premiumEnableOwnerAccess')).status,403);
  const granted=await invoke(owner,'premiumGift',gift);
  const retry=await invoke(owner,'premiumGift',gift);
  assert.deepEqual(granted,retry);
  assert.equal(db.prepare('SELECT count(*) AS count FROM premium_gift').get().count,1);
  assert.equal(db.prepare('SELECT expires-created AS duration FROM premium_gift').get().duration,604800);
  assert.deepEqual((await invoke(recipient,'premiumState')).data.owned,[]);
  assert.equal((await invoke(recipient,'premiumEquip',{sku:'clipi-frame-winged-lion'})).status,200);
  assert.equal((await invoke(recipient,'premiumEquip',{sku:'royal-ocean-liner'})).status,200);
  assert.equal((await premiumAppearance(q,recipient)).frame,'clipi-frame-winged-lion');
  db.exec('UPDATE premium_gift SET expires=unixepoch()');
  assert.deepEqual(await premiumAppearance(q,recipient),{vip:false,frame:'',entrance:''});
  assert.equal((await invoke(recipient,'premiumEquip',{sku:'clipi-frame-winged-lion'})).status,403);

  assert.equal((await invoke(recipient,'premiumQuote',{sku:'naval-crown',price:1})).status,400);
  assert.equal((await invoke(recipient,'premiumQuote',{sku,price:99000000})).status,409);
  const quote=(await invoke(recipient,'premiumQuote',{sku,price:100000000})).data;
  const paymentId='limitedReceipt',accessToken='fixture',txid='8'.repeat(64);
  const payment={identifier:paymentId,amount:100,user_uid:'recipient',network:'Pi Network',direction:'user_to_app',
    metadata:{kind:'premium_service',order:quote.id,sku},status:{developer_approved:false}};
  t.mock.method(globalThis,'fetch',async endpoint=>{
    if(endpoint.endsWith('/me'))return Response.json({uid:'recipient'});
    if(endpoint.endsWith('/approve'))payment.status.developer_approved=true;
    if(endpoint.endsWith('/complete')){
      payment.status.developer_completed=true;
      payment.status.transaction_verified=true;
      payment.transaction={txid};
    }
    return Response.json(payment);
  });
  assert.equal((await invoke(recipient,'premiumApprove',{paymentId,accessToken})).data.approved,true);
  assert.equal((await invoke(recipient,'premiumComplete',{paymentId,accessToken,txid})).data.completed,true);
  assert.equal((await invoke(recipient,'premiumComplete',{paymentId,accessToken,txid})).data.completed,true);
  assert.equal(db.prepare('SELECT e.expires-o.granted AS duration FROM premium_order_expiry e JOIN premium_order o ON o.id=e.order_id').get().duration,604800);
  assert.equal((await premiumAppearance(q,recipient)).frame,'clipi-frame-winged-lion');
  await q("INSERT INTO premium_gift VALUES(?, ?, ?, ?, unixepoch(), unixepoch()+86400)",'former-offer',owner,recipient,formerLimitedOfferId).run();
  assert.equal((await invoke(recipient,'premiumEquip',{sku:'naval-crown'})).status,200);
  assert.equal((await premiumAppearance(q,recipient)).frame,'naval-crown');
  await q("DELETE FROM premium_gift WHERE id='former-offer'").run();
  db.exec('UPDATE premium_order_expiry SET expires=unixepoch()');
  assert.deepEqual(await premiumAppearance(q,recipient),{vip:false,frame:'',entrance:''});
  assert.equal((await invoke(owner,'premiumEnableOwnerAccess')).status,200);
  assert.equal((await invoke(owner,'premiumEquip',{sku:'clipi-frame-winged-lion'})).status,200);
  assert.equal((await premiumAppearance(q,owner,env.CLIPI_OWNER_UID)).frame,'clipi-frame-winged-lion');
});

test('phone store purchase debits once and unlocks the selected ribbon',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  const schema={prepare(sql){return {sql,bind(...args){return {run:()=>({meta:db.prepare(sql).run(...args)}),all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args)}}}},
    batch:statements=>Promise.resolve(statements.map(statement=>db.exec(statement.sql)))};
  await roomStore(schema);
  const q=(sql,...args)=>{const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}};
  const uid='android-user',sku='ribbon-silver';
  const call=(op,extra={},mobile=true)=>premiumAccount(q,uid,{op,sku,...extra},{PI_GIFTS_NETWORK:'mainnet'},(data,status=200)=>({data,status}),false,mobile);
  await q("INSERT INTO premium_gift(id,sender,recipient,sku,created) VALUES('old-grant','staff',?,'ribbon-violet',unixepoch())",uid).run();
  assert.deepEqual((await call('premiumState')).data.phoneOwned,[]);
  assert.equal((await call('premiumEquip',{sku:'ribbon-violet'})).status,403);
  assert.equal((await call('premiumPhoneBuy',{price:200},false)).status,403);
  assert.equal((await call('premiumPhoneBuy',{price:200})).status,409);
  assert.deepEqual((await call('premiumState')).data.phoneOwned,[]);
  await q("INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES('store:fixture',?,220,'test')",uid).run();
  assert.equal((await call('premiumPhoneBuy',{price:1})).status,409);
  assert.equal((await call('premiumPhoneBuy',{price:200})).data.diamonds,20);
  assert.equal((await call('premiumPhoneBuy',{price:200})).data.diamonds,20);
  assert.equal((await q(`SELECT ${diamondBalance(true)} AS diamonds`,uid,uid).first()).diamonds,20);
  assert.deepEqual((await call('premiumState')).data.phoneOwned.map(row=>[row.sku,row.cost]),[[sku,200]]);
  assert.equal((await call('premiumEquip')).status,200);
  assert.equal((await premiumAppearance(q,uid)).ribbon,sku);
  assert.equal((await call('premiumEquip',{sku:'ribbon-violet'})).status,403);
});

test('the 100 Pi bundle grants the current items and rejects retired car entrances',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const sql of [...premiumSchema,appOwnerSchema])db.exec(sql);
  const q=(sql,...args)=>{const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}};
  const uid='pi:bundle';
  const call=(op,input)=>premiumAccount(q,uid,{op,...input},{PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture'},(data,status=200)=>({data,status}));
  assert.ok(Object.values(shopItems).every(item=>item.pi>=5_000_000&&item.pi<=30_000_000&&item.diamonds>=200&&item.diamonds<=5000));
  assert.equal(new Set(shopBundleItems).size,7);
  assert.ok(shopBundleItems.includes('red-flame-corvette'));
  assert.equal(shopByCategory('frames').length,12);
  assert.ok(shopByCategory('frames').every(({sku})=>sku.startsWith('clipi-frame-')));
  assert.equal((await call('premiumQuote',{sku:formerShopBundleId,price:100_000_000})).status,400);
  assert.equal((await call('premiumQuote',{sku:'midnight-car',price:12_000_000})).status,400);
  const order=(await call('premiumQuote',{sku:shopBundle.id,price:100_000_000})).data;
  assert.ok(order.id);
  assert.equal((await call('premiumEquip',{sku:shopBundleItems[0]})).status,403);
  const paymentId='bundle-payment',txid='a'.repeat(64);
  const payment={identifier:paymentId,direction:'user_to_app',network:'Pi Network',user_uid:'bundle',amount:100,
    metadata:{kind:'premium_service',order:order.id,sku:shopBundle.id},status:{developer_approved:true,developer_completed:true,transaction_verified:true},transaction:{txid}};
  t.mock.method(globalThis,'fetch',async url=>Response.json(url.endsWith('/me')?{uid:'bundle'}:payment));
  assert.equal((await call('premiumApprove',{paymentId,accessToken:'fixture'})).status,200);
  assert.equal((await call('premiumComplete',{paymentId,txid,accessToken:'fixture'})).data.completed,true);
  for(const sku of shopBundleItems)assert.equal((await call('premiumEquip',{sku})).status,200);
  assert.equal((await call('premiumEquip',{sku:'naval-crown'})).status,403);
  assert.equal((await call('premiumEquip',{sku:'midnight-car'})).status,403);
  assert.equal((await call('premiumEquip',{sku:'golden-phoenix'})).status,403);
  await q("INSERT INTO premium_gift VALUES(?, ?, ?, ?, unixepoch(), NULL)",'former-bundle','pi:owner',uid,formerShopBundleId).run();
  assert.equal((await call('premiumEquip',{sku:'golden-phoenix'})).status,200);
});

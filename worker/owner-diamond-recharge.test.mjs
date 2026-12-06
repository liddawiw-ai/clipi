import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {appOwnerSchema} from './app-owners.mjs';
import {paidBalance,walletSchema} from './diamond-wallet.mjs';
import {ownerDiamondRecharge,ownerDiamondRechargeSchema} from './owner-diamond-recharge.mjs';
import {communityPath} from './community-path.mjs';

test('owner recharge binds the confirmed account and credits the live wallet once',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    for(const sql of [...walletSchema,appOwnerSchema,...ownerDiamondRechargeSchema])db.exec(sql);
    db.exec(`CREATE TABLE public_numbers(number TEXT PRIMARY KEY,uid TEXT NOT NULL);
      CREATE TABLE short_profile(uid TEXT PRIMARY KEY,name TEXT);
      INSERT INTO clipi_app_owner VALUES('second-owner');
      INSERT INTO public_numbers VALUES('1234567','host'),('2345678','other'),('3456789','pi:player');
      INSERT INTO short_profile VALUES('host','Host One');`);
    const q=(sql,...args)=>{
      const stmt=db.prepare(sql);
      return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)};
    };
    const call=(actor,op,fields={})=>{
      assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
      return ownerDiamondRecharge(q,actor,'owner',{op,...fields},(data,status=200)=>({data,status}));
    };
    const input={uid:'host',number:'1234567',diamonds:670,nonce:'12345678-90ab-4def-9012-345678901234'};
    assert.equal((await call('viewer','ownerDiamondLookup',input)).status,403);
    assert.equal((await call('viewer','ownerDiamondRecharge',{...input,owner:true})).status,403);
    assert.equal((await call('viewer','ownerDiamondHistory')).status,403);
    assert.equal((await call('second-owner','ownerDiamondLookup',input)).data.account.name,'Host One');
    assert.equal((await call('owner','ownerDiamondLookup',{number:'3456789'})).status,404);
    assert.equal((await call('owner','ownerDiamondRecharge',{...input,uid:'other'})).status,409);
    assert.equal((await call('owner','ownerDiamondRecharge',{...input,diamonds:-1})).status,400);
    assert.equal((await call('owner','ownerDiamondRecharge',{...input,diamonds:1.5})).status,400);
    assert.equal((await call('owner','ownerDiamondRecharge',{...input,uid:'pi:player',number:'3456789'})).status,409);
    const receipts=await Promise.all([
      call('owner','ownerDiamondRecharge',input),call('owner','ownerDiamondRecharge',input)
    ]);
    assert.deepEqual(receipts[0],receipts[1]);
    assert.equal(receipts[0].status,200);
    assert.equal((await call('owner','ownerDiamondRecharge',{...input,diamonds:671})).status,409);
    assert.equal((await call('second-owner','ownerDiamondRecharge',input)).status,409);
    assert.equal(q('SELECT '+paidBalance+' AS diamonds','host','host').first().diamonds,670);
    assert.equal(q('SELECT count(*) AS n FROM diamond_purchase').first().n,1);
    assert.equal((await call('owner','ownerDiamondHistory')).data.recharges.length,1);
    assert.equal((await call('second-owner','ownerDiamondHistory')).data.recharges.length,0);
  }finally{db.close()}
});

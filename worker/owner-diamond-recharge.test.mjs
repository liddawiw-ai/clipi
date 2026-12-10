import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {appOwnerSchema} from './app-owners.mjs';
import {diamondBalance,walletSchema} from './diamond-wallet.mjs';
import {ownerDiamondRecharge,ownerDiamondRechargeSchema} from './owner-diamond-recharge.mjs';
import {communityPath} from './community-path.mjs';

test('owner recharge binds the confirmed account and credits the live wallet once',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    for(const sql of [...walletSchema,appOwnerSchema,...ownerDiamondRechargeSchema])db.exec(sql);
    db.exec(`ALTER TABLE paid_room_gift ADD COLUMN wallet_scope TEXT;
      ALTER TABLE game_cosmetic_purchase ADD COLUMN wallet_scope TEXT;
      CREATE TABLE public_numbers(number TEXT PRIMARY KEY,uid TEXT NOT NULL,cost INTEGER NOT NULL,wallet_scope TEXT);
      CREATE TABLE short_profile(uid TEXT PRIMARY KEY,name TEXT);
      INSERT INTO clipi_app_owner VALUES('second-owner');
      INSERT INTO public_numbers(number,uid,cost) VALUES('1234567','host',0),('2345678','other',0),('3456789','pi:player',0);
      INSERT INTO short_profile VALUES('host','Host One');`);
    const q=(sql,...args)=>{
      const stmt=db.prepare(sql);
      return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)};
    };
    const call=(actor,op,fields={})=>{
      assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
      return ownerDiamondRecharge(q,actor,'owner',{op,...fields},(data,status=200)=>({data,status}));
    };
    const input={uid:'host',number:'1234567',diamonds:3000,nonce:'12345678-90ab-4def-9012-345678901234'};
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
    assert.equal((await call('owner','ownerDiamondRecharge',{...input,diamonds:3001})).status,409);
    assert.equal((await call('second-owner','ownerDiamondRecharge',input)).status,409);
    assert.equal(q('SELECT '+diamondBalance(true)+' AS diamonds','host','host').first().diamonds,3000);
    assert.equal(q('SELECT '+diamondBalance(false)+' AS diamonds','host','host').first().diamonds,0);
    assert.equal(q('SELECT count(*) AS n FROM diamond_purchase').first().n,1);
    assert.equal((await call('owner','ownerDiamondHistory')).data.recharges.length,1);
    assert.equal((await call('second-owner','ownerDiamondHistory')).data.recharges.length,0);
    const debit={...input,diamonds:1800,nonce:crypto.randomUUID()};
    assert.equal((await call('viewer','ownerDiamondDeduct',debit)).status,403);
    assert.equal((await call('owner','ownerDiamondDeduct',{...debit,number:'2345678'})).status,409);
    assert.equal((await call('owner','ownerDiamondDeduct',{...debit,diamonds:0})).status,400);
    assert.equal((await call('owner','ownerDiamondDeductionLookup',input)).data.account.balance,3000);
    const debits=await Promise.all([call('owner','ownerDiamondDeduct',debit),call('owner','ownerDiamondDeduct',debit),
      call('owner','ownerDiamondDeduct',{...debit,nonce:crypto.randomUUID()})]);
    assert.deepEqual(debits.map(r=>r.status),[200,200,409]);
    assert.deepEqual(debits[0],debits[1]);
    assert.equal(debits[0].data.balance,1200);
    assert.equal((await call('owner','ownerDiamondDeduct',{...debit,diamonds:1})).status,409);
    assert.equal((await call('owner','ownerDiamondDeductionHistory')).data.recharges.length,1);
    assert.equal(q('SELECT '+diamondBalance(false)+' AS diamonds','host','host').first().diamonds,0);
    assert.equal(q('SELECT diamonds FROM diamond_purchase').first().diamonds,3000);
    assert.equal((await call('owner','ownerDiamondDeduct',{...debit,diamonds:1200,nonce:crypto.randomUUID()})).data.balance,0);
  }finally{db.close()}
});

test('existing phone and Pi balances stay separate after the ledger migration',async t=>{
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  function stmt(query,args=[]){
    return {bind:(...args)=>stmt(query,args),all:()=>({results:sql.prepare(query).all(...args)}),
      first:()=>sql.prepare(query).get(...args)};
  }
  const {roomStore}=await import('./room-controls.mjs');
  for(const query of [...walletSchema,...ownerDiamondRechargeSchema])sql.exec(query);
  sql.exec(`CREATE TABLE room_chat(id INTEGER PRIMARY KEY,room TEXT,uid TEXT,name TEXT,text TEXT);
    CREATE TABLE room_member(room TEXT,uid TEXT,name TEXT);
    INSERT INTO owner_diamond_recharge(actor,nonce,uid,number,diamonds)
    VALUES('owner','old','linked','1234567',3000);
    INSERT INTO diamond_purchase VALUES('pi-payment','linked',30,'pi-tx');
    INSERT INTO paid_room_gift VALUES('linked','pi-gift','room','recipient','rose',10,0);`);
  const db={prepare:stmt,batch:commands=>commands.map(command=>command.all())};
  const q=await roomStore(db);
  const {readWallet}=await import('./diamond-wallet.mjs');
  const phone=await readWallet(q,'linked',null,true);
  const pi=await readWallet(q,'linked',null);
  assert.equal(phone.diamonds,3000);
  assert.deepEqual(phone.history,[]);
  assert.equal(pi.diamonds,20);
  assert.deepEqual(pi.history.map(gift=>gift.receipt),['pi-gift']);
  assert.deepEqual(pi.purchases.map(purchase=>purchase.payment),['pi-payment']);
});

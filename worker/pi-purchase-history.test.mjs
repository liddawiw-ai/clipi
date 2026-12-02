import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readPiPurchaseHistory,walletSchema} from './diamond-wallet.mjs';
import {premiumSchema} from './premium.mjs';
import {orderSchema} from './external-checkout.mjs';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('Pi purchase history includes only Pi Browser receipts for the requesting account',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const q=(sql,...params)=>({all:()=>({results:db.prepare(sql).all(...params)})});
  db.exec('CREATE TABLE room_chat(room,uid,name,text); CREATE TABLE room_member(room,uid,name);');
  for(const sql of [...walletSchema,...premiumSchema,orderSchema])db.exec(sql);
  db.exec(`
    INSERT INTO diamond_purchase VALUES ('old','buyer',1000,'old-tx'),('new','buyer',2000,'new-tx'),
      ('native:pi:phone','buyer',1200,'native-tx'),('store:android:1','buyer',1000,'store-tx'),
      ('different','other',1000,'other-tx');
    INSERT INTO diamond_checkout VALUES ('new','buyer'),('wait','buyer'),('stop','buyer');
    INSERT INTO pi_diamond_receipt(payment,diamonds,amount,created,cancelled)
      VALUES ('new',2000,2,30,0),('wait',1000,1,20,0),('stop',1000,1,10,1);
    INSERT INTO native_checkout(id,uid,method,dollars,diamonds,amount,expires,payment)
      VALUES ('phone-order','buyer','pi',1,1200,'4.1150901',0,'phone'),
        ('pending-phone-order','buyer','pi',1,1200,'18.6011905',0,'pending-phone');
    INSERT INTO premium_order(id,uid,sku,network,price,created,payment,granted,closed) VALUES
      ('1','buyer','vip','Pi Network',500000,40,'expired-vip',41,0),
      ('2','buyer','midnight-car','Pi Network',250000,35,'car',NULL,0),
      ('3','buyer','jade','Pi Network',400000,34,'canceled-item',NULL,1),
      ('4','buyer','vip','Pi Testnet',500000,50,'test-only',51,0),
      ('5','other','vip','Pi Network',500000,60,'other-vip',61,0),
      ('6','buyer','ember-dragon','Pi Network',100000,55,'dragon',56,0),
      ('7','buyer','crown','Pi Network',100000,54,NULL,NULL,0);
  `);
  const history=await readPiPurchaseHistory(q,'buyer',0);
  assert.deepEqual(history.rows.map(({payment,status})=>[payment,status]),[
    ['dragon','completed'],['expired-vip','completed'],['car','pending'],['canceled-item','cancelled'],['new','completed'],
    ['wait','pending'],['stop','cancelled'],['old','completed']
  ]);
  assert.equal(history.rows[0].sku,'ember-dragon');
  assert.equal(history.rows[1].amount,0.5);
  assert.equal(history.rows[2].sku,'midnight-car');
  assert.equal(history.rows[4].diamonds,2000);
  assert.equal(history.rows.find(row=>row.payment==='old').amount,null);
  assert.equal(history.rows.find(row=>row.payment==='old').created,null);
  assert.deepEqual(await readPiPurchaseHistory(q,'missing',0),{rows:[],hasMore:false});
  for(let i=0;i<30;i++)db.prepare('INSERT INTO diamond_purchase VALUES(?,?,?,?)').run('pack-'+i,'buyer',1000,'tx-'+i);
  const [first,next]=await Promise.all([readPiPurchaseHistory(q,'buyer',0),readPiPurchaseHistory(q,'buyer',1)]);
  assert.equal(first.hasMore,true);
  assert.equal(next.hasMore,false);
  assert.equal(new Set([...first.rows,...next.rows].map(row=>row.payment)).size,38);
});


test('the purchase history route uses the authenticated account and validates pagination',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  function statement(sql,args=[]){
    return {
      bind:(...values)=>statement(sql,values),
      first:()=>db.prepare(sql).get(...args),
      all:()=>({results:db.prepare(sql).all(...args)}),
      run:()=>({meta:db.prepare(sql).run(...args)})
    };
  }
  const storage={prepare:statement,batch:items=>items.map(item=>item.all())};
  const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:storage,FIREBASE_PROJECT_ID:'clipi-f67c0'};
  await roomStore(storage);
  db.exec("INSERT INTO diamond_purchase VALUES ('mine','pi:buyer',1000,'my-tx'),('other','pi:other',2000,'other-tx')");
  const token='test.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:'custom'}})).toString('base64url')+'.test';
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.ok(url.includes('accounts:lookup'));
    assert.equal(JSON.parse(options.body).idToken,token);
    return Response.json({users:[{localId:'pi:buyer',createdAt:'1609459200000'}]});
  });
  const call=(input,bearer=token)=>worker.fetch(new Request('https://clipi.test/account-number',{
    method:'POST',headers:{...(bearer?{Authorization:'Bearer '+bearer}:{}),'Content-Type':'application/json'},
    body:JSON.stringify({op:'piPurchaseHistory',...input})
  }),env);
  assert.equal((await call({},null)).status,401);
  assert.equal((await call({page:-1})).status,400);
  const response=await call({uid:'pi:other'});
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).rows.map(row=>row.payment),['mine']);
});

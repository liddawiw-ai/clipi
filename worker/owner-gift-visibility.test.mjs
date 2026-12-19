import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {appOwnerSchema} from './app-owners.mjs';
import {customGiftCatalog,customGiftEventSql,customGiftSchema,customGiftVisibilitySchema,
  giftUnitCost,manageCustomGift,upgradeCustomGifts} from './custom-gifts.mjs';

test('owner can hide and restore a gift separately on Pi and Android with an audit trail',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const schema of [appOwnerSchema,customGiftSchema,...customGiftVisibilitySchema])db.exec(schema);
  const q=(sql,...params)=>({
    first:()=>db.prepare(sql).get(...params),
    all:()=>({results:db.prepare(sql).all(...params)}),
    run:()=>({meta:db.prepare(sql).run(...params)}),
  });
  const id='00000000-0000-4000-8000-000000000000';
  const name='Test gift';
  const json=(body,status=200)=>({body,status});
  const read=uid=>manageCustomGift(q,uid,'owner',{op:'ownerGiftCatalog'},json);
  const change=(uid,target,hidden,giftId=id)=>manageCustomGift(
    q,uid,'owner',{op:'ownerGiftVisibility',id:giftId,target,hidden},json);
  q('INSERT INTO custom_gift VALUES(?,?,?,?,?,?,?,?)',id,name,name.toLowerCase(),'فاخر',500,100,'video/mp4','owner').run();
  await upgradeCustomGifts({prepare:sql=>sql,batch:async statements=>{
    for(const statement of statements)db.exec(statement);
  }},q);
  assert.equal((await read('viewer')).status,403);
  assert.equal((await change('viewer','both',true)).status,403);
  assert.equal((await change('owner','invalid',true)).status,400);
  assert.equal((await change('owner','pi',true,'missing')).status,404);
  assert.equal(await giftUnitCost(q,name,false),500);
  assert.equal(await giftUnitCost(q,name,true),100);
  assert.equal((await change('owner','pi',true)).status,200);
  assert.equal(await giftUnitCost(q,name,false),undefined);
  assert.equal(await giftUnitCost(q,name,true),100);
  assert.equal((await customGiftCatalog(q,false)).some(gift=>gift[3]===id),false);
  assert.equal((await customGiftCatalog(q,true)).some(gift=>gift[3]===id),true);
  const oldGift=q('SELECT '+customGiftEventSql('sent.gift',false)+' FROM (SELECT ? AS gift) sent',name).first();
  assert.equal(JSON.parse(oldGift.customGift).price,500);
  await change('owner','both',true);
  await change('owner','phone',false);
  assert.equal(await giftUnitCost(q,name,true),100);
  assert.equal(await giftUnitCost(q,name,false),undefined);
  await change('owner','both',false);
  assert.equal(await giftUnitCost(q,name,false),500);
  const {body}=await read('owner');
  assert.deepEqual(body.history.map(entry=>[entry.target,entry.hidden]),[
    ['both',0],['phone',0],['both',1],['pi',1],
  ]);
  assert.equal(await giftUnitCost(q,'سفينة الأحلام',false),1000000);
  await change('owner','both',true,'dream-ship-gift');
  assert.equal(await giftUnitCost(q,'سفينة الأحلام',true),undefined);
  assert.equal((await customGiftCatalog(q,false)).some(gift=>gift[3]==='dream-ship-gift'),false);
});

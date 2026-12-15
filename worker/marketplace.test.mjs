import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {marketplace} from './marketplace.mjs';
import {roomStore} from './room-controls.mjs';

test('Pi marketplace listings, pinned products and order permissions',async()=>{
  const sql=new DatabaseSync(':memory:');
  const db={
    prepare(query){
      return {query,bind(...args){
        return {run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)};
      }};
    },
    async batch(statements){return statements.map(statement=>sql.exec(statement.query))}
  };
  try{
    const q=await roomStore(db);
    const seller='pi:seller',buyer='pi:buyer',stranger='pi:stranger';
    const call=(uid,op,input={})=>marketplace(q,uid,{displayName:uid},{op,...input},(body,status=200)=>({...body,status}));
    const fields={title:'Handmade bag',description:'Cotton',city:'Amman',price:5000000,photo:'data:image/jpeg;base64,/9j/AA=='};
    assert.equal((await call(seller,'marketSave',{...fields,photo:'data:image/svg+xml;base64,AA=='})).status,400);
    const {id}=await call(seller,'marketSave',fields);
    assert.ok(id);
    assert.equal((await call(buyer,'marketList',{seller})).products[0].id,id);
    assert.equal((await call(buyer,'marketSave',{...fields,id})).status,404);
    assert.equal((await call(buyer,'marketFeature',{id})).status,404);
    assert.equal((await call(seller,'marketFeature',{id})).status,200);
    assert.deepEqual(Object.keys((await call(buyer,'marketFeatured',{seller})).product),['id','title','price','seller']);
    assert.equal((await call(buyer,'marketProduct',{id})).product.featured,1);
    assert.equal((await call(seller,'marketOrder',{id,price:fields.price})).status,404);
    assert.equal((await call(buyer,'marketOrder',{id,price:1})).status,409);
    assert.equal((await call(buyer,'marketOrder',{id,price:fields.price})).status,200);
    assert.equal((await call(buyer,'marketOrder',{id,price:fields.price})).status,409);
    const {orders:[order]}=await call(seller,'marketOrders');
    const state=(uid,action)=>call(uid,'marketOrderState',{id:order.id,action});
    assert.deepEqual((await call(stranger,'marketOrders')).orders,[]);
    assert.equal((await state(buyer,'accept')).status,409);
    assert.equal((await state(stranger,'cancel')).status,409);
    assert.equal((await state(seller,'accept')).status,200);
    assert.equal((await state(buyer,'receive')).status,409);
    assert.equal((await state(seller,'ship')).status,200);
    assert.equal((await state(buyer,'cancel')).status,409);
    assert.equal((await state(buyer,'receive')).status,200);
    assert.equal((await call(buyer,'marketOrders')).orders[0].status,'received');
    await q('INSERT INTO direct_block(uid,peer,blocked) VALUES(?,?,1)',stranger,seller).run();
    assert.deepEqual((await call(stranger,'marketList')).products,[]);
    assert.equal((await call(stranger,'marketProduct',{id})).status,404);
    assert.equal((await call(stranger,'marketFeatured',{seller})).product,null);
    assert.equal((await call(stranger,'marketOrder',{id,price:fields.price})).status,409);
    await q('INSERT INTO account_freeze(target,event_id) VALUES(?,1)',seller).run();
    assert.deepEqual((await call(buyer,'marketList')).products,[]);
    await q('DELETE FROM account_freeze WHERE target=?',seller).run();
    assert.equal((await call(seller,'marketHide',{id})).status,200);
    assert.equal((await call(buyer,'marketFeatured',{seller})).product,null);
    assert.equal((await call(buyer,'marketProduct',{id})).status,404);
    assert.equal((await call(buyer,'marketOrders')).orders[0].title,fields.title);
  }finally{sql.close()}
});

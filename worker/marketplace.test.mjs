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
    sql.exec(`CREATE TABLE market_product (
      id TEXT PRIMARY KEY, seller TEXT NOT NULL, seller_name TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
      city TEXT NOT NULL, price INTEGER NOT NULL, photo TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0,
      created INTEGER NOT NULL DEFAULT(unixepoch())
    );
    INSERT INTO market_product(id,seller,seller_name,title,description,city,price,photo)
      VALUES('fedcba98-1234-4567-89ab-0123456789ab','pi:old-seller','Old seller','Legacy listing','Description','Amman',2000000,'fixture-photo');
    CREATE TABLE market_order (
      id TEXT PRIMARY KEY, product TEXT NOT NULL, buyer TEXT NOT NULL, buyer_name TEXT NOT NULL, seller TEXT NOT NULL,
      seller_name TEXT NOT NULL, title TEXT NOT NULL, price INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'requested',
      created INTEGER NOT NULL DEFAULT(unixepoch())
    );
    INSERT INTO market_order(id,product,buyer,buyer_name,seller,seller_name,title,price,status)
      VALUES('legacy','old-product','pi:old-buyer','Old buyer','pi:old-seller','Old seller','Legacy order',2000000,'received');`);
    const q=await roomStore(db);
    const seller='pi:seller',buyer='pi:buyer',stranger='pi:stranger';
    const call=(uid,op,input={})=>marketplace(q,uid,{displayName:uid},{op,...input},(body,status=200)=>({...body,status}));
    const legacy=(await call('pi:old-buyer','marketOrders')).orders[0];
    assert.equal(legacy.price,2000000);
    assert.equal(legacy.listed_price,null);
    assert.equal(legacy.buyer_number,null);
    const oldListing=(await call(buyer,'marketList',{seller:'pi:old-seller'})).products[0];
    assert.equal(oldListing.title,'Legacy listing');
    assert.equal(oldListing.country,null);
    assert.equal(oldListing.delivery,null);
    assert.deepEqual((await call(buyer,'marketList',{search:'OLD SELLER',category:'physical'})).products.map(p=>p.id),[oldListing.id]);
    const identity=await call(buyer,'marketBuyer');
    assert.match(identity.number,/^\d{7}$/);
    const fields={title:'Handmade bag',description:'Cotton',city:'Amman',country:'Jordan',delivery:'local_or_pickup',price:5000000,photo:'data:image/jpeg;base64,/9j/AA=='};
    assert.equal((await call(seller,'marketSave',{...fields,photo:'data:image/svg+xml;base64,AA=='})).status,400);
    const {id}=await call(seller,'marketSave',fields);
    assert.ok(id);
    assert.equal((await call(seller,'marketSave',{...fields,country:''})).status,400);
    assert.equal((await call(seller,'marketSave',{...fields,delivery:'invalid'})).status,400);
    assert.equal((await call(buyer,'marketProduct',{id})).product.country,'Jordan');
    assert.equal((await call(buyer,'marketProduct',{id})).product.delivery,'local_or_pickup');
    assert.equal((await call(seller,'marketSave',{...fields,id,delivery:'pickup'})).status,200);
    assert.equal((await call(buyer,'marketProduct',{id})).product.delivery,'pickup');
    assert.equal((await call(buyer,'marketList',{seller})).products[0].id,id);
    assert.deepEqual((await call(buyer,'marketList',{search:'cotton',category:'physical'})).products.map(p=>p.id),[id]);
    assert.deepEqual((await call(buyer,'marketList',{search:'cotton',category:'digital'})).products,[]);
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
    assert.equal(order.buyer_number,identity.number);
    assert.equal(order.listed_price,fields.price);
    const state=(uid,action,orderId=order.id)=>call(uid,'marketOrderState',{id:orderId,action});
    assert.deepEqual((await call(stranger,'marketOrders')).orders,[]);
    assert.equal((await state(buyer,'accept')).status,409);
    assert.equal((await state(stranger,'cancel')).status,409);
    assert.equal((await state(seller,'accept')).status,200);
    assert.equal((await state(buyer,'receive')).status,409);
    assert.equal((await state(seller,'ship')).status,200);
    assert.equal((await state(buyer,'cancel')).status,409);
    assert.equal((await state(buyer,'receive')).status,200);
    assert.equal((await call(buyer,'marketOrders')).orders[0].status,'received');
    const offer={id,price:fields.price,offerPrice:3500000,buyerName:'Buyer name',buyerNumber:'999'};
    assert.equal((await call(buyer,'marketOrder',{...offer,buyerName:' '})).status,400);
    for(const offerPrice of [0,-1,1.5,fields.price,fields.price+1]){
      assert.equal((await call(buyer,'marketOrder',{...offer,offerPrice})).status,400);
    }
    assert.equal((await call(buyer,'marketOrder',{...offer,price:fields.price+1})).status,409);
    assert.equal((await call(buyer,'marketOrder',offer)).status,200);
    const negotiated=(await call(seller,'marketOrders')).orders[0];
    assert.equal(negotiated.buyer_name,'Buyer name');
    assert.equal(negotiated.buyer_number,identity.number);
    assert.equal(negotiated.price,3500000);
    assert.equal(negotiated.listed_price,fields.price);
    assert.equal((await state(buyer,'reject',negotiated.id)).status,409);
    assert.equal((await state(seller,'reject',negotiated.id)).status,200);
    assert.equal((await call(buyer,'marketOrders')).orders[0].status,'rejected');
    assert.equal((await call(buyer,'marketOrder',offer)).status,200);
    const nextOffer=(await call(seller,'marketOrders')).orders[0];
    assert.equal((await state(seller,'accept',nextOffer.id)).status,200);
    assert.equal((await call(buyer,'marketOrders')).orders[0].price,3500000);
    await q('INSERT INTO direct_block(uid,peer,blocked) VALUES(?,?,1)',stranger,seller).run();
    assert.deepEqual((await call(stranger,'marketList',{seller})).products,[]);
    assert.deepEqual((await call(stranger,'marketList',{search:'cotton',category:'physical'})).products,[]);
    assert.equal((await call(stranger,'marketProduct',{id})).status,404);
    assert.equal((await call(stranger,'marketFeatured',{seller})).product,null);
    assert.equal((await call(stranger,'marketOrder',{id,price:fields.price})).status,409);
    await q('INSERT INTO account_freeze(target,event_id) VALUES(?,1)',seller).run();
    assert.deepEqual((await call(buyer,'marketList',{seller})).products,[]);
    await q('DELETE FROM account_freeze WHERE target=?',seller).run();
    assert.equal((await call(seller,'marketHide',{id})).status,200);
    assert.equal((await call(buyer,'marketFeatured',{seller})).product,null);
    assert.equal((await call(buyer,'marketProduct',{id})).status,404);
    assert.equal((await call(buyer,'marketOrders')).orders[0].title,fields.title);
  }finally{sql.close()}
});

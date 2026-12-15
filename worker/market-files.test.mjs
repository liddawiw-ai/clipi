import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {marketplace} from './marketplace.mjs';
import {marketFilePath,marketFileRequest,marketFileType} from './market-files.mjs';
import {roomStore} from './room-controls.mjs';

test('digital listing previews stay public to signed-in users and only verified payment unlocks the original',async t=>{
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  const db={
    prepare(statement){
      const bind=(...args)=>({
        all:async()=>({results:sql.prepare(statement).all(...args)}),
        first:async()=>sql.prepare(statement).get(...args),
        run:async()=>({meta:sql.prepare(statement).run(...args)})
      });
      return {bind,...bind()};
    },
    async batch(statements){return Promise.all(statements.map(s=>s.run()));}
  };
  const q=await roomStore(db);
  const originals=new Map();
  const env={PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture',CLIPI_OWNER_UID:'pi:owner',
    CLIP_MEDIA:{getByName:key=>({async fetch(url,{method='GET',body}={}){
      if(method==='PUT')originals.set(key,body);
      if(method==='DELETE')originals.delete(key);
      return method==='GET'?new Response(originals.get(key)||null,{status:originals.has(key)?200:404}):new Response(null,{status:204});
    }})}};
  const seller='pi:seller',buyer='pi:buyer',stranger='pi:stranger';
  const json=(body,status=200)=>Response.json(body,{status});
  const call=(uid,op,fields={})=>marketplace(q,uid,{displayName:uid},{op,...fields},json,env.CLIPI_OWNER_UID,{db,env});
  const listing={title:'Editable CV',description:'Two sections',purpose:'Open and edit the template',price:5000000,photo:'data:image/jpeg;base64,/9j/AA=='};
  const contents='Original editable resume content';
  function upload(filename,bytes=contents){
    const form=new FormData();
    form.append('listing',JSON.stringify(listing));
    form.append('file',new Blob([bytes]),filename);
    return marketFileRequest(new Request('https://clipi.test/market-files',{method:'POST',body:form}),null,db,q,seller,{},env,json);
  }
  assert.equal((await upload('unsafe.svg')).status,415);
  assert.equal((await upload('fake.docx')).status,415);
  assert.equal(marketFileType(new TextEncoder().encode('%PDF-1.7'),'preview.pdf'),'application/pdf');
  const uploadResponse=await upload('قالب.txt');
  assert.equal(uploadResponse.status,200,await uploadResponse.clone().text());
  const {id}=await uploadResponse.json();
  const matches=await (await call(buyer,'marketList',{search:'قالب',category:'digital'})).json();
  assert.deepEqual(matches.products.map(p=>p.id),[id]);
  const download=uid=>{
    const path='/market-files/'+id;
    return marketFileRequest(new Request('https://clipi.test'+path),marketFilePath.exec(path),db,q,uid,{},env,json);
  };
  const {product}=await (await call(buyer,'marketProduct',{id})).json();
  assert.equal(product.file_name,'قالب.txt');
  assert.equal(product.file_purpose,listing.purpose);
  assert.equal(product.photo,listing.photo);
  assert.equal(product.downloadable,false);
  assert.ok(!JSON.stringify(product).includes(contents));
  assert.equal((await download(stranger)).status,404);
  assert.equal(await (await download(seller)).text(),contents);
  assert.equal((await call(seller,'marketSave',{...listing,id,price:6000000,purpose:'Edit in a text editor'})).status,200);
  assert.equal((await call(buyer,'marketOrder',{id,price:5000000})).status,409);
  assert.equal((await call(buyer,'marketOrder',{id,price:6000000})).status,200);
  const {orders:[order]}=await (await call(buyer,'marketOrders')).json();
  assert.equal(order.status,'accepted');
  assert.equal(order.digital,1);
  assert.equal((await call(seller,'marketOrderState',{id:order.id,action:'ship'})).status,409);
  assert.equal((await download(buyer)).status,404);
  assert.deepEqual(await (await call(buyer,'marketPayQuote',{id:order.id})).json(),{id:order.id,price:6000000,payment:null});
  const paymentId='receipt-market-1',txid='c'.repeat(64),input={paymentId,accessToken:'fixture'};
  const payment={identifier:paymentId,user_uid:'buyer',amount:6,direction:'user_to_app',network:'Pi Network',
    metadata:{kind:'market_digital_file',order:order.id},transaction:null,
    status:{developer_approved:false,developer_completed:false,transaction_verified:false,cancelled:false,user_cancelled:false}};
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('/me'))return json({uid:'buyer'});
    if(url.endsWith('/approve'))payment.status.developer_approved=true;
    if(url.endsWith('/complete'))payment.status.developer_completed=true;
    return json(payment);
  });
  assert.equal((await call(stranger,'marketPayApprove',input)).status,403);
  payment.amount=5;
  assert.equal((await call(buyer,'marketPayApprove',input)).status,403);
  payment.amount=6;
  assert.equal((await call(buyer,'marketPayApprove',input)).status,200);
  assert.equal((await call(buyer,'marketOrderState',{id:order.id,action:'cancel'})).status,409);
  assert.equal((await call(buyer,'marketPayComplete',{...input,txid})).status,409);
  assert.equal((await download(buyer)).status,404);
  payment.status.transaction_verified=true;
  payment.transaction={txid};
  const complete=()=>call(buyer,'marketPayComplete',{...input,txid});
  assert.equal((await complete()).status,200);
  assert.equal((await complete()).status,200);
  assert.equal((await call(buyer,'marketOrder',{id,price:6000000})).status,409);
  assert.equal((await call(seller,'marketHide',{id})).status,200);
  assert.equal((await call(buyer,'marketProduct',{id})).status,404);
  const received=await download(buyer);
  assert.equal(received.headers.get('Cache-Control'),'private, no-store');
  assert.match(received.headers.get('Content-Disposition'),/^attachment/);
  assert.equal(await received.text(),contents);
  assert.equal((await download(stranger)).status,404);
  assert.equal((await call(seller,'marketSales')).status,403);
  const {sales}=await (await call('pi:owner','marketSales')).json();
  assert.equal(sales[0].price,6000000);
  assert.equal((await call('pi:owner','marketRecordSettlement',{id:order.id,receipt:'d'.repeat(64)})).status,200);
  assert.ok((await (await call(seller,'marketOrders')).json()).orders[0].settled);
});

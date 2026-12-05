import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';

test('the Testnet app can open separately from existing room invitation links', async ()=>{
  const env={PI_GIFTS_TESTNET:'1',CLIPI_WEB_ENTRY:'room',
    CLIPI_APP:{fetch:url=>new Response(new URL(url).pathname)}};
  const open=path=>worker.fetch(new Request('https://clipi.test'+path),env);
  assert.equal(await (await open('/clipi')).text(),'/index.html');
  assert.match(await (await open('/room')).text(),/<!doctype html>/i);
});

test('the Pi Wallet button uses the native PiNet link instead of the web download page',()=>{
  const wallet=readFileSync(new URL('../pi-web/DiamondWallet.jsx',import.meta.url),'utf8');
  assert.match(wallet,/<a href="pi:\/\/wallet\.pinet\.com" target="_top">/);
  assert.doesNotMatch(wallet,/<a href="https:\/\/wallet\.pinet\.com"/);
});

test('wallet linking uses the verified Pi identity and keeps accounts separate', async t=>{
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  const db={
    prepare(query){return {query,bind(...args){const stmt=sql.prepare(query);return {
      query,args,first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})
    }}}},
    batch(statements){return statements.map(s=>{
      if(!s.args)return sql.exec(s.query);
      return s.query.startsWith('SELECT')?s.all():s.run();
    })}
  };
  const env={PI_GIFTS_DB:db,PI_GIFTS_TESTNET:'1'};
  const addresses={first:'G'+'A'.repeat(55),second:'G'+'B'.repeat(55)};
  const receipt='car_receipt',txid='a'.repeat(64);
  let paymentUser='first';
  const firebaseToken=uid=>'fixture.'+Buffer.from(JSON.stringify({sub:uid,firebase:{sign_in_provider:'custom'}})).toString('base64url')+'.test';
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(new URL(url).hostname==='identitytoolkit.googleapis.com'){
      const claims=JSON.parse(Buffer.from(JSON.parse(options.body).idToken.split('.')[1],'base64url'));
      return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
    }
    if(url==='https://api.minepi.com/v2/payments/'+receipt){
      assert.equal(options.headers.Authorization,'Key fixture');
      return Response.json({identifier:receipt,user_uid:paymentUser,network:'Pi Network',direction:'user_to_app',
        from_address:addresses.second,status:{developer_completed:true,transaction_verified:true},transaction:{txid}});
    }
    assert.equal(String(url),'https://api.minepi.com/v2/me');
    const id=options.headers.Authorization.slice('Bearer '.length);
    if(id==='expired')return Response.json({}, {status:401});
    return Response.json({uid:id==='missing'?'second':id,wallet_address:addresses[id]});
  });
  const request=(uid,op,body={})=>worker.fetch(new Request('https://clipi.test/account-number',{
    method:'POST',headers:{Authorization:'Bearer '+firebaseToken(uid)},body:JSON.stringify({op,...body})
  }),env);
  const link=(uid,accessToken,extra)=>request('pi:'+uid,'linkHostWallet',{accessToken,...extra});
  const status=async uid=>(await (await request('pi:'+uid,'wallet')).json()).walletAddress;
  assert.equal((await link('first','first')).status,200);
  assert.equal(await status('first'),addresses.first);
  assert.equal(await status('second'),null);
  assert.equal((await link('second','first')).status,409);
  assert.equal((await link('second','expired')).status,401);
  assert.equal((await link('second','missing',{walletAddress:addresses.first})).status,422);
  assert.equal(await status('second'),null);
  assert.equal((await request('pi:second','saveHostWalletDraft',{walletAddress:addresses.second})).status,200);
  const secondWallet=await (await request('pi:second','wallet')).json();
  assert.equal(secondWallet.walletDraftAddress,addresses.second);
  assert.equal(secondWallet.walletAddress,null);
  const firstWallet=await (await request('pi:first','wallet')).json();
  assert.equal(firstWallet.walletDraftAddress,null);
  assert.equal(firstWallet.walletAddress,addresses.first);
  assert.equal((await request('pi:second','saveHostWalletDraft',{walletAddress:'invalid'})).status,400);
  assert.equal((await request('unlinked-email','saveHostWalletDraft',{walletAddress:addresses.second})).status,403);
  assert.equal((await link('second','second',{walletAddress:addresses.first})).status,422);
  assert.equal(await status('second'),null);
  env.PI_GIFTS_NETWORK='mainnet';
  env.PI_NETWORK_API_KEY='fixture';
  sql.prepare("INSERT INTO premium_order(id,uid,sku,network,price,created,payment,txid,granted) VALUES('car_order','pi:second','midnight-car','Pi Network',1,1,?,?,1)").run(receipt,txid);
  assert.equal((await link('second','missing',{walletAddress:addresses.second})).status,422);
  paymentUser='second';
  assert.equal((await link('second','missing',{walletAddress:addresses.second})).status,200);
  assert.equal((await link('second','missing',{walletAddress:addresses.first,replaceWallet:true})).status,422);
  assert.equal(await status('second'),addresses.second);
  assert.equal(await status('first'),addresses.first);
  assert.equal((await request('unlinked-email','linkHostWallet',{accessToken:'first'})).status,403);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM host_pi_wallet').get().n,2);

  const unlink=(uid,walletAddress)=>request('pi:'+uid,'unlinkHostWallet',{walletAddress});
  assert.equal((await request('unlinked-email','unlinkHostWallet',{walletAddress:addresses.first})).status,403);
  assert.equal((await unlink('first','invalid')).status,400);
  assert.equal((await unlink('first',addresses.second)).status,409);
  assert.equal(await status('first'),addresses.first);
  assert.equal(await status('second'),addresses.second);
  assert.equal((await (await request('pi:second','wallet')).json()).walletDraftAddress,addresses.second);
  const removed=await unlink('second',addresses.second);
  assert.equal(removed.status,200);
  assert.deepEqual(await removed.json(),{walletAddress:null,walletDraftAddress:null});
  assert.equal(await status('second'),null);
  assert.equal(await status('first'),addresses.first);
  assert.equal((await (await request('pi:second','wallet')).json()).walletDraftAddress,null);
  assert.equal((await unlink('second',addresses.second)).status,200);
  assert.equal((await link('second','second')).status,200);
  assert.equal(await status('second'),addresses.second);
});

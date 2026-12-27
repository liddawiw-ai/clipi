import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import mainnet from './test-mainnet.mjs';
import {boundedRequestText, RequestBodyTooLarge, secureResponse} from './http-safety.mjs';

test('bounded reads preserve UTF-8 across chunks and cancel an oversized request stream', async () => {
  const bytes = new TextEncoder().encode('عربي');
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 1));
      controller.enqueue(bytes.subarray(1));
      controller.close();
    }
  });
  const read = await boundedRequestText(new Request('https://clipi.test/', {
    method: 'POST', body: stream, duplex: 'half'
  }), bytes.length);
  assert.equal(read, 'عربي');
  let canceled = false;
  const oversized = new Request('https://clipi.test/', {
    method: 'POST', duplex: 'half',
    body: new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(8)); },
      cancel() { canceled = true; }
    })
  });
  await assert.rejects(boundedRequestText(oversized, 4), RequestBodyTooLarge);
  assert.equal(canceled, true);
});

test('response headers preserve partial media content and existing referrer policies', async () => {
  const request = new Request('https://clipi.test/video');
  const result = secureResponse(request, new Response('clip', {status: 206, headers: {
    'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-3/12',
    'Cache-Control': 'public, max-age=3600', 'Referrer-Policy': 'no-referrer'
  }}));
  assert.equal(result.status, 206);
  assert.equal(result.headers.get('Content-Range'), 'bytes 0-3/12');
  assert.equal(result.headers.get('Cache-Control'), 'public, max-age=3600');
  assert.equal(result.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(result.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(await result.text(), 'clip');
});

test('mainnet hardens HTML and rejects oversized account JSON before contacting Firebase', async t => {
  const env = {PI_GIFTS_NETWORK: 'mainnet', CLIPI_APP: {
    fetch: async () => new Response('<!doctype html><title>Clipi</title>', {headers: {'Content-Type': 'text/html'}})
  }};
  const get = await mainnet.fetch(new Request('https://clipi.test/play'), env);
  assert.equal(get.status, 200);
  assert.match(get.headers.get('Strict-Transport-Security'), /max-age=/);
  assert.match(get.headers.get('Content-Security-Policy'), /object-src 'none'/);
  const outbound = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected upstream request'); });
  const request = new Request('https://clipi.test/mobile-community/account-number', {
    method: 'POST', headers: {Authorization: 'Bearer fixture-token'},
    body: JSON.stringify({op: 'walletRead', payload: 'a'.repeat(1_048_576)})
  });
  const result = await mainnet.fetch(request, env);
  assert.equal(result.status, 413);
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
  assert.equal(outbound.mock.callCount(), 0);
});

test('authenticated wallet writes respect the account limit while status reads remain available', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const db = {
    prepare(query) {
      return {query, bind(...args) {
        const statement = sqlite.prepare(query);
        return {
          first: () => statement.get(...args),
          all: () => ({results: statement.all(...args)}),
          run: () => ({meta: statement.run(...args)})
        };
      }};
    },
    batch(statements) { for (const {query} of statements) sqlite.exec(query); }
  };
  const project='clipi-fixture',uid='wallet-owner';
  const claims={sub:uid,aud:project,iss:'https://securetoken.google.com/'+project,
    auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'password'}};
  const bearer='Bearer fixture.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture';
  t.mock.method(globalThis,'fetch',async()=>Response.json({users:[{localId:uid,createdAt:'1000'}]}));
  const counters=[];
  const env={PI_GIFTS_NETWORK:'mainnet',FIREBASE_PROJECT_ID:project,PI_GIFTS_DB:db,
    WALLET_WRITE_RATE:{limit:async ({key})=>{counters.push(key);return {success:false};}},
    WALLET_RECOVERY:{idFromName:v=>v,get:()=>({fetch:async()=>Response.json({protected:true})})}};
  const request=op=>new Request('https://clipi.test/mobile-community/account-number',{method:'POST',
    headers:{Authorization:bearer},body:JSON.stringify({op:'walletManageDevice',device:{op}})});
  const denied=await mainnet.fetch(request('securityUnlockPin'),env);
  assert.equal(denied.status,429);
  assert.equal(denied.headers.get('Retry-After'),'60');
  const status=await mainnet.fetch(request('securityStatus'),env);
  assert.equal(status.status,200);
  assert.deepEqual(counters,[uid]);
});

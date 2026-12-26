import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Exact production module has no imports. Load ESM despite Pi's legacy commonjs package.
const {queuePiVideo}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../PiShortUpload.js',import.meta.url))).toString('base64'));
const expired=()=>Object.assign(Error('expired'),{code:'PI_SHORT_UPLOAD_EXPIRED',status:409});
const setup=()=>({file:new Blob([new Uint8Array([1,2])]),job:{id:crypto.randomUUID(),parts:[]},endpoint:'https://test.invalid',getToken:async()=>'',onProgress:()=>{}});
test('quota rejection retains exact retry ID and expiry resets only once without automatic new send',async()=>{
  const p=setup(),old=p.job.id;let calls=0;
  await assert.rejects(queuePiVideo({...p,request:async()=>{calls++;throw Object.assign(Error('limited'),{code:'PI_SHORT_UPLOAD_QUOTA',status:429})}}),/limited/);
  assert.equal(p.job.id,old);assert.equal(calls,1);
  await assert.rejects(queuePiVideo({...p,request:async()=>{calls++;throw expired()}}),/expired/);
  assert.notEqual(p.job.id,old);assert.deepEqual(p.job.parts,[]);assert.equal(calls,2);
});
test('expired upload part and finish require an explicit fresh-ID retry',async t=>{
  const p=setup(),old=p.job.id;let requestCount=0,fetchCount=0;
  t.mock.method(globalThis,'fetch',async()=>{fetchCount++;return Response.json({error:'expired',code:'PI_SHORT_UPLOAD_EXPIRED'},{status:409})});
  await assert.rejects(queuePiVideo({...p,request:async()=>{requestCount++;return {id:old,state:'uploading',partSize:2}}}),/expired/);
  assert.notEqual(p.job.id,old);assert.equal(requestCount,1);assert.equal(fetchCount,1);
  const afterPart=p.job.id;p.job.parts.push({partNumber:1,etag:'tag'});
  await assert.rejects(queuePiVideo({...p,request:async(_path,input)=>{requestCount++;if(input.op==='shortPiFinish')throw expired();return{id:afterPart,state:'uploading',partSize:2}}}),/expired/);
  assert.notEqual(p.job.id,afterPart);assert.deepEqual(p.job.parts,[]);assert.equal(requestCount,3);assert.equal(fetchCount,1);
});

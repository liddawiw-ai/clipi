import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Exact production module has no imports. Load ESM despite Pi's legacy commonjs package.
const {queuePiVideo,admitPiVideo}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../PiShortUpload.js',import.meta.url))).toString('base64'));
const expired=()=>Object.assign(Error('expired'),{code:'PI_SHORT_UPLOAD_EXPIRED',status:409});
const setup=()=>({file:new Blob([new Uint8Array([1,2])]),job:{id:crypto.randomUUID(),parts:[]},endpoint:'https://test.invalid',getToken:async()=>'',onProgress:()=>{}});
test('capacity waits then automatically retries same job ID, expiry requires a fresh ID',async()=>{
  const p=setup(),old=p.job.id;let calls=0,waiting=0;
  const input={id:old};
  const result=await admitPiVideo({input,request:async(_path,data)=>{assert.equal(data.id,old);if(++calls===1)throw Object.assign(Error('busy'),{code:'PI_SHORT_UPLOAD_QUOTA'});return {id:old,state:'uploading'}},wait:async()=>{},onWaiting:()=>waiting++});
  assert.equal(result.id,old);assert.equal(calls,2);assert.equal(waiting,1);
  await assert.rejects(queuePiVideo({...p,request:async()=>{calls++;throw expired()}}),/expired/);
  assert.notEqual(p.job.id,old);assert.deepEqual(p.job.parts,[]);
});
test('cancelled capacity wait stops retrying',async()=>{
  const controller=new AbortController();let calls=0;
  await assert.rejects(admitPiVideo({input:{id:'test'},signal:controller.signal,request:async()=>{calls++;throw Object.assign(Error('busy'),{code:'PI_SHORT_UPLOAD_QUOTA'})},onWaiting:()=>controller.abort()}),/abort/i);
  assert.equal(calls,1);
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

test('Pi upload sends creator download choice, and legacy/default uploads stay allowed',async()=>{
  for(const value of [false,true,undefined]){
    const p=setup();
    const result=await queuePiVideo({...p,allowDownload:value,request:async(_path,input)=>{
      assert.equal(input.op,'shortPiBegin');
      assert.equal(input.allowDownload,value!==false);
      return {id:p.job.id,state:'processing'};
    }});
    assert.equal(result.state,'processing');
  }
});

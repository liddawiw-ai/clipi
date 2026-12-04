import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

test('Pi serves all four photographic camera assets through the Worker',async()=>{
  const root='https://example.test/clipi-filters/hair-v1/';
  const env={PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(request){
    return new Response(request.method==='GET'?'photo':null,{headers:{'Content-Type':'image/webp'}});
  }}};
  for(const id of ['hair','hair-fade','hair-curly','hair-gray']){
    const url=root+id+'.webp';
    const response=await worker.fetch(new Request(url),env);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('Content-Type'),'image/webp');
    assert.equal(await response.text(),'photo');
    const head=await worker.fetch(new Request(url,{method:'HEAD'}),env);
    assert.equal(head.status,200);
    assert.equal(await head.text(),'');
  }
  assert.equal((await worker.fetch(new Request(root+'other.webp'),env)).status,404);
});

test('Pi serves immutable versioned media and preserves partial, missing and HEAD responses',async ()=>{
  const root='https://example.test';
  const path='/pi-assets/test-ABCDEFG2.mp3';
  const call=(path,options={})=>worker.fetch(new Request(root+path,options),{CLIPI_APP:{fetch(request){
    assert.equal(new URL(request.url).pathname,path);
    if(path.includes('missing'))return new Response(null,{status:404});
    if(request.headers.get('Range')==='bytes=0-1')return new Response('ab',{status:206,headers:{'Content-Range':'bytes 0-1/4','Content-Type':'audio/mpeg'}});
    return new Response(request.method==='HEAD'?null:'abcd',{headers:{'Content-Type':'audio/mpeg'}});
  }}});
  assert.equal(await (await call(path)).text(),'abcd');
  const head=await call(path,{method:'HEAD'});
  assert.match(head.headers.get('Cache-Control'),/immutable/);
  assert.equal(await head.text(),'');
  const partial=await call(path,{headers:{Range:'bytes=0-1'}});
  assert.equal(partial.status,206);
  assert.equal(partial.headers.get('Content-Type'),'audio/mpeg');
  assert.equal(partial.headers.get('Content-Range'),'bytes 0-1/4');
  assert.equal(await partial.text(),'ab');
  const missing=await call('/pi-assets/missing-ABCDEFG2.mp3');
  assert.equal(missing.status,404);
  assert.equal(missing.headers.has('Cache-Control'),false);
  for(const id of ['palace','aurora','dunes']){
    for(const ext of ['mp4','jpg']){
      const removed=await worker.fetch(new Request(root+'/shorts/starter/'+id+'.'+ext),{});
      assert.equal(removed.status,404);
    }
  }
});

test('Pi serves hashed application modules as cached JavaScript',async()=>{
  const env={CLIPI_APP:{fetch(request){
    return new Response(request.method==='HEAD'?null:'export {}',{headers:{'Content-Type':'text/javascript'}});
  }}};
  const url='https://example.test/pi-modules/clip-editor-ABCDEFG2.js';
  const script=await worker.fetch(new Request(url),env);
  assert.equal(await script.text(),'export {}');
  assert.equal(script.headers.get('Content-Type'),'text/javascript');
  assert.match(script.headers.get('Cache-Control'),/immutable/);
  const head=await worker.fetch(new Request(url,{method:'HEAD'}),env);
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
});

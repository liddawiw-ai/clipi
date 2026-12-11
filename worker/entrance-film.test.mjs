import test from 'node:test';
import assert from 'node:assert/strict';
import {serveEntranceFilm} from './entrance-film.mjs';

const url='https://clipi.test/entrance-cinema/road-1.mp4';
const assets={fetch:async()=>new Response('0123456789',{headers:{'Content-Type':'video/mp4','Content-Length':'10'}})};

test('entrance films support iOS media range probes even when the asset serves a whole file',async()=>{
  const result=await serveEntranceFilm(new Request(url,{headers:{Range:'bytes=0-1'}}),assets);
  assert.equal(result.status,206);
  assert.equal(result.headers.get('Content-Range'),'bytes 0-1/10');
  assert.equal(result.headers.get('Accept-Ranges'),'bytes');
  assert.equal(result.headers.get('Content-Length'),'2');
  assert.equal(result.headers.get('Content-Type'),'video/mp4');
  assert.equal(await result.text(),'01');
});

test('entrance films handle suffix and unsatisfiable ranges',async()=>{
  const last=await serveEntranceFilm(new Request(url,{headers:{Range:'bytes=-3'}}),assets);
  assert.equal(last.status,206);
  assert.equal(await last.text(),'789');
  const outside=await serveEntranceFilm(new Request(url,{headers:{Range:'bytes=10-'}}),assets);
  assert.equal(outside.status,416);
  assert.equal(outside.headers.get('Content-Range'),'bytes */10');
  assert.equal(await outside.text(),'');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {runUploadBatch} from '../pi-batch-queue.mjs';
test('ten selected videos finish once with at most three parallel operations',async()=>{
  let active=0,peak=0;const seen=[];
  await runUploadBatch(Array.from({length:10},(_,i)=>i),async item=>{
    active++;peak=Math.max(active,peak);await new Promise(r=>setTimeout(r,2));seen.push(item);active--;
  });
  assert.equal(peak,3);assert.deepEqual(seen.sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8,9]);
});
test('pause leaves unstarted files in queue',async()=>{
  const c=new AbortController();const seen=[];
  await runUploadBatch(Array.from({length:10},(_,i)=>i),async item=>{seen.push(item);c.abort();},c.signal);
  assert.deepEqual(seen,[0]);
});

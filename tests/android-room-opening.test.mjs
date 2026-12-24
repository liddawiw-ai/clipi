import test from 'node:test';
import assert from 'node:assert/strict';
import {retryOpening,transientOpeningError,createReservedRoom} from '../android-room-opening.mjs';
test('transport retry recovers without repeating permanent authorization errors and stops when cancelled',async()=>{
 let attempts=0;
 assert.equal(await retryOpening(async()=>{if(++attempts===1)throw new TypeError('Network request failed');return 7},()=>true,async()=>{}),7);
 assert.equal(attempts,2);
 for(const status of [401,403,409,422])assert.equal(transientOpeningError({status}),false);
 attempts=0;let active=true;
 await assert.rejects(retryOpening(async()=>{attempts++;throw new TypeError('Network request failed')},()=>active,async()=>{active=false}),{name:'AbortError'});
 assert.equal(attempts,1);
});
test('lost transaction response retries same reserved document without duplicate write',async()=>{
 const data={ownerUid:'owner',type:'audio',name:'room',status:'open'};
 let saved=null,writes=0,attempts=0;
 const db={runTransaction:async f=>{const result=await f({get:async()=>({exists:()=>!!saved,data:()=>saved}),set:(_,value)=>{saved=value;writes++}});if(++attempts===1)throw Object.assign(Error('lost result'),{code:'firestore/unavailable'});return result}};
 const ref={id:'reserved'};
 assert.deepEqual(await retryOpening(()=>createReservedRoom(db,ref,data),()=>true,async()=>{}),{...data,id:'reserved'});
 assert.equal(writes,1);
 await assert.rejects(createReservedRoom(db,ref,{...data,ownerUid:'different'}));
});

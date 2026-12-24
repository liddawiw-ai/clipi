import assert from 'node:assert/strict';
import {test} from 'node:test';
import {retryOpeningStep,createReservedRoom,transientRoomOpeningError} from '../room-opening.mjs';
test('Safari Load failed and temporary server errors retry without bypassing checks',async()=>{
  let n=0;const delays=[];
  const result=await retryOpeningStep(async()=>{
    n++;
    if(n===1)throw new TypeError('Load failed');
    if(n===2)throw Object.assign(new Error('busy'),{status:503});
    return {ok:true};
  },()=>true,async ms=>delays.push(ms));
  assert.deepEqual(result,{ok:true});assert.equal(n,3);assert.deepEqual(delays,[350,1100]);
});
test('denied room admission is never retried or treated as permitted',async()=>{
  let n=0;const denial=Object.assign(new Error('limited'),{status:403});
  await assert.rejects(retryOpeningStep(async()=>{n++;throw denial},()=>true,async()=>{}),e=>e===denial);
  assert.equal(n,1);assert.equal(transientRoomOpeningError({code:'permission-denied'}),false);
});
test('cancelling while waiting prevents another request',async()=>{
  let n=0,active=true;
  const answer=await retryOpeningStep(async()=>{n++;throw new TypeError('Load failed')},()=>active,async()=>{active=false});
  assert.equal(answer,null);assert.equal(n,1);
});
test('opening retains the same document after a lost acknowledgement',async()=>{
  const ref={id:'same-room'},data={name:'Room',ownerUid:'owner',status:'open',type:'audio'};
  let stored,writes=0,calls=0;
  const db={runTransaction:async fn=>{
    calls++;
    const result=await fn({get:async()=>({exists:!!stored,data:()=>stored}),set:(_ref,value)=>{stored=value;writes++}});
    if(calls===1)throw new TypeError('Load failed');
    return result;
  }};
  const room=await retryOpeningStep(()=>createReservedRoom(db,ref,data),()=>true,async()=>{});
  assert.equal(room.id,ref.id);assert.equal(writes,1);
  await assert.rejects(createReservedRoom(db,ref,{...data,ownerUid:'other'}),/ROOM_RESERVATION_CONFLICT/);assert.equal(writes,1);
});

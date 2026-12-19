import test from 'node:test';
import assert from 'node:assert/strict';
import {definitivelyInvalidAccount,verifyWithRecovery} from '../android-admission-retry.mjs';

test('a rejected request and a connectivity failure retry with the same session',async()=>{
  let attempts=0;
  const wait=[];
  const verified=await verifyWithRecovery(async()=>{
    ++attempts;
    if(attempts===1)throw {status:401};
    if(attempts===2)throw new TypeError('offline');
  },()=>true,{wait:async delay=>{wait.push(delay);}});
  assert.equal(verified,true);
  assert.equal(attempts,3);
  assert.deepEqual(wait,[1100,2600]);
  assert.equal(definitivelyInvalidAccount({status:401}),false);
  assert.equal(definitivelyInvalidAccount({code:'auth/user-token-expired'}),false);
});

test('an age requirement or explicit account suspension does not retry or become admitted',async()=>{
  for(const error of [{code:'AGE_REQUIRED',status:403},{code:'ACCOUNT_SUSPENDED',status:403}]){
    let attempted=0;
    await assert.rejects(verifyWithRecovery(async()=>{attempted++;throw error;},()=>true),value=>value===error);
    assert.equal(attempted,1);
  }
});

test('changing the signed-in account stops an older retry',async()=>{
  let current=true,attempts=0;
  const result=await verifyWithRecovery(async()=>{attempts++;throw {status:503};},()=>current,
    {wait:async()=>{current=false;}});
  assert.equal(result,false);
  assert.equal(attempts,1);
});

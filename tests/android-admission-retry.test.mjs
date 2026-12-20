import test from 'node:test';
import assert from 'node:assert/strict';
import {definitivelyInvalidAccount,recoverableAdmission,restoreSavedGoogleAccount,verifyWithRecovery} from '../android-admission-retry.mjs';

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

test('an offline restore requires a recent admission for the same Firebase account',()=>{
  const now=100_000_000;
  const saved={uid:'phone-user',verifiedAt:now-10_000};
  assert.equal(recoverableAdmission({code:'ADMISSION_TIMEOUT'},saved,saved.uid,now),true);
  assert.equal(recoverableAdmission(new TypeError('offline'),saved,'other-user',now),false);
  assert.equal(recoverableAdmission(new TypeError('offline'),null,saved.uid,now),false);
  assert.equal(recoverableAdmission({status:503},{...saved,verifiedAt:now-86_400_000},saved.uid,now),false);
  for(const error of [{status:401},{status:403,code:'AGE_REQUIRED'},{code:'ACCOUNT_SUSPENDED'},{code:'auth/user-token-expired'}]){
    assert.equal(recoverableAdmission(error,saved,saved.uid,now),false);
  }
});

test('cold launch silently restores only the saved Google and Firebase identities',async()=>{
  const record={uid:'firebase-user',googleUid:'google-user'};
  let exchanged=0,rejected=null;
  const options={
    canStart:()=>true,
    getGoogleAccount:async()=>({user:{id:'google-user'},idToken:'test-token'}),
    signIn:async token=>{assert.equal(token,'test-token');exchanged++;return {uid:'firebase-user'};},
    rejectAccount:async account=>{rejected=account.uid;},
  };
  assert.equal(await restoreSavedGoogleAccount(record,options),true);
  assert.equal(await restoreSavedGoogleAccount({uid:record.uid},options),false);
  assert.equal(await restoreSavedGoogleAccount(record,{...options,getGoogleAccount:async()=>null}),false);
  assert.equal(await restoreSavedGoogleAccount(record,{...options,getGoogleAccount:async()=>({user:{id:'other-google'},idToken:'test-token'})}),false);
  assert.equal(exchanged,1);
  assert.equal(await restoreSavedGoogleAccount(record,{...options,signIn:async()=>({uid:'other-firebase'})}),false);
  assert.equal(rejected,'other-firebase');
});

test('silent recovery stops when Firebase has already restored a session',async()=>{
  let canStart=true;
  const result=await restoreSavedGoogleAccount({uid:'firebase-user',googleUid:'google-user'},{
    canStart:()=>canStart,
    getGoogleAccount:async()=>{canStart=false;return {user:{id:'google-user'},idToken:'test-token'};},
    signIn:async()=>assert.fail('An existing Firebase account must not be replaced'),
  });
  assert.equal(result,false);
});

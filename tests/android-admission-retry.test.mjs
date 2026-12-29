import test from 'node:test';
import assert from 'node:assert/strict';
import {definitivelyInvalidAccount,observePlayAuthSession,recoverableAdmission,signInWithSocialCredential,verifyWithRecovery} from '../android-admission-retry.mjs';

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

function simulateFirebase(){
  const authListeners=new Set(),tokenListeners=new Set();
  const firebase={
    currentUser:null,
    onAuthStateChanged(listener){authListeners.add(listener);return ()=>authListeners.delete(listener);},
    onIdTokenChanged(listener){tokenListeners.add(listener);return ()=>tokenListeners.delete(listener);},
  };
  return {
    firebase,
    authChanged(user){firebase.currentUser=user;for(const listener of authListeners)listener(user);},
    tokenChanged(user){firebase.currentUser=user;for(const listener of tokenListeners)listener(user);},
    listenerCount:()=>authListeners.size+tokenListeners.size,
  };
}

test('a saved email session arriving through the token listener opens once without showing login',async()=>{
  const {firebase,authChanged,tokenChanged,listenerCount}=simulateFirebase();
  const account={uid:'saved-email-account'};
  const states=[];
  let endStartupWait;
  const stop=observePlayAuthSession(firebase,{
    readSavedAdmission:async()=>({uid:account.uid}),
    wait:()=>new Promise(resolve=>{endStartupWait=resolve;}),
    onMissingSession:()=>assert.fail('The native email session is available'),
    onAccount:user=>states.push(user),
  });
  authChanged(null);
  await new Promise(setImmediate);
  assert.deepEqual(states,[]);
  tokenChanged(account);
  authChanged(account);
  endStartupWait();
  await new Promise(setImmediate);
  assert.deepEqual(states,[account]);
  authChanged(null);
  assert.deepEqual(states,[account,null]);
  stop();
  assert.equal(listenerCount(),0);
});

test('a saved verification record cannot open the app without a real Firebase session',async()=>{
  const {firebase,authChanged,tokenChanged}=simulateFirebase();
  const states=[];
  let missing=0;
  const stop=observePlayAuthSession(firebase,{
    readSavedAdmission:async()=>({uid:'previous-account'}),
    wait:async()=>{},
    onMissingSession:()=>missing++,
    onAccount:user=>states.push(user),
  });
  authChanged(null);
  tokenChanged(null);
  await new Promise(setImmediate);
  assert.deepEqual(states,[null]);
  assert.equal(missing,1);
  stop();
});

test('Google and Facebook retry one interrupted Firebase credential exchange',async()=>{
  for(const providerId of ['google.com','facebook.com']){
    const credential={providerId},user={uid:providerId};
    const attempts=[];
    const firebase={
      currentUser:null,
      async signInWithCredential(value){
        attempts.push(value);
        if(attempts.length===1)throw {code:'auth/network-request-failed'};
        return {user};
      },
    };
    assert.deepEqual(await signInWithSocialCredential(firebase,credential,{wait:async()=>{}}),{user});
    assert.deepEqual(attempts,[credential,credential]);
  }
});

test('social login does not retry a rejected credential or overwrite a changed account',async()=>{
  for(const code of ['auth/invalid-credential','auth/network-request-failed']){
    let calls=0;
    const failure={code};
    const firebase={
      currentUser:null,
      async signInWithCredential(){calls++;throw failure;},
    };
    const wait=async()=>{
      assert.equal(code,'auth/network-request-failed');
      firebase.currentUser={uid:'another-account'};
    };
    await assert.rejects(signInWithSocialCredential(firebase,{}, {wait}),error=>error===failure);
    assert.equal(calls,1);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {operate,requireGrant} from './wallet-device.mjs';
import {phoneWalletSecurity} from './wallet-pin.mjs';

function fixture(){
 const records=new Map([['wallet/owner',{availablePoints:2000}],['wallet/other',{availablePoints:300}]]);
 function record(path){return {path,get:async()=>({data:()=>records.get(path)}),collection:()=>({doc:id=>record(path+'/'+id)})};}
 const db={
  collection:()=>({doc:uid=>record('wallet/'+uid)}),
  async runTransaction(callback){
   const writes=[];
   const value=await callback({
    get:ref=>ref.get(),
    set:(ref,data,options)=>writes.push(()=>records.set(ref.path,options?.merge?{...records.get(ref.path),...data}:data)),
    update:(ref,data)=>writes.push(()=>records.set(ref.path,{...records.get(ref.path),...data})),
    delete:ref=>writes.push(()=>records.delete(ref.path)),
   });
   writes.forEach(write=>write());
   return value;
  },
 };
 const context={db,uid:'owner',role:'host',canEnroll:true,secret:'fixture-secret'};
 return {records,context,act:(input,uid='owner')=>phoneWalletSecurity({...context,uid,input})};
}
function device(){
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 return {keyId:randomUUID(),publicKey:pair.publicKey.export({format:'der',type:'spki'}).toString('base64'),
  sign:challenge=>sign('sha256',Buffer.from(challenge),pair.privateKey).toString('base64')};
}
async function enable(act,key,grant,kind='biometric'){
 const {challenge}=await act({op:'securityEnableStart',grant,kind,keyId:key.keyId,publicKey:key.publicKey});
 return act({op:'securityEnable',challenge,signature:key.sign(challenge),grant});
}
test('earnings open by default and stay isolated when wallet security is enabled',async()=>{
 const {act,records,context}=fixture();
 const read={op:'securityRead'};
 assert.equal((await act({op:'securityStatus'})).protected,false);
 assert.equal((await act(read)).availablePoints,2000);
 const initial=await act({op:'securitySetPin',pin:'123456'});
 assert.equal(initial.status.pinConfigured,true);
 assert.equal(records.get('wallet/owner').pinHash.length,128);
 assert.equal(records.get('wallet/owner').walletRecoveryEmail,null);
 await assert.rejects(act(read),{code:'permission-denied'});
 assert.equal((await act({...read,grant:initial.grant})).availablePoints,2000);
 const other=await act({op:'securitySetPin',pin:'987654'},'other');
 await assert.rejects(act({...read,grant:initial.grant},'other'),{code:'permission-denied'});
 assert.equal((await act({...read,grant:other.grant},'other')).availablePoints,300);
 await assert.rejects(operate({...context,input:{op:'sendEmail'}}),{code:'failed-precondition'});
});
test('device lockout revokes access and the PIN allows safe enrollment on a new phone',async()=>{
 const {act,records,context}=fixture(),old=device(),replacement=device();
 const initial=await act({op:'securitySetPin',pin:'123456'});
 const enrolled=await enable(act,old,initial.grant);
 const unlock=async key=>{
  const {challenge}=await act({op:'securityDeviceStart',keyId:key.keyId});
  return act({op:'securityDeviceUnlock',challenge,signature:key.sign(challenge)});
 };
 const preLock=await unlock(old);
 const {challenge}=await act({op:'securityDeviceStart',keyId:old.keyId});
 const blocked=await act({op:'securityDeviceLock',challenge});
 assert.equal(blocked.status.bound,false);
 assert.throws(()=>requireGrant(context.secret,'owner',records.get('wallet/owner'),preLock.grant));
 await assert.rejects(unlock(old),{code:'permission-denied'});
 const viaPin=await act({op:'securityUnlockPin',pin:'123456'});
 assert.equal(viaPin.status.bound,false);
 const changed=await enable(act,replacement,viaPin.grant,'credential');
 assert.equal(changed.status.kind,'credential');
 assert.equal((await unlock(replacement)).status.keyId,replacement.keyId);
 await assert.rejects(unlock(old),{code:'permission-denied'});
 assert.notEqual(enrolled.grant,changed.grant);
 const newPhone=await act({op:'securityUnlockPin',pin:'123456'});
 assert.equal(newPhone.status.bound,false);
 await assert.rejects(unlock(replacement),{code:'permission-denied'});
});
test('consecutive incorrect PINs get rate-limited',async()=>{
 const {act}=fixture();
 await act({op:'securitySetPin',pin:'123456'});
 const unlock=pin=>act({op:'securityUnlockPin',pin});
 for(let i=0;i<4;i++)await assert.rejects(unlock('000000'),{code:'permission-denied'});
 await assert.rejects(unlock('000000'),{code:'resource-exhausted'});
 await assert.rejects(unlock('123456'),{code:'resource-exhausted'});
});

test('first PIN requires current account verification before enrollment',async()=>{
 const {context}=fixture();
 const input={op:'securitySetPin',pin:'123456'};
 await assert.rejects(phoneWalletSecurity({...context,canEnroll:false,input}),{code:'failed-precondition'});
 const {grant}=await phoneWalletSecurity({...context,input});
 await assert.rejects(phoneWalletSecurity({...context,canEnroll:false,input:{...input,pin:'456789',grant,currentPin:'000000'}}),{code:'permission-denied'});
 assert.ok((await phoneWalletSecurity({...context,canEnroll:false,input:{op:'securityUnlockPin',pin:'123456'}})).grant);
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign}=require('node:crypto');
const Module=require('node:module');
const load=Module._load;
let operate,requireGrant;
try{
 Module._load=function(name,...args){
  if(name==='firebase-functions/v2/https')return {HttpsError:class extends Error{constructor(code,message){super(message);this.code=code;}}};
  return load.call(this,name,...args);
 };
 ({operate,requireGrant}=require('../functions/wallet-device'));
}finally{Module._load=load;}

function fixture(){
 const records=new Map([['wallet',{pinHash:'old-hash',availablePoints:2000}]]);
 function record(path){return {path,get:async()=>({data:()=>records.get(path)}),collection:()=>({doc:id=>record(path+'/'+id)})};}
 const db={
  collection:()=>({doc:()=>record('wallet')}),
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
 const sent=[];
 const context={db,uid:'owner',secret:'fixture-secret',verifyAccountEmail:async()=>{throw Error('No zero-balance bootstrap');},
  checkWalletPin:async(_,pin)=>assert.equal(pin,'123456'),sendCode:async(address,code)=>sent.push({address,code})};
 return {records,sent,context,act:input=>operate({...context,input})};
}
function device(){
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 return {publicKey:pair.publicKey.export({format:'der',type:'spki'}).toString('base64'),
  sign:challenge=>sign('sha256',Buffer.from(challenge),pair.privateKey).toString('base64')};
}
test('verified mailbox enables single-use device recovery and invalidates previous grants',async()=>{
 const f=fixture(),oldDevice=device(),newDevice=device();
 const unlock=async(key,pin)=>{
  const {challenge}=await f.act({op:'challenge',publicKey:key.publicKey});
  return f.act({op:'unlock',challenge,signature:key.sign(challenge),pin});
 };
 await assert.rejects(unlock(oldDevice,'bad'));
 const old=await unlock(oldDevice,'123456');
 const wallet=()=>f.records.get('wallet');
 const grantOK=grant=>requireGrant(f.context.secret,'owner',wallet(),grant);
 grantOK(old.grant);
 await assert.rejects(f.act({op:'sendEmail',purpose:'verify',email:'attacker@example.com'}),/الجهاز المعتمد/);
 const verification=await f.act({op:'sendEmail',purpose:'verify',email:'owner@example.com',grant:old.grant});
 const confirm=payload=>f.act({op:'confirmEmail',...payload});
 assert.equal(wallet().walletRecoveryEmail,undefined);
 await confirm({purpose:'verify',grant:old.grant,challenge:verification.challenge,code:f.sent.at(-1).code});
 assert.equal(wallet().walletRecoveryEmail,'owner@example.com');

 const mailKey='wallet/email';
 f.records.set(mailKey,{...f.records.get(mailKey),sentAt:0});
 const recover=email=>f.act({op:'sendEmail',purpose:'recover',publicKey:newDevice.publicKey,email});
 await assert.rejects(recover('attacker@example.com'),/الجهاز المعتمد/);
 assert.equal(f.sent.length,1);
 const recovery=await recover('OWNER@example.com');
 assert.equal(f.sent.length,2);
 assert.equal(f.sent.at(-1).address,'owner@example.com');
 const request={purpose:'recover',challenge:recovery.challenge,code:f.sent.at(-1).code,signature:newDevice.sign(recovery.challenge)};
 await assert.rejects(confirm({...request,code:'wrong'}));
 await assert.rejects(confirm({...request,signature:oldDevice.sign(recovery.challenge)}));
 grantOK(old.grant);
 const updated=await confirm(request);
 grantOK(updated.grant);
 assert.throws(()=>grantOK(old.grant));
 await assert.rejects(confirm(request));
 await assert.rejects(unlock(oldDevice));
 const current=await unlock(newDevice);
 const futureDevice=device();
 const {challenge}=await f.act({op:'rotateStart',publicKey:futureDevice.publicKey,grant:current.grant});
 const rotated=await f.act({op:'rotate',challenge,signature:futureDevice.sign(challenge),grant:current.grant});
 assert.throws(()=>grantOK(current.grant));
 grantOK(rotated.grant);
 grantOK((await unlock(futureDevice)).grant);
});

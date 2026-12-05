import {createHmac,createPublicKey,randomBytes,randomInt,timingSafeEqual,verify} from 'node:crypto';
import {Buffer} from 'node:buffer';

export class WalletError extends Error {
 constructor(code,message){super(message);this.code=code;}
}

const minute=60_000;
const deny=()=>new WalletError('permission-denied','تحقّق من الجهاز المعتمد للمحفظة.');
const invalid=()=>new WalletError('invalid-argument','طلب استرداد غير صالح.');
const random=()=>randomBytes(32).toString('base64url');
const mac=(secret,payload)=>createHmac('sha256',secret).update(payload).digest('base64url');
const same=(a,b)=>{
 if(typeof a!=='string'||typeof b!=='string')return false;
 const left=Buffer.from(a),right=Buffer.from(b);
 return left.length===right.length&&timingSafeEqual(left,right);
};

function validateKey(value){
 if(typeof value!=='string'||value.length>170||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw invalid();
 try{
  const key=createPublicKey({key:Buffer.from(value,'base64'),format:'der',type:'spki'});
  if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails.namedCurve!=='prime256v1')throw invalid();
  return key;
 }catch{throw invalid();}
}
function proof(publicKey,challenge,signature){
 if(typeof signature!=='string'||signature.length>120)return false;
 try{return verify('sha256',Buffer.from(challenge),validateKey(publicKey),Buffer.from(signature,'base64'));}
 catch{return false;}
}
const emailAddress=value=>{
 if(typeof value!=='string'||value.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value))throw invalid();
 return value.trim().toLowerCase();
};
const mask=email=>email?email[0]+'•••@'+email.split('@')[1]:null;
const signed=(secret,uid,version)=>{
 const payload=Buffer.from(JSON.stringify([uid,version,Date.now()+5*minute])).toString('base64url');
 return payload+'.'+mac(secret,payload);
};
function requireGrant(secret,uid,wallet,grant){
 if(!secret||!wallet?.walletDevice?.version||typeof grant!=='string'||grant.length>700)throw deny();
 const parts=grant.split('.');
 if(parts.length!==2||!same(parts[1],mac(secret,parts[0])))throw deny();
 try{
  const [account,version,expires]=JSON.parse(Buffer.from(parts[0],'base64url'));
  if(account===uid&&version===wallet.walletDevice.version&&Number.isSafeInteger(expires)&&expires>Date.now())return;
 }catch{}
 throw deny();
}

async function operate({db,uid,input,secret,checkWalletPin,verifyAccountEmail,sendCode}){
 if(!secret)throw new WalletError('unavailable','خدمة حماية المحفظة غير متاحة حالياً.');
 const ref=db.collection('earningsWallets').doc(uid),challengeRef=ref.collection('deviceAccess').doc('challenge');
 const mailRef=ref.collection('deviceAccess').doc('email');
 const now=Date.now();
 if(!input||typeof input.op!=='string')throw invalid();

 if(input.op==='status'){
  const wallet=(await ref.get()).data()||{};
  return {bound:!!wallet.walletDevice,recoveryEmail:mask(wallet.walletRecoveryEmail),pinConfigured:!!wallet.pinHash};
 }
 if(input.op==='challenge'){
  const result=await db.runTransaction(async tx=>{
   const wallet=(await tx.get(ref)).data()||{};
   const enrolling=!wallet.walletDevice;
   let publicKey=wallet.walletDevice?.publicKey;
   if(enrolling){validateKey(input.publicKey);publicKey=input.publicKey;}
   const challenge=random();
   tx.set(challengeRef,{purpose:'unlock',challenge,expires:now+minute,version:wallet.walletDevice?.version||null,publicKey});
   return {challenge,enrolling};
  });
  return result;
 }
 if(input.op==='unlock'){
  const initial=(await ref.get()).data()||{};
  const verifiedPinHash=initial.pinHash||null;
  if(!initial.walletDevice){
   if(verifiedPinHash)await checkWalletPin(ref,input.pin);
   else await verifyAccountEmail();
  }
  const version=await db.runTransaction(async tx=>{
   const wallet=(await tx.get(ref)).data()||{},challenge=(await tx.get(challengeRef)).data();
   const stored=wallet.walletDevice;
   if(challenge?.purpose!=='unlock'||challenge.expires<=now||challenge.version!==(stored?.version||null)||
       !same(challenge.challenge,input.challenge)||!proof(challenge.publicKey,challenge.challenge,input.signature))throw deny();
   if(!stored&&(initial.walletDevice||(wallet.pinHash||null)!==verifiedPinHash||
       (!verifiedPinHash&&(wallet.availablePoints>0||wallet.pendingPoints>0||wallet.activeWithdrawal||wallet.lastWithdrawal))))throw deny();
   tx.delete(challengeRef);
   if(stored)return stored.version;
   const next=random();
   tx.set(ref,{walletDevice:{publicKey:challenge.publicKey,version:next}},{merge:true});
   return next;
  });
  return {grant:signed(secret,uid,version)};
 }

 if(input.op==='rotateStart'||input.op==='rotate'){
  return db.runTransaction(async tx=>{
   const wallet=(await tx.get(ref)).data()||{};
   requireGrant(secret,uid,wallet,input.grant);
   const version=wallet.walletDevice.version;
   if(input.op==='rotateStart'){
    validateKey(input.publicKey);
    const challenge=random();
    tx.set(challengeRef,{purpose:'rotate',challenge,expires:now+minute,version,publicKey:input.publicKey});
    return {challenge};
   }
   const saved=(await tx.get(challengeRef)).data();
   if(saved?.purpose!=='rotate'||saved.version!==version||saved.expires<=now||
      !same(saved.challenge,input.challenge)||!proof(saved.publicKey,saved.challenge,input.signature))throw deny();
   const replacement=random();
   tx.update(ref,{walletDevice:{publicKey:saved.publicKey,version:replacement}});
   tx.delete(challengeRef);
   return {grant:signed(secret,uid,replacement)};
  });
 }

 if(input.op==='sendEmail'){
  const purpose=input.purpose;
  if(!['verify','recover'].includes(purpose))throw invalid();
  const requested=emailAddress(input.email);
  const publicKey=purpose==='recover'?input.publicKey:null;
  if(publicKey!==null)validateKey(publicKey);
  const code=String(randomInt(0,100_000_000)).padStart(8,'0');
  const challenge=random();
  const email=await db.runTransaction(async tx=>{
   const wallet=(await tx.get(ref)).data()||{},previous=(await tx.get(mailRef)).data();
   if(!wallet.walletDevice)throw deny();
   if(purpose==='verify')requireGrant(secret,uid,wallet,input.grant);
   if(purpose==='recover'&&!same(requested,wallet.walletRecoveryEmail))throw deny();
   const destination=purpose==='verify'?requested:wallet.walletRecoveryEmail;
   const windowStarted=previous?.windowStarted>now-60*minute?previous.windowStarted:now;
   const sends=windowStarted===previous?.windowStarted?previous.sends||0:0;
   if(previous?.sentAt>now-minute||sends>=5)throw new WalletError('resource-exhausted','انتظر قبل طلب رمز جديد.');
   tx.set(mailRef,{purpose,destination,publicKey,challenge,version:wallet.walletDevice.version,
    digest:mac(secret,JSON.stringify([uid,purpose,challenge,code])),expires:now+10*minute,
    sentAt:now,windowStarted,sends:sends+1,attempts:0});
   return destination;
  });
  await sendCode(email,code);
  return {challenge,recoveryEmail:mask(email)};
 }

 if(input.op==='confirmEmail'){
  const result=await db.runTransaction(async tx=>{
   const wallet=(await tx.get(ref)).data()||{},mail=(await tx.get(mailRef)).data();
   if(!mail||mail.expires<=now||mail.attempts>=5||mail.version!==wallet.walletDevice?.version||
       !same(mail.challenge,input.challenge)||input.purpose!==mail.purpose)return null;
   if(mail.purpose==='verify')requireGrant(secret,uid,wallet,input.grant);
   if(typeof input.code!=='string'||!/^\d{8}$/.test(input.code)||
      !same(mail.digest,mac(secret,JSON.stringify([uid,mail.purpose,mail.challenge,input.code])))||
      (mail.purpose==='recover'&&!proof(mail.publicKey,mail.challenge,input.signature))){
    tx.update(mailRef,{attempts:mail.attempts+1});
    return null;
   }
   // Keep request throttling even after the one-time code has been consumed.
   tx.update(mailRef,{expires:0,digest:null,publicKey:null});
   if(mail.purpose==='verify'){
    tx.update(ref,{walletRecoveryEmail:mail.destination});
    return {recoveryEmail:mask(mail.destination)};
   }
   const version=random();
   tx.update(ref,{walletDevice:{publicKey:mail.publicKey,version}});
   tx.delete(challengeRef);
   return {grant:signed(secret,uid,version),recoveryEmail:mask(mail.destination)};
  });
  if(!result)throw new WalletError('permission-denied','رمز المحفظة غير صحيح أو انتهت صلاحيته.');
  return result;
 }
 throw invalid();
}
export {operate,requireGrant};

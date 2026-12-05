import {createHmac,createPublicKey,randomBytes,timingSafeEqual,verify} from 'node:crypto';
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
const signed=(secret,uid,version)=>{
 const payload=Buffer.from(JSON.stringify([uid,version,Date.now()+5*minute])).toString('base64url');
 return payload+'.'+mac(secret,payload);
};
const accessVersion=wallet=>wallet?.walletAccessVersion||wallet?.walletDevice?.version;
function requireGrant(secret,uid,wallet,grant){
 if(!secret||!accessVersion(wallet)||typeof grant!=='string'||grant.length>700)throw deny();
 const parts=grant.split('.');
 if(parts.length!==2||!same(parts[1],mac(secret,parts[0])))throw deny();
 try{
  const [account,version,expires]=JSON.parse(Buffer.from(parts[0],'base64url'));
  if(account===uid&&version===accessVersion(wallet)&&Number.isSafeInteger(expires)&&expires>Date.now())return;
 }catch{}
 throw deny();
}

async function operate({db,uid,input,secret,checkWalletPin,verifyAccountEmail}){
 if(!secret)throw new WalletError('unavailable','خدمة حماية المحفظة غير متاحة حالياً.');
 const ref=db.collection('earningsWallets').doc(uid),challengeRef=ref.collection('deviceAccess').doc('challenge');
 const now=Date.now();
 if(!input||typeof input.op!=='string')throw invalid();

 const current=(await ref.get()).data()||{};
 if(current.walletAccessVersion)throw new WalletError('failed-precondition','حدّث كليبي لفتح محفظة الأرباح.');
 if(input.op==='status')return {bound:!!current.walletDevice,recoveryEmail:null,pinConfigured:!!current.pinHash};
 if(input.op==='challenge'){
  const result=await db.runTransaction(async tx=>{
   const wallet=(await tx.get(ref)).data()||{};
   if(wallet.walletAccessVersion)throw deny();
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
   if(wallet.walletAccessVersion)throw deny();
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
   if(wallet.walletAccessVersion)throw deny();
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

 throw invalid();
}
export {operate,requireGrant,accessVersion,signed,random,proof,validateKey,same};

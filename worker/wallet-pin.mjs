import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {WalletError,accessVersion,proof,random,requireGrant,same,signed,validateKey} from './wallet-device.mjs';

const minute=60_000;
const pinValid=pin=>typeof pin==='string'&&/^\d{6}$/.test(pin);
const fail=(code,message)=>new WalletError(code,message);
const denied=()=>fail('permission-denied','افتح محفظة الأرباح أولاً.');
const invalid=()=>fail('invalid-argument','طلب حماية المحفظة غير صالح.');
const isProtected=wallet=>Boolean(wallet.pinHash||wallet.walletDevice||wallet.walletAccessVersion);
const keyIdValid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
const status=wallet=>({
  protected:isProtected(wallet),pinConfigured:Boolean(wallet.pinHash),bound:Boolean(wallet.walletDevice),
  keyId:wallet.walletDevice?.keyId||null,kind:wallet.walletDevice?.kind||null
});
function pinFields(pin){
  if(!pinValid(pin))throw fail('invalid-argument','أدخل 6 أرقام.');
  const pinSalt=randomBytes(16).toString('hex');
  return {pinSalt,pinHash:scryptSync(pin,pinSalt,64).toString('hex'),pinUpdatedAt:new Date(),
    pinFailedAttempts:0,pinLockedUntil:null};
}
function verifyPin(tx,ref,wallet,pin){
  const now=Date.now(),until=wallet.pinLockedUntil?.getTime()||0;
  if(until>now)return 'locked';
  if(!pinValid(pin)||typeof wallet.pinHash!=='string'||!/^[0-9a-f]{128}$/.test(wallet.pinHash)||
    typeof wallet.pinSalt!=='string'||!/^[0-9a-f]{32}$/.test(wallet.pinSalt))return 'incorrect';
  if(timingSafeEqual(scryptSync(pin,wallet.pinSalt,64),Buffer.from(wallet.pinHash,'hex')))return null;
  const count=1+(until?0:Math.max(0,wallet.pinFailedAttempts||0));
  tx.update(ref,{pinFailedAttempts:count,pinLockedUntil:count>=5?new Date(now+15*minute):null});
  return count>=5?'locked':'incorrect';
}

export async function phoneWalletSecurity({db,uid,secret,input,role,canEnroll=false}){
  const ref=db.collection('earningsWallets').doc(uid);
  const challengeRef=ref.collection('deviceAccess').doc('pinChallenge');
  const mailRef=ref.collection('deviceAccess').doc('email');
  const authorize=wallet=>requireGrant(secret,uid,wallet,input.grant);
  const grant=wallet=>({status:status(wallet),grant:signed(secret,uid,accessVersion(wallet))});
  const {op}=input;
  if(op==='securityStatus'||op==='securityRead'){
    const wallet=(await ref.get()).data()||{};
    if(op==='securityStatus')return status(wallet);
    if(isProtected(wallet))authorize(wallet);
    const points=n=>Number.isSafeInteger(n)&&n>=0?n:0;
    return {role,availablePoints:points(wallet.availablePoints),pendingPoints:points(wallet.pendingPoints),
      pinConfigured:Boolean(wallet.pinHash),payoutsEnabled:false};
  }
  const outcome=await db.runTransaction(async tx=>{
    const wallet=(await tx.get(ref)).data()||{};
    if(op==='securitySetPin'){
      if(isProtected(wallet))authorize(wallet);
      else if(!canEnroll)throw fail('failed-precondition','سجّل الدخول من جديد لتعيين الرقم السري للمحفظة.');
      if(!pinValid(input.pin))throw fail('invalid-argument','أدخل 6 أرقام.');
      if(wallet.pinHash){
        const error=verifyPin(tx,ref,wallet,input.currentPin);
        if(error)return {pinError:error};
      }
      const version=random();
      const next={...pinFields(input.pin),walletAccessVersion:version,walletRecoveryEmail:null};
      tx.set(ref,next,{merge:true});
      tx.delete(challengeRef);
      tx.delete(mailRef);
      return grant({...wallet,...next});
    }
    if(op==='securityUnlockPin'){
      const error=verifyPin(tx,ref,wallet,input.pin);
      if(error)return {pinError:error};
      const next={walletAccessVersion:random(),walletDevice:null,walletRecoveryEmail:null,
        pinFailedAttempts:0,pinLockedUntil:null};
      tx.update(ref,next);
      tx.delete(challengeRef);
      tx.delete(mailRef);
      return grant({...wallet,...next});
    }
    const version=accessVersion(wallet);
    if(op==='securityEnableStart'||op==='securityDeviceStart'){
      let key=wallet.walletDevice;
      if(op==='securityEnableStart'){
        authorize(wallet);
        if(!wallet.pinHash||!keyIdValid(input.keyId)||!['biometric','credential'].includes(input.kind))throw invalid();
        validateKey(input.publicKey);
        key={keyId:input.keyId,kind:input.kind,publicKey:input.publicKey};
      }else if(!key||(key.keyId&&key.keyId!==input.keyId))throw denied();
      const challenge=random();
      tx.set(challengeRef,{challenge,expires:Date.now()+2*minute,version,
        purpose:op==='securityEnableStart'?'enable':'unlock',key});
      return {challenge};
    }
    if(!['securityEnable','securityDeviceUnlock','securityDeviceLock'].includes(op))throw invalid();
    const saved=(await tx.get(challengeRef)).data();
    if(!saved||saved.version!==version||saved.expires<=Date.now()||!same(input.challenge,saved.challenge)||
      saved.purpose!==(op==='securityEnable'?'enable':'unlock'))throw denied();
    if(op==='securityDeviceLock'){
      if(!wallet.pinHash||!wallet.walletDevice)throw denied();
      const next={walletAccessVersion:random(),walletDevice:null,walletRecoveryEmail:null};
      tx.update(ref,next);
      tx.delete(challengeRef);
      return {status:status({...wallet,...next})};
    }
    if(!proof(saved.key.publicKey,saved.challenge,input.signature))throw denied();
    tx.delete(challengeRef);
    if(op==='securityDeviceUnlock')return grant(wallet);
    authorize(wallet);
    if(!wallet.pinHash)throw denied();
    const next={walletAccessVersion:random(),walletDevice:{...saved.key,version:random()},walletRecoveryEmail:null};
    tx.update(ref,next);
    return grant({...wallet,...next});
  });
  if(outcome.pinError==='locked')throw fail('resource-exhausted','الرقم السري مقفل مؤقتًا. جرّب بعد 15 دقيقة.');
  if(outcome.pinError)throw fail('permission-denied','الرقم السري للمحفظة غير صحيح.');
  return outcome;
}

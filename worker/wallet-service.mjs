import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {googleAccess} from './pi-login.mjs';
import {operate,requireGrant,WalletError} from './wallet-device.mjs';
import {walletFirestore} from './wallet-firestore.mjs';
import {phoneWalletSecurity} from './wallet-pin.mjs';
import {walletDeviceSecret} from './wallet-secret.mjs';

const minute=60_000;
const pinValid=pin=>typeof pin==='string'&&/^\d{6}$/.test(pin);
const fail=(code,message)=>new WalletError(code,message);
const hashPin=(pin,salt)=>scryptSync(pin,salt,64);
const statusCodes={'invalid-argument':400,'permission-denied':403,'failed-precondition':409,
  'resource-exhausted':429,unavailable:503};

function pinMatches(pin,wallet) {
  if(!pinValid(pin)||typeof wallet.pinSalt!=='string'||!/^[0-9a-f]{32}$/.test(wallet.pinSalt)||
     typeof wallet.pinHash!=='string'||!/^[0-9a-f]{128}$/.test(wallet.pinHash))return false;
  return timingSafeEqual(hashPin(pin,wallet.pinSalt),Buffer.from(wallet.pinHash,'hex'));
}
async function checkWalletPin(db,ref,pin,authorize) {
  const result=await db.runTransaction(async tx=>{
    const wallet=(await tx.get(ref)).data()||{};
    if(authorize)authorize(wallet);
    const now=Date.now(),until=wallet.pinLockedUntil?.getTime()||0;
    if(until>now)return 'locked';
    if(!wallet.pinHash||!pinValid(pin))return 'incorrect';
    if(pinMatches(pin,wallet)){
      tx.update(ref,{pinFailedAttempts:0,pinLockedUntil:null});
      return 'verified';
    }
    const count=1+(until?0:Math.max(0,wallet.pinFailedAttempts||0));
    tx.update(ref,{pinFailedAttempts:count,pinLockedUntil:count>=5?new Date(now+15*minute):null});
    return 'incorrect';
  });
  if(result==='locked')throw fail('resource-exhausted','الرقم السري مقفل مؤقتًا. جرّب بعد 15 دقيقة.');
  if(result!=='verified')throw fail('permission-denied','الرقم السري للمحفظة غير صحيح.');
}
const points=value=>Number.isSafeInteger(value)&&value>=0?value:0;
function recent(authTime) {
  return Number.isSafeInteger(authTime)&&authTime*1000>=Date.now()-5*minute;
}

export class ClipiWalletRecovery {
  constructor(_state,env) {this.env=env;}
  async fetch(request) {
    const env=this.env;
    if(!env.PI_FIREBASE_SIGNER_EMAIL||!env.PI_FIREBASE_SIGNER_KEY)
      return Response.json({error:'خدمة حماية المحفظة غير متاحة حالياً.'},{status:503});
    try {
      const {uid,emailVerified,authTime,attested,role,input}=await request.json();
      const access=await googleAccess(env,'https://www.googleapis.com/auth/datastore');
      if(!access)throw new Error('Wallet storage unavailable');
      const db=walletFirestore(env.FIREBASE_PROJECT_ID,access),secret=await walletDeviceSecret(env);
      if(!secret)throw new Error('Wallet protection unavailable');
      const ref=db.collection('earningsWallets').doc(uid);
      const authorize=wallet=>requireGrant(secret,uid,wallet,input.deviceGrant);
      if(input.op==='walletManageDevice'){
        if(typeof input.device?.op==='string'&&input.device.op.startsWith('security'))
          return Response.json(await phoneWalletSecurity({db,uid,secret,input:input.device,role,canEnroll:attested||recent(authTime)}));
        const result=await operate({db,uid,secret,input:input.device,
          checkWalletPin:(ref,pin)=>checkWalletPin(db,ref,pin),
          verifyAccountEmail:async()=>{
            const wallet=(await ref.get()).data()||{};
            if(!recent(authTime)||!emailVerified||wallet.availablePoints>0||wallet.pendingPoints>0||
               wallet.activeWithdrawal||wallet.lastWithdrawal)
              throw fail('failed-precondition','أعد تسجيل الدخول ببريد موثّق أو أدخل الرقم السري الحالي للمحفظة.');
          }
        });
        return Response.json(result);
      }
      if(input.op==='walletRead'){
        const wallet=(await ref.get()).data()||{};
        authorize(wallet);
        return Response.json({role,availablePoints:points(wallet.availablePoints),pendingPoints:points(wallet.pendingPoints),
          pinConfigured:typeof wallet.pinHash==='string',payoutsEnabled:false});
      }
      if(input.op==='walletSavePin'){
        if(!pinValid(input.pin))throw fail('invalid-argument','أدخل 6 أرقام.');
        const wallet=(await ref.get()).data()||{};
        authorize(wallet);
        if(wallet.pinHash)await checkWalletPin(db,ref,input.currentPin,authorize);
        else if(!recent(authTime))throw fail('failed-precondition','أعد تسجيل الدخول لتعيين الرقم السري.');
        const salt=randomBytes(16).toString('hex'),pinHash=hashPin(input.pin,salt).toString('hex');
        await db.runTransaction(async tx=>{
          const current=(await tx.get(ref)).data()||{};
          authorize(current);
          if(current.pinHash!==wallet.pinHash)throw fail('failed-precondition','تغيّر الرقم السري. أعد المحاولة.');
          tx.update(ref,{pinSalt:salt,pinHash,pinUpdatedAt:new Date()});
        });
        return Response.json({ok:true});
      }
      throw fail('invalid-argument','طلب محفظة غير صالح.');
    } catch(error) {
      return error instanceof WalletError
        ?Response.json({error:error.message},{status:statusCodes[error.code]||400})
        :Response.json({error:'تعذّر الاتصال بخدمة حماية المحفظة.'},{status:503});
    }
  }
}

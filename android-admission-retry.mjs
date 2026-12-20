const transientCodes=new Set(['ADMISSION_TIMEOUT','auth/network-request-failed','auth/internal-error','auth/too-many-requests']);
const invalidCodes=new Set(['auth/user-disabled','auth/user-not-found']);
export const definitivelyInvalidAccount=error=>invalidCodes.has(error?.code)||error?.code==='ACCOUNT_SUSPENDED';

export function canRetryAdmission(error){
  if(definitivelyInvalidAccount(error))return false;
  return transientCodes.has(error?.code)||[401,408,425,429].includes(error?.status)||error?.status>=500||
    error?.name==='TypeError'||error?.name==='AbortError'||error?.code==='auth/user-token-expired'||error?.code==='auth/invalid-user-token';
}

export function recoverableAdmission(error,record,uid,now=Date.now()){
  return Boolean(uid&&record?.uid===uid&&Number.isFinite(record.verifiedAt)&&
    record.verifiedAt<=now&&now-record.verifiedAt<86_400_000&&canRetryAdmission(error)&&
    error.status!==401&&!['auth/user-token-expired','auth/invalid-user-token'].includes(error.code));
}

export async function verifyWithRecovery(verify,isCurrent,{wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),delays=[0,1100,2600]}={}){
  for(const [index,delay] of delays.entries()){
    if(delay)await wait(delay);
    if(!isCurrent())return false;
    try{
      await verify();
      return isCurrent();
    }catch(error){
      if(!isCurrent())return false;
      if(index===delays.length-1||!canRetryAdmission(error))throw error;
    }
  }
  return false;
}

export async function restoreSavedGoogleAccount(record,{canStart,getGoogleAccount,signIn,rejectAccount}){
  if(typeof record?.uid!=='string'||!record.uid||typeof record.googleUid!=='string'||!record.googleUid||!canStart())return false;
  const google=await getGoogleAccount();
  if(google?.user?.id!==record.googleUid||!google.idToken||!canStart())return false;
  const account=await signIn(google.idToken);
  if(account.uid===record.uid)return true;
  await rejectAccount(account);
  return false;
}

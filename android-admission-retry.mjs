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

export async function signInWithSocialCredential(firebase,credential,{
  wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),
}={}){
  const startingUid=firebase.currentUser?.uid;
  try{
    return await firebase.signInWithCredential(credential);
  }catch(error){
    if(!['auth/network-request-failed','auth/timeout'].includes(error?.code))throw error;
    await wait(750);
    if(firebase.currentUser?.uid!==startingUid)throw error;
    return firebase.signInWithCredential(credential);
  }
}

export function observePlayAuthSession(firebase,{
  readSavedAdmission,onAccount,onMissingSession,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),
}){
  let active=true;
  let announced=false;
  let lastUid;
  let checkingEmptySession=false;

  function publish(user){
    if(!active||(announced&&lastUid===user?.uid))return;
    announced=true;
    lastUid=user?.uid;
    onAccount(user);
  }

  function reconcile(){
    if(!active)return;
    if(firebase.currentUser||announced){
      publish(firebase.currentUser);
      return;
    }
    if(checkingEmptySession)return;
    checkingEmptySession=true;
    void (async()=>{
      const admission=await readSavedAdmission();
      if(!active||announced)return;
      if(admission?.uid)await wait(2500);
      if(!active||announced)return;
      const user=firebase.currentUser;
      if(!user&&admission?.uid)onMissingSession();
      publish(user);
    })();
  }

  const stopAuth=firebase.onAuthStateChanged(reconcile);
  let stopToken;
  try{stopToken=firebase.onIdTokenChanged(reconcile);}
  catch(error){stopAuth();throw error;}
  if(firebase.currentUser)reconcile();

  return ()=>{
    active=false;
    stopAuth();
    stopToken();
  };
}

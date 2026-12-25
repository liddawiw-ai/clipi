// Firebase's SDK owns refresh credentials and storage. Never use the cached
// display name, Pi SDK identity, or a saved UID to establish authentication.
const fatalCodes=new Set(['auth/user-disabled','auth/user-not-found','auth/user-token-expired','auth/invalid-user-token','auth/invalid-refresh-token','auth/id-token-revoked']);
export function observePiSession(auth,{onVerified,onPending=()=>{},onRetry=()=>{},onError=()=>{},events=globalThis.window,document=globalThis.document,retryDelay=2000}){
  let disposed=false,revision=0,timer=null,pending=null,retries=0,inFlight=false;
  const clear=()=>{if(timer!==null)clearTimeout(timer);timer=null};
  const current=(user,version)=>!disposed&&version===revision&&auth.currentUser===user;
  const schedule=(user,version)=>{
    if(!current(user,version))return;
    clear();onRetry();
    timer=setTimeout(()=>void verify(user,version),Math.min(15000,retryDelay*2**Math.min(3,retries++)));
  };
  async function verify(user,version){
    if(!current(user,version)||inFlight)return;
    clear();inFlight=true;
    try{
      if(!user.uid.startsWith('pi:')){await auth.signOut();return}
      // Refresh via Firebase before exposing the authenticated UI. Disabled,
      // expired or revoked refresh credentials cannot restore a session.
      const token=await user.getIdTokenResult(true);
      if(!current(user,version))return;
      if(token.signInProvider!=='custom'){await auth.signOut();return}
      pending=null;retries=0;onPending(false);
      await onVerified(user,()=>current(user,version));
    }catch(error){
      if(!current(user,version))return;
      if(fatalCodes.has(error?.code)){
        try{await auth.signOut()}catch{schedule(user,version)}
      }else schedule(user,version); // offline/timeout/unknown failure is not logout
    }finally{if(version===revision)inFlight=false}
  }
  const unsubscribe=auth.onAuthStateChanged(user=>{
    clear();revision++;inFlight=false;retries=0;pending=user;const version=revision;
    if(!user){onPending(false);void Promise.resolve(onVerified(null,()=>!disposed&&version===revision&&!auth.currentUser)).catch(onError);return}
    onPending(true);void verify(user,version);
  },onError);
  const resume=()=>{if(pending&&(!document||!document.hidden)){clear();void verify(pending,revision)}};
  events?.addEventListener('online',resume);events?.addEventListener('pageshow',resume);document?.addEventListener('visibilitychange',resume);
  return ()=>{disposed=true;revision++;clear();unsubscribe?.();events?.removeEventListener('online',resume);events?.removeEventListener('pageshow',resume);document?.removeEventListener('visibilitychange',resume)};
}

const params = new URLSearchParams(location.search);
let onSessionChange;
const restoreFixture=params.has('authRestoreFixture');
let offline=restoreFixture&&params.has('offline');
window.fixtureGoOnline=()=>{offline=false;window.dispatchEvent(new Event('online'))};
const fixtureAccount = {
  uid: params.has('legacyLinkedSession')?'legacy-email-fixture':'pi:'+(sessionStorage.getItem('fixturePlayer') || 'layout-fixture'),
  displayName: sessionStorage.getItem('fixturePlayer') || 'Layout test',
  getIdTokenResult: async () => {
    if(offline)throw Object.assign(Error('fixture offline'),{code:'auth/network-request-failed'});
    if(restoreFixture&&params.has('revoked'))throw Object.assign(Error('fixture revoked'),{code:'auth/user-token-expired'});
    return {signInProvider: params.has('emailSession') ? 'password' : 'custom'};
  },
  getIdToken: async () => 'fixture'
};
let user = restoreFixture?(localStorage.getItem('fixture.sdkSession')?fixtureAccount:null):params.has('signedOut') || sessionStorage.getItem('fixtureSignedOut') ? null : fixtureAccount;
export const auth = () => ({
  get currentUser(){return user},
  async signOut() { if(restoreFixture)localStorage.removeItem('fixture.sdkSession'); user = null; onSessionChange?.(null); },
  onAuthStateChanged(fn) {
    onSessionChange = fn;
    queueMicrotask(() => fn(user));
    return () => { onSessionChange = null; };
  }
});
const roomSnapshots=['audio','video'].map(type=>({id:'cover-'+type,exists:true,
  data:()=>({type,name:'Cover fixture '+type,ownerUid:params.has('arenaFixture')?'pi:arena-host':'test-'+type,ownerName:'Host '+type,status:'open'})}));
const query = {
  collection: name => name==='rooms' ? {
    ...query,
    orderBy(){return this},
    limit(){return this},
    doc(id){
      const room=roomSnapshots.find(item=>item.id===id);
      if(!room)return query;
      return {...query,get:async()=>room,onSnapshot(fn){queueMicrotask(()=>fn(room));return ()=>{};}};
    },
    onSnapshot(fn){queueMicrotask(()=>fn({docs:roomSnapshots}));return ()=>{};}
  }:query,
  doc: () => query,
  orderBy: () => query,
  limit: () => query,
  limitToLast: () => query,
  get: async () => ({ exists: false }),
  onSnapshot(fn) {
    queueMicrotask(() => fn({ docs: [] }));
    return () => {};
  }
};
export const firestore = () => query;
export const Alert = { alert() {} };
export const piSdk = () => params.has('elitePaymentFixture')?{
  async authenticate(){return {accessToken:'fixture',user:{uid:fixtureAccount.uid.replace(/^pi:/,'')}};},
  async createPayment(data,callbacks){
    // Test-only: show no real wallet and make no live request. The test
    // controls each callback and verifies the SQLite-backed server.
    window.fixturePiPayment={data,callbacks};
  }
}:params.has('noticeConsent')?{
  async authenticate(scopes){
    window.noticeConsentScopes=scopes;
    if(params.get('noticeConsent')==='deny')throw Error('fixture permission denied');
    return {accessToken:'fixture-notice-consent'};
  }
}:({}),
  piLogin = async () => { sessionStorage.removeItem('fixtureSignedOut');if(restoreFixture)localStorage.setItem('fixture.sdkSession','opaque-fixture-only'); user=fixtureAccount; await onSessionChange?.(user); };

export const functions = () => ({httpsCallable: () => async () => ({data:{}})});

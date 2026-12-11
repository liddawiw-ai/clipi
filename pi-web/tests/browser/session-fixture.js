const params = new URLSearchParams(location.search);
let onSessionChange;
const fixtureAccount = {
  uid: params.has('legacyLinkedSession')?'legacy-email-fixture':'pi:'+(sessionStorage.getItem('fixturePlayer') || 'layout-fixture'),
  displayName: sessionStorage.getItem('fixturePlayer') || 'Layout test',
  getIdTokenResult: async () => ({signInProvider: params.has('emailSession') ? 'password' : 'custom'}),
  getIdToken: async () => 'fixture'
};
let user = params.has('signedOut') || sessionStorage.getItem('fixtureSignedOut') ? null : fixtureAccount;
export const auth = () => ({
  currentUser: user,
  async signOut() { user = null; onSessionChange?.(null); },
  onAuthStateChanged(fn) {
    onSessionChange = fn;
    queueMicrotask(() => fn(user));
    return () => { onSessionChange = null; };
  }
});
const query = {
  collection: name => name==='rooms' ? {
    ...query,orderBy(){return this},limit(){return this},onSnapshot(fn){
      const docs=['audio','video'].map(type=>({id:'cover-'+type,data:()=>({type,name:'Cover fixture '+type,ownerUid:'test-'+type,status:'open'})}));
      queueMicrotask(()=>fn({docs}));return ()=>{};
    }
  }:query,
  doc: () => query,
  orderBy: () => query,
  limit: () => query,
  get: async () => ({ exists: false }),
  onSnapshot(fn) {
    queueMicrotask(() => fn({ docs: [] }));
    return () => {};
  }
};
export const firestore = () => query;
export const Alert = { alert() {} };
export const piSdk = () => ({}),
  piLogin = async () => { sessionStorage.removeItem('fixtureSignedOut'); user=fixtureAccount; await onSessionChange?.(user); };

export const functions = () => ({httpsCallable: () => async () => ({data:{}})});

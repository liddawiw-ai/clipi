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
export const piSdk = () => params.has('noticeConsent')?{
  async authenticate(scopes){
    window.noticeConsentScopes=scopes;
    if(params.get('noticeConsent')==='deny')throw Error('fixture permission denied');
    return {accessToken:'fixture-notice-consent'};
  }
}:({}),
  piLogin = async () => { sessionStorage.removeItem('fixtureSignedOut'); user=fixtureAccount; await onSessionChange?.(user); };

export const functions = () => ({httpsCallable: () => async () => ({data:{}})});

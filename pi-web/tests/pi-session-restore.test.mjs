import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {observePiSession} from '../pi-session-restore.mjs';
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const error=code=>Object.assign(Error(code),{code});
function fixture(user){
 const events=new EventTarget(),document=new EventTarget(),calls=[];
 let observer;
 const auth={currentUser:user,signOut:async()=>{calls.push('signOut');auth.currentUser=null;observer(null)},onAuthStateChanged:fn=>{observer=fn;queueMicrotask(()=>fn(auth.currentUser));return()=>{}}};
 const stop=observePiSession(auth,{events,document,retryDelay:10000,onPending:value=>calls.push(['pending',value]),onRetry:()=>calls.push('retry'),onVerified:user=>calls.push(['verified',user?.uid??null])});
 return {events,document,calls,auth,stop,switchTo:user=>{auth.currentUser=user;observer(user)}};
}
function account(uid='pi:a',provider='custom'){return {uid,async getIdTokenResult(force){assert.equal(force,true);return {signInProvider:provider}}}}
test('valid Firebase SDK session is restored with a refreshed token; new device must sign in',async()=>{
 const f=fixture(account());await turn();assert.deepEqual(f.calls,[['pending',true],['pending',false],['verified','pi:a']]);f.stop();
 const guest=fixture(null);await turn();assert.deepEqual(guest.calls,[['pending',false],['verified',null]]);guest.stop();
});
test('temporary network error never logs out, online retry restores same account',async()=>{
 let offline=true;const user=account();user.getIdTokenResult=async()=>{if(offline)throw error('auth/network-request-failed');return {signInProvider:'custom'}};
 const f=fixture(user);await turn();assert.deepEqual(f.calls,[['pending',true],'retry']);assert.equal(f.auth.currentUser,user);
 offline=false;f.events.dispatchEvent(new Event('online'));await turn();assert.deepEqual(f.calls,[['pending',true],'retry',['pending',false],['verified','pi:a']]);f.stop();
});
test('revoked or expired token, disabled account, non-Pi UID or wrong provider signs out',async()=>{
 for(const code of ['auth/user-disabled','auth/user-token-expired','auth/invalid-user-token','auth/id-token-revoked']){
 const a=account();a.getIdTokenResult=async()=>{throw error(code)};const f=fixture(a);await turn();assert.ok(f.calls.includes('signOut'));assert.ok(f.calls.some(c=>Array.isArray(c)&&c[0]==='verified'&&c[1]===null));f.stop()
 }
 for(const a of [account('native:phone'),account('pi:a','password')]){const f=fixture(a);await turn();assert.ok(f.calls.includes('signOut'));f.stop()}
});
test('switching accounts or signing out during token refresh discards stale identity',async()=>{
 let release;const a=account();a.getIdTokenResult=()=>new Promise(resolve=>{release=resolve});
 const f=fixture(a);await turn();f.switchTo(account('pi:b'));await turn();release({signInProvider:'custom'});await turn();
 assert.ok(f.calls.some(c=>Array.isArray(c)&&c[0]==='verified'&&c[1]==='pi:b'));assert.ok(!f.calls.some(c=>Array.isArray(c)&&c[0]==='verified'&&c[1]==='pi:a'));
 await f.auth.signOut();await turn();assert.equal(f.auth.currentUser,null);f.stop();
});
test('production startup and login use the guarded observer and SDK-owned LOCAL persistence',()=>{
 const app=readFileSync(new URL('../App.js',import.meta.url),'utf8'),services=readFileSync(new URL('../services.js',import.meta.url),'utf8');
 assert.match(app,/observePiSession\(auth\(\),/);
 assert.match(app,/page==='loading'\|\|restoringPi/);
 assert.match(services,/setPersistence\(firebase\.auth\.Auth\.Persistence\.LOCAL\)/);
 assert.match(services,/signInWithCustomToken\(data\.token\)/);
 assert.doesNotMatch(services,/localStorage\.setItem\([^\n]*(accessToken|token)/i);
});

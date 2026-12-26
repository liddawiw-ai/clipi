import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHmac} from 'node:crypto';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';
import {interactiveBalance} from './moral-support.mjs';
import {founderSensitive} from './founder-step-up.mjs';
const base32=raw=>{
 let bits=0,n=0,out='';for(const b of raw){n=(n<<8)|b;bits+=8;while(bits>=5){bits-=5;out+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[(n>>>bits)&31]}}
 return out
};
function code(secret,time){const buffer=Buffer.alloc(8);buffer.writeBigUInt64BE(BigInt(Math.floor(time/30000)));const bytes=createHmac('sha1',secret).update(buffer).digest();return String((bytes.readUInt32BE(bytes[19]&15)&0x7fffffff)%1000000).padStart(6,'0')}
async function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const statement=(text,args=[])=>({bind:(...values)=>statement(text,values),first:()=>sql.prepare(text).get(...args),all:()=>({results:sql.prepare(text).all(...args)}),run:()=>({meta:sql.prepare(text).run(...args)})});
 const db={prepare:statement,async batch(items){sql.exec('SAVEPOINT f');try{const result=items.map(item=>item.run());sql.exec('RELEASE f');return result}catch(e){sql.exec('ROLLBACK TO f; RELEASE f');throw e}}};
 const q=await roomStore(db),rawPi=randomBytes(20),rawPhone=randomBytes(20);
 const env={CLIPI_OWNER_UID:'pi:founder',PI_GIFTS_DB:db,PI_GIFTS_NETWORK:'mainnet',FIREBASE_PROJECT_ID:'fixture',CLIPI_FOUNDER_STEP_UP_ENABLED:'1',
  CLIPI_FOUNDER_TOTP_SECRETS:JSON.stringify({pi:{'pi:founder':base32(rawPi)},phone:{'phone-founder':base32(rawPhone)}})};
 sql.exec("INSERT INTO clipi_app_owner VALUES('phone-founder'); INSERT INTO public_numbers(number,uid,cost) VALUES('200002','pi:recipient',0),('200003','phone-recipient',0),('200004','phone-founder',0);");
 let time=Date.UTC(2027,0,1,0,0,0);t.mock.method(Date,'now',()=>time);
 t.mock.method(globalThis,'fetch',async(url,opt)=>{
  assert.match(String(url),/accounts:lookup/);
  const {sub}=JSON.parse(Buffer.from(JSON.parse(opt.body).idToken.split('.')[1],'base64url'));
  return Response.json({users:[{localId:sub,createdAt:'1609459200000'}]});
 });
 const call=async(uid,input,route=uid.startsWith('pi:')?'/account-number':'/mobile-community/account-number')=>{
  const jwt='a.'+Buffer.from(JSON.stringify({sub:uid,aud:'fixture',iss:'https://securetoken.google.com/fixture',firebase:{sign_in_provider:uid.startsWith('pi:')?'custom':'google.com'}})).toString('base64url')+'.c';
  const res=await worker.fetch(new Request('https://clipi.test'+route,{method:'POST',headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify(input)}),env);
  return {status:res.status,...await res.json()};
 };
 return {q,env,sql,call,current:(edition='pi')=>code(edition==='pi'?rawPi:rawPhone,time),advance:ms=>{time+=ms}};
}
const grant=()=>({op:'piOwnerGrantDiamonds',uid:'pi:recipient',number:'200002',diamonds:125,token:crypto.randomUUID()});
const withCode=(input,challenge,code)=>({...input,stepUp:{challenge:challenge.challenge,code}});
test('default disabled, fail closed on missing secret, ordinary users cannot obtain or pass challenge',async t=>{
 const f=await fixture(t),input=grant();
 f.env.CLIPI_FOUNDER_STEP_UP_ENABLED='0';
 assert.equal((await f.call('pi:founder',input)).status,200);
 f.env.CLIPI_FOUNDER_STEP_UP_ENABLED='1';delete f.env.CLIPI_FOUNDER_TOTP_SECRETS;
 assert.equal((await f.call('pi:founder',grant())).code,'FOUNDER_STEPUP_UNAVAILABLE');
 assert.equal((await f.call('pi:recipient',withCode(grant(),{challenge:crypto.randomUUID()},f.current()))).status,403);
 assert.equal(await interactiveBalance(f.q,'pi:recipient'),125);
 assert.equal((await f.call('pi:recipient',{op:'moderationStatus'})).status,200);
});
test('actual grant: exact intent, UID, edition, challenge, one-time TOTP and idempotent debit/grant retries',async t=>{
 const f=await fixture(t),input=grant(),request=await f.call('pi:founder',input);
 assert.equal(request.status,428);assert.equal(await interactiveBalance(f.q,'pi:recipient'),null);
 assert.equal((await f.call('pi:recipient',withCode(input,request,f.current()))).status,403);
 assert.equal((await f.call('pi:founder',withCode({...input,diamonds:126},request,f.current()))).status,403);
 const pair=await Promise.all([f.call('pi:founder',withCode(input,request,f.current())),f.call('pi:founder',withCode(input,request,f.current()))]);
 assert.deepEqual(pair.map(r=>r.status).sort(),[200,403]);
 assert.equal(await interactiveBalance(f.q,'pi:recipient'),125);
 const fresh=await f.call('pi:founder',input);
 assert.equal((await f.call('pi:founder',withCode(input,fresh,f.current()))).status,403,'TOTP replay cannot authorize distinct challenge');
 f.advance(300001);
 const retry=await f.call('pi:founder',input);
 assert.equal((await f.call('pi:founder',withCode(input,retry,f.current()))).status,200);
 assert.equal(await interactiveBalance(f.q,'pi:recipient'),125,'same original token preserved');
 const phone={op:'ownerDiamondRecharge',uid:'phone-recipient',number:'200003',diamonds:100,nonce:crypto.randomUUID()};
 const challenge=await f.call('phone-founder',phone);assert.equal(challenge.status,428);
 assert.equal((await f.call('phone-founder',withCode(phone,retry,f.current('phone')))).status,403);
 assert.equal((await f.call('phone-founder',withCode(phone,challenge,f.current('phone')))).status,200);
 assert.equal(f.sql.prepare("SELECT count(*) AS n FROM diamond_purchase WHERE uid='phone-recipient'").get().n,1);
});
test('expired challenge and global verify attempt rate enforce the gate; unrelated flows unchanged',async t=>{
 const f=await fixture(t),input=grant(),request=await f.call('pi:founder',input);
 f.advance(121000);
 assert.equal((await f.call('pi:founder',withCode(input,request,f.current()))).status,403);
 for(let i=0;i<4;i++){
  const pending=await f.call('pi:founder',input);
  const wrong=f.current()==='000000'?'000001':'000000';
  assert.equal((await f.call('pi:founder',withCode(input,pending,wrong))).status,403);
 }
 const locked=await f.call('pi:founder',input);
 assert.equal((await f.call('pi:founder',withCode(input,locked,f.current()))).status,429);
 assert.equal(await interactiveBalance(f.q,'pi:recipient'),null);
 assert.equal((await f.call('pi:founder',{op:'moderationStatus'})).status,200);
});
test('all high-risk aliases are gated; ordinary moderation, login and wallet read operations are not',()=>{
 for(const op of ['piOwnerGrantDiamonds','piOwnerDeleteAccount','piOwnerChangePublicNumber','ownerChangePublicNumber','ownerDiamondRecharge','ownerDiamondDeduct','phoneTrialGrant','rechargeAgentAllocate','ownerReleaseStart'])assert.equal(founderSensitive({op}),true);
 for(const action of ['credit','debit'])assert.equal(founderSensitive({op:'ownerAdminUserChange',action}),true);
 for(const action of ['verify','unverify'])assert.equal(founderSensitive({op:'ownerAdminUserChange',action}),false);
 for(const op of ['read','ownerReleaseList','ownerDiamondHistory','supervisorAccountAction','wallet','moderationStatus','paidGift'])assert.equal(founderSensitive({op}),false);
});
test('actual Worker aliases request second factor including original Android number endpoint without side effects',async t=>{
 const f=await fixture(t);
 for(const op of ['piOwnerGrantDiamonds','piOwnerDeleteAccount','piOwnerChangePublicNumber','ownerReleaseStart']){
   const response=await f.call('pi:founder',{op,uid:'pi:recipient',number:'2',target:'pi'});
   assert.equal(response.status,428,op);
 }
 for(const op of ['ownerDiamondRecharge','ownerDiamondDeduct','phoneTrialGrant','rechargeAgentAllocate','ownerReleaseStart','ownerChangePublicNumber']){
   const response=await f.call('phone-founder',{op,target:'android',uid:'phone-recipient',number:'2'},
     op==='ownerChangePublicNumber'?'/account-number':'/mobile-community/account-number');
   assert.equal(response.status,428,op);
 }
 for(const actor of ['pi:founder','phone-founder'])for(const action of ['credit','debit']){
   const response=await f.call(actor,{op:'ownerAdminUserChange',action,target:'phone-recipient',amount:100});
   assert.equal(response.status,428);
 }
 assert.equal((await f.call('pi:founder',{op:'ownerDiamondRecharge',uid:'phone-recipient'})).status,403);
 assert.equal((await f.call('phone-founder',{op:'piOwnerGrantDiamonds',uid:'pi:recipient'})).status,403);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM diamond_purchase').get().n,0);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM pi_account_deletion').get().n,0);
});

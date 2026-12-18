import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync} from 'node:crypto';
import {checkBirthDate,digits} from '../pi-web/registration-age.mjs';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('turning 18, leap days, future dates and invalid dates use the Amman civil day',()=>{
  const end=new Date('2026-11-29T20:59:59Z'),start=new Date('2026-11-29T21:00:00Z');
  assert.equal(checkBirthDate('2008-11-30',end),'UNDER_18');
  assert.equal(checkBirthDate('2008-11-30',start),null);
  assert.equal(checkBirthDate('2008-12-01',start),'UNDER_18');
  assert.equal(checkBirthDate('2008-02-29',new Date('2026-02-28T08:00:00Z')),'UNDER_18');
  assert.equal(checkBirthDate('2008-02-29',new Date('2026-03-01T08:00:00Z')),null);
  for(const value of ['2001-02-29','2008-02-30','2026-12-01','0000-01-01','08-1-1',18,{}])assert.equal(checkBirthDate(value,start),'DATE_INVALID');
  assert.equal(checkBirthDate(null),'AGE_REQUIRED');
  assert.equal(digits('١٢-۰۳-۲۰۰۸'),'12-03-2008');
});
test('new Pi and Android accounts require the age check on the server, legacy accounts still sign in',async t=>{
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
  function stmt(query,args=[]){return {bind:(...v)=>stmt(query,v),run:async()=>({meta:sql.prepare(query).run(...args)}),first:()=>sql.prepare(query).get(...args),all:()=>({results:sql.prepare(query).all(...args)})}}
  const db={prepare:stmt,batch:items=>items.map(i=>i.all())};
  db.prepare('CREATE TABLE public_numbers(number TEXT PRIMARY KEY,uid TEXT,cost INTEGER)').run();
  db.prepare("INSERT INTO public_numbers VALUES('1000001','pi:existing',0)").run();
  const q=await roomStore(db);
  const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:'fixture',PI_FIREBASE_SIGNER_EMAIL:'test@example.test',PI_FIREBASE_SIGNER_KEY:generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'})};
  const native=(uid)=>'v.'+Buffer.from(JSON.stringify({aud:'fixture',iss:'https://securetoken.google.com/fixture',sub:uid,firebase:{sign_in_provider:'password'}})).toString('base64url')+'.t';
  const created={'native-adult':Date.now()+1,'native-legacy':1609459200000,'native-minor':Date.now()+1};
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(url==='https://api.minepi.com/v2/me')return Response.json({uid:opts.headers.Authorization.slice(7),username:'Example'});
    if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'fixture-admin'});
    if(url.endsWith('/projects/fixture/accounts:lookup'))return Response.json({users:[]});
    assert.ok(url.includes('accounts:lookup?'));
    const uid=Object.keys(created).find(u=>native(u)===JSON.parse(opts.body).idToken);
    return uid?Response.json({users:[{localId:uid,createdAt:String(created[uid])}]}):Response.json({},{status:400});
  });
  const child=new Date().getUTCFullYear()-12+'-01-01',adult='1997-01-01';
  async function post(path,token,body){
    const res=await worker.fetch(new Request('https://test.example'+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)}),env);
    return {status:res.status,...await res.json()};
  }
  assert.equal((await post('/registration/check',null,{birthDate:child})).code,'UNDER_18');
  assert.equal((await post('/registration/check',null,{birthDate:adult})).eligible,true);
  assert.equal((await post('/registration/admit',null,{birthDate:adult})).status,401);
  for(const path of ['/auth/pi','/auth/pi/original']){
    assert.equal((await post(path,'new-pi')).code,'AGE_REQUIRED');
    const failure=await post(path,'new-pi',{birthDate:child});assert.equal(failure.code,'UNDER_18');assert.equal(failure.token,undefined);
    assert.equal((await post(path,'new-pi',{birthDate:'2001-02-30'})).code,'DATE_INVALID');
  }
  assert.ok((await post('/auth/pi','existing')).token);
  // A cold Worker serving an existing member must be able to sign in when room
  // upgrades are pending. The authentication schema has already been applied.
  sql.exec('DROP INDEX short_friend_inbox');
  const originalDb=env.PI_GIFTS_DB;
  env.PI_GIFTS_DB={
    prepare:stmt,
    batch(){throw Error('Unrelated migration must not run during sign-in')}
  };
  try{
    assert.ok((await post('/auth/pi','existing')).token);
    assert.equal((await post('/registration/admit',native('native-legacy'))).eligible,true);
    assert.equal((await post('/registration/admit',native('native-adult'))).code,'AGE_REQUIRED');
    assert.equal(sql.prepare("SELECT 1 FROM sqlite_master WHERE name='short_friend_inbox'").get(),undefined);
  }finally{env.PI_GIFTS_DB=originalDb}
  assert.ok((await post('/auth/pi','new-pi',{birthDate:adult})).token);
  assert.ok((await post('/auth/pi','new-pi')).token);
  for(const uid of ['native-minor','native-adult']){
    assert.equal((await post('/mobile-community/account-number',native(uid),{op:'supervisorAccess'})).code,'AGE_REQUIRED');
    assert.equal((await post('/registration/admit',native(uid),{birthDate:child})).code,'UNDER_18');
    assert.equal(await q('SELECT 1 FROM registration_access WHERE uid=?',uid).first(),undefined);
  }
  assert.equal((await post('/registration/admit',native('native-adult'),{birthDate:adult})).eligible,true);
  assert.equal((await post('/registration/admit',native('native-adult'))).eligible,true);
  assert.equal((await post('/registration/admit',native('native-legacy'))).eligible,true);
  assert.equal((await post('/mobile-community/account-number',native('native-adult'),{op:'supervisorAccess'})).status,200);
  assert.deepEqual(sql.prepare('PRAGMA table_info(registration_access)').all().map(c=>c.name),['uid','basis']);
});

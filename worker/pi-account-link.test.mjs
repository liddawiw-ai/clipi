import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync} from 'node:crypto';
import worker from './worker.mjs';
import {shortAccount} from './short-videos.mjs';
import {piGifts} from './pi-gifts.mjs';
import {roomStore} from './room-controls.mjs';

test('historically linked accounts sign in separately and cannot add each other as friends',async t=>{
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  function statement(query,args=[]){
    return {query,bind:(...values)=>statement(query,values),
      run:async()=>({meta:sql.prepare(query).run(...args)}),
      all:async()=>({results:sql.prepare(query).all(...args)}),first:async()=>sql.prepare(query).get(...args)};
  }
  const db={prepare:statement,batch:async statements=>{for(const s of statements)sql.exec(s.query);}};
  const q=await roomStore(db);
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:db,PI_NETWORK_API_KEY:'fixture',FIREBASE_PROJECT_ID:'clipi-f67c0',PI_FIREBASE_SIGNER_EMAIL:'fixture@example.test',
    PI_FIREBASE_SIGNER_KEY:privateKey.export({type:'pkcs8',format:'pem'})};
  for(const [uid,n] of [['pi:original','1000100'],['email-author','1000101'],['pi:other','1000102'],['email-other','1000103']]){
    sql.prepare('INSERT INTO public_numbers(number,uid,cost) VALUES(?,?,0)').run(n,uid);
    sql.prepare('INSERT INTO clipi_app_owner VALUES(?)').run(uid);
  }
  sql.exec(`
    INSERT INTO clipi_pi_login_link VALUES('pi:original','email-author');
    INSERT INTO pi_owner_number VALUES('pi:original','7766');
    INSERT INTO selected_number VALUES('email-author','8888');
    INSERT INTO short_profile VALUES('pi:original','Original Pi name',''),('email-author','Clipi','');
    INSERT INTO short_follow VALUES('pi:original','email-author'),('email-author','pi:original'),
      ('pi:original','pi:other'),('pi:other','pi:original');
    INSERT INTO short_friend_request(sender,recipient) VALUES('email-author','pi:original');
  `);
  const clipId=crypto.randomUUID();
  sql.prepare('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)').run(clipId,'email-author','existing Android film','shorts/fixture');
  let currentPi='original',recipient='pi:original',payId='legacy';
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url==='https://api.minepi.com/v2/me')return Response.json({uid:currentPi,username:'Original Pi name'});
    if(url.includes('/v1/accounts:lookup?')){
      const claims=JSON.parse(Buffer.from(JSON.parse(options.body).idToken.split('.')[1],'base64url'));
      return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
    }
    if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'read-users'});
    if(url.endsWith('/projects/clipi-f67c0/accounts:lookup')){
      const [uid]=JSON.parse(options.body).localId;
      return Response.json({users:[{localId:uid,createdAt:'1609459200000'}]});
    }
    if(url.endsWith('/payments/'+payId))return Response.json({user_uid:currentPi,identifier:payId,network:'Pi Network',direction:'user_to_app',amount:1,
      metadata:{kind:'diamond_pack',diamonds:1000,rate:1000,uid:recipient},status:{developer_approved:true,developer_completed:true,transaction_verified:true},
      transaction:{txid:(payId==='legacy'?'a':'b').repeat(64)}});
    throw Error('Unexpected service request');
  });
  const json=(body,status=200)=>({body,status});
  const login=async(suffix='')=>{
    const response=await worker.fetch(new Request('https://clipi.example/auth/pi'+suffix,{method:'POST',
      headers:{Authorization:'Bearer pi-proof'}}),env);
    return {status:response.status,...await response.json()};
  };
  const tokenUid=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).uid;
  const defaultLogin=await login();
  assert.equal(tokenUid(defaultLogin.token),'pi:original');
  assert.equal(defaultLogin.username,'Original Pi name');
  assert.equal(tokenUid((await login('/original')).token),'pi:original');
  assert.equal((await login('/link-preview')).status,410);
  assert.equal((await login('/link-confirm')).status,410);
  currentPi='other';
  assert.equal(tokenUid((await login()).token),'pi:other');
  currentPi='original';

  const account=async(uid,provider,input,mobile=false)=>{
    const claims={sub:uid,aud:env.FIREBASE_PROJECT_ID,iss:'https://securetoken.google.com/'+env.FIREBASE_PROJECT_ID,
      firebase:{sign_in_provider:provider}};
    const token='verified.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture';
    const path=mobile?'/mobile-community/account-number':'/account-number';
    const response=await worker.fetch(new Request('https://clipi.example'+path,{method:'POST',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)}),env);
    return {status:response.status,...await response.json()};
  };
  const profile={op:'shortProfileSocial'};
  assert.equal((await account('email-author','custom',profile)).status,403);
  assert.equal((await account('pi:original','password',profile,true)).status,403);
  const pi=await account('pi:original','custom',profile);
  assert.equal(pi.displayName,'Original Pi name');assert.equal(pi.number,'7766');
  assert.equal(pi.pendingCount,0);assert.equal(pi.friends,1);
  const android=await account('email-author','password',profile,true);
  assert.equal(android.displayName,'Clipi');assert.equal(android.number,'8888');assert.equal(android.friends,0);
  const nativeGallery=await account('email-author','password',{op:'shortProfileList'},true);
  assert.deepEqual(nativeGallery.clips.map(clip=>clip.id),[clipId]);
  assert.deepEqual((await account('pi:original','custom',{op:'shortProfileList'})).clips,[]);
  assert.equal((await account('pi:original','custom',{...profile,owner:'email-author'})).ownProfile,true);
  const otherProfile=await account('email-author','password',{...profile,owner:'pi:original'},true);
  assert.equal(otherProfile.ownProfile,true);assert.equal(otherProfile.friendship,null);
  const friends=await account('pi:original','custom',{op:'shortProfilePeople',kind:'friends'});
  assert.deepEqual(friends.people.map(person=>person.uid),['pi:other']);
  assert.deepEqual((await account('pi:original','custom',{op:'shortProfilePeople',kind:'requests'})).people,[]);
  for(const action of ['request','accept']){
    assert.equal((await account('pi:original','custom',{op:'shortFriend',owner:'email-author',action})).status,400);
    assert.equal((await account('email-author','password',{op:'shortFriend',owner:'pi:original',action},true)).status,400);
  }
  assert.equal((await account('pi:original','custom',{op:'shortProfileFollow',owner:'email-author',following:true})).status,400);
  assert.equal((await account('pi:original','custom',{op:'shortFollow',clip:clipId,following:true})).status,400);
  assert.equal((await account('pi:original','custom',{op:'shortFriend',owner:'email-other',action:'request'})).status,200);
  assert.equal((await shortAccount(q,'pi:original',{op:'shortState',clip:clipId},json,true)).body.social,false);

  const restore=()=>piGifts(new Request('https://clipi.example/pi-gifts/restore',{method:'POST',body:JSON.stringify({kind:'diamond_pack',paymentId:payId,accessToken:'pi-proof'})}),env,json);
  assert.equal((await restore()).status,200);
  recipient='email-other';payId='new';
  assert.equal((await restore()).status,403);
  recipient='email-author';assert.equal((await restore()).status,200);
  assert.equal((await restore()).status,200);
  assert.deepEqual(sql.prepare('SELECT uid FROM diamond_purchase ORDER BY payment').all().map(p=>p.uid),['pi:original','email-author']);
});

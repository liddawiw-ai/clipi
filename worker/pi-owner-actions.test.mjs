import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync} from 'node:crypto';
import {roomStore} from './room-controls.mjs';
import {piOwnerAction} from './pi-owner-actions.mjs';
import {interactiveBalance} from './moral-support.mjs';
import {readWallet} from './diamond-wallet.mjs';
import {isSuspended} from './moderation.mjs';
import {changePiPublicNumber} from './identity.mjs';
import {profileByPublicNumber} from './pi-number-store.mjs';

async function fixture(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  const statement=(text,params=[])=>({sql:text,params,bind:(...values)=>statement(text,values),
    first:()=>sql.prepare(text).get(...params),all:()=>({results:sql.prepare(text).all(...params)}),
    run:()=>({meta:sql.prepare(text).run(...params)})});
  const db={prepare:statement,async batch(items){
    sql.exec('BEGIN');
    try{for(const item of items)item.run();sql.exec('COMMIT');}
    catch(error){sql.exec('ROLLBACK');throw error;}
  }};
  const q=await roomStore(db);
  sql.exec(`INSERT INTO clipi_app_owner VALUES('pi:owner'),('phone-owner');
    INSERT INTO public_numbers(number,uid,cost) VALUES('200001','pi:owner',0),('200002','pi:member',0),
      ('200003','phone-user',0),('200004','phone-owner',0);
    INSERT INTO short_profile VALUES('pi:member','Member','photo'),('phone-user','Phone user','photo');
    INSERT INTO short_clip VALUES('sample','pi:member','test clip','cloud/example');`);
  const env={CLIPI_OWNER_UID:'phone-owner',PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:'clipi-test'};
  const json=(body,status=200)=>({status,...body});
  return {q,env,json,action:(fields,actor='pi:owner')=>piOwnerAction(q,actor,fields,env,json)};
}

test('Pi owner grant resolves the current ID and credits the interaction ledger once',async t=>{
  const {q,action,json}=await fixture(t);
  assert.equal((await changePiPublicNumber(q,{uid:'pi:member',number:'2'},json)).status,200);
  const input={op:'piOwnerGrantDiamonds',uid:'pi:member',number:'2',diamonds:125,token:crypto.randomUUID()};
  assert.equal((await action(input,'pi:member')).status,403);
  assert.equal((await action(input,'phone-owner')).status,403);
  assert.equal((await action({...input,uid:'phone-user',number:'200003'})).status,400);
  assert.equal((await action({...input,number:'200002'})).status,409);
  assert.equal((await action(input)).status,200);
  assert.equal((await action(input)).status,200);
  assert.equal((await action({...input,diamonds:150})).status,409);
  assert.equal(await interactiveBalance(q,'pi:member'),125);
  assert.equal((await readWallet(q,'pi:member')).diamonds,0);
});

test('Pi owner deletion protects owners and phones; a failed deletion blocks Pi sign-in and can be retried',async t=>{
  const {q,env,action}=await fixture(t);
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  env.PI_FIREBASE_SIGNER_EMAIL='fixture@example.test';
  env.PI_FIREBASE_SIGNER_KEY=privateKey.export({type:'pkcs8',format:'pem'});
  const targetPhoto=crypto.randomUUID(),phonePhoto=crypto.randomUUID(),otherPhoto=crypto.randomUUID(),removedObjects=[];
  for(const [id,owner,scope] of [[targetPhoto,'pi:member','pi'],[phonePhoto,'phone-user','phone'],[otherPhoto,'pi:owner','pi']])
    await q("INSERT INTO chat_photo(id,owner,scope,kind,bytes,sha,created) VALUES(?,?,?,'dm',100,'fixture',?)",id,owner,scope,Date.now()).run();
  env.CLIP_MEDIA={getByName(key){return {async fetch(url,options){assert.equal(options.method,'DELETE');removedObjects.push(key);return new Response(null,{status:204});}}}};
  let deletes=0;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const body=typeof opts.body==='string'?JSON.parse(opts.body):{};
    if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'fixture'});
    if(url.includes('firestore.googleapis.com')){
      if(url.endsWith(':beginTransaction'))return Response.json({transaction:'fixture'});
      if(url.endsWith(':batchGet'))return Response.json([{found:{fields:{name:{stringValue:'Member'}}}}]);
      if(url.endsWith(':commit')){
        assert.match(body.writes[0].delete,/documents\/users\/pi%3Amember$/);
        return Response.json({});
      }
    }
    if(url.endsWith('/projects/clipi-test/accounts:delete')){
      assert.deepEqual(body,{localId:'pi:member'});
      deletes++;
      return deletes===1?Response.json({error:{message:'UNAVAILABLE'}},{status:503}):Response.json({});
    }
    throw Error('Unexpected service request');
  });
  const input={op:'piOwnerDeleteAccount',uid:'pi:member',number:'200002',confirmNumber:'200002',reason:'Fixture',token:crypto.randomUUID()};
  assert.equal((await action(input,'pi:member')).status,403);
  assert.equal((await action({...input,uid:'pi:owner',number:'200001',confirmNumber:'200001'})).status,403);
  assert.equal((await action({...input,uid:'phone-user',number:'200003',confirmNumber:'200003'})).status,400);
  assert.equal((await action({...input,confirmNumber:'200003'})).status,400);
  assert.equal((await action(input)).status,503);
  assert.equal(await isSuspended(q,'pi:member',env.CLIPI_OWNER_UID),true);
  assert.equal(await isSuspended(q,'phone-user',env.CLIPI_OWNER_UID),false);
  assert.equal(await q("SELECT 1 FROM visible_short_clips WHERE id='sample'").first(),undefined);
  assert.equal(await profileByPublicNumber(q,'200002',true),undefined);
  assert.equal((await action(input)).deleted,true);
  assert.equal((await action(input)).deleted,true);
  assert.equal(deletes,2);
  assert.ok(removedObjects.every(key=>key==='chat-photo/'+targetPhoto));
  assert.equal(removedObjects.length,1);
  assert.equal(await q('SELECT deleted FROM chat_photo WHERE id=?',targetPhoto).first(),undefined);
  assert.equal((await q('SELECT deleted FROM chat_photo WHERE id=?',phonePhoto).first()).deleted,0);
  assert.equal((await q('SELECT deleted FROM chat_photo WHERE id=?',otherPhoto).first()).deleted,0);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {communityPath} from './community-path.mjs';
import {roomStore,roomControls} from './room-controls.mjs';
import {shortAccount,receiveShort,serveShort,deleteShort} from './short-videos.mjs';
import worker from './worker.mjs';

function fixture(){
  const sql=new DatabaseSync(':memory:');
  const db={prepare(query){return {query,bind(...values){
    const row=sql.prepare(query);
    return {first:()=>row.get(...values),all:()=>({results:row.all(...values)}),run:()=>({meta:row.run(...values)})};
  }};},batch(statements){return statements.map(entry=>entry.all?entry.all():sql.exec(entry.query));}};
  return {db,sql,json:(data,status=200)=>({status,...data})};
}

test('Android videos under automated review are private and only the reviewer can publish or hold them',async t=>{
  const {db,sql}=fixture();
  t.after(()=>sql.close());
  const project='fixture';
  const reviewerKey='test-review-key-with-at-least-32-characters';
  const objects=new Map();
  const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'owner',
    ANDROID_VIDEO_REVIEW_ENABLED:'1',ANDROID_VIDEO_REVIEW_KEY:reviewerKey,SHORT_VIDEOS:{
      async put(key,bytes){objects.set(key,bytes);},
      async delete(key){objects.delete(key);},
      async head(key){return objects.has(key)?{size:objects.get(key).length}:null;},
      async get(key){return {body:objects.get(key)};},
    }};
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const id=JSON.parse(body).idToken;
    const {sub}=JSON.parse(Buffer.from(id.split('.')[1],'base64url'));
    return Response.json({users:[{localId:sub,createdAt:'1609459200000'}]});
  });
  function call(path,{uid,reviewer=false,method='GET',body}={}){
    const headers={};
    if(uid){
      const claims={sub:uid,aud:project,iss:'https://securetoken.google.com/'+project,firebase:{sign_in_provider:'google.com'}};
      headers.Authorization='Bearer test.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
    }
    if(reviewer)headers.Authorization='Bearer '+reviewerKey;
    if(body&&typeof body==='string')headers['Content-Type']='application/json';
    return worker.fetch(new Request('https://clipi.test'+path,{method,headers,body}),env);
  }
  const bytes=await readFile(new URL('./fixtures/short-180s.mp4',import.meta.url));
  const scanner='/internal/android-video-review';
  const account=(uid,op,fields={})=>call('/mobile-community/account-number',{uid,method:'POST',body:JSON.stringify({op,...fields})});
  async function upload(){
    const {id}=await (await account('author','shortPrepare',{title:'Video'})).json();
    const response=await call('/shorts/media/'+id,{uid:'author',method:'PUT',body:bytes});
    assert.deepEqual(await response.json(),{id,reviewStatus:'pending'});
    return id;
  }
  const held=await upload();
  assert.equal((await call('/shorts/media/'+held)).status,404);
  assert.equal((await call('/shorts/private/'+held)).status,401);
  assert.equal((await call('/shorts/private/'+held,{uid:'owner'})).status,404);
  assert.equal((await call('/shorts/private/'+held,{uid:'author'})).status,200);
  const gallery={owner:'author',includePhotos:true,includePrivateReviews:true};
  assert.equal((await (await account('author','shortProfileList',gallery)).json()).clips[0].reviewStatus,'pending');
  assert.deepEqual((await (await account('viewer','shortProfileList',gallery)).json()).clips,[]);
  assert.equal((await call(scanner+'/'+held,{uid:'owner'})).status,403);
  assert.equal((await call(scanner+'/'+held,{reviewer:true})).status,200);
  async function verdict(id,state,reason,samples){
    return call(scanner+'/'+id,{reviewer:true,method:'POST',body:JSON.stringify({state,reason,samples})});
  }
  assert.equal((await verdict(held,'held','unknown')).status,400);
  assert.equal((await verdict(held,'held','smoking')).status,422);
  const evidence=[0,800].map(atMs=>({track:'item',atMs,confidence:.98,kind:'cigarette',
    wholeObjectVisible:true,litTip:'glowingEmber'}));
  const penEvidence=evidence.map(sample=>({...sample,kind:'pen'}));
  assert.equal((await verdict(held,'held','smoking',penEvidence)).status,422);
  assert.equal((await call(scanner+'/'+held,{reviewer:true})).status,200);
  assert.equal((await verdict(held,'held','smoking',evidence)).status,200);
  assert.equal((await verdict(held,'held','smoking',evidence)).status,200);
  assert.equal((await verdict(held,'approved')).status,409);
  assert.equal((await call(scanner+'/'+held,{reviewer:true})).status,404);
  assert.equal((await call('/shorts/media/'+held)).status,404);
  assert.equal((await call('/shorts/private/'+held,{uid:'author'})).status,200);
  assert.deepEqual((await (await account('viewer','shortList')).json()).clips,[]);
  const approved=await upload();
  assert.equal((await verdict(approved,'approved')).status,200);
  assert.equal((await call('/shorts/media/'+approved)).status,200);
  assert.equal((await call('/shorts/private/'+approved,{uid:'author'})).status,200);
  assert.equal((await account('author','shortDelete',{clip:held})).status,200);
  assert.equal((await call('/shorts/private/'+held,{uid:'author'})).status,404);
  assert.equal(objects.size,1);
});
test('Android photo posts publish, preserve captions and music, and stay out of the legacy video-only feed',async()=>{
  const {db,sql,json}=fixture();
  try{
    sql.exec("CREATE TABLE short_hidden(viewer TEXT NOT NULL, clip TEXT NOT NULL, PRIMARY KEY(viewer,clip))");
    const q=await roomStore(db);
    const call=(uid,op,data={})=>shortAccount(q,uid,{op,...data},json,true);
    const data={title:'Album',photos:['First','Second'],includePhotos:true,music:'amber'};
    assert.equal((await call('author','shortPrepare',{...data,music:'unknown'})).status,400);
    const {id}=await call('author','shortPrepare',data);
    const objects=new Map();
    const storage={getByName(key){return {async fetch(url,{method,body}){
      if(method==='PUT'){objects.set(key,body);return new Response(null,{status:204});}
      if(method==='DELETE'){objects.delete(key);return new Response(null,{status:204});}
      if(!objects.has(key))return new Response(null,{status:404});
      return new Response(method==='HEAD'?null:objects.get(key),{headers:{'Content-Type':'image/jpeg'}});
    }};}};
    const upload=(uid,value)=>receiveShort(new Request('https://test.local/media',{method:'PUT',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}),null,q,uid,id,json,storage);
    assert.equal((await upload('other',['/9j/AA==','/9j/BB=='])).status,404);
    assert.equal((await upload('author',['/9j/AA=='])).status,400);
    assert.equal((await upload('author',['/9j/AA==','/9j/BB=='])).id,id);
    assert.equal((await call('viewer','shortList')).clips.length,0);
    assert.equal((await call('viewer','shortList',{includePhotos:true})).clips[0].photoCount,2);
    assert.equal((await call('viewer','shortRandom')).clip,null);
    assert.equal((await call('viewer','shortRandom',{includePhotos:true})).clip.id,id);
    assert.equal((await call('viewer','shortRandom',{includePhotos:true,exclude:id})).clip,null);
    assert.equal((await call('viewer','shortRandom',{includePhotos:true,exclude:'wrong'})).status,400);
    const state=await call('viewer','shortState',{clip:id,includePhotos:true});
    assert.deepEqual(state.photos,data.photos);
    assert.equal(state.music,'amber');
    const image=await serveShort(new Request('https://test.local/media?photo=1'),null,q,id,json,storage);
    assert.equal(image.headers.get('Content-Type'),'image/jpeg');
    assert.equal((await image.arrayBuffer()).byteLength,4);
    const visit=crypto.randomUUID();
    await call('viewer','shortWatch',{clip:id,visit,finished:false});
    await call('viewer','shortWatch',{clip:id,visit,finished:true});
    assert.equal((await call('viewer','shortHistory')).items[0].id,id);
    assert.equal((await call('author','shortInsights',{clip:id})).completed,1);
    await call('viewer','shortHide',{clip:id});
    assert.equal((await call('viewer','shortList',{includePhotos:true})).clips.length,0);
    assert.equal((await call('viewer','shortRandom',{includePhotos:true})).clip,null);
    assert.equal((await call('author','shortRandom',{includePhotos:true})).clip.canDelete,true);
    assert.equal((await call('other','shortList',{includePhotos:true})).clips.length,1);
    assert.equal((await deleteShort(q,'author',id,json,null,storage)).deleted,true);
    assert.equal(objects.size,0);
  }finally{sql.close();}
});
for(const type of ['audio','video'])test('only the joined Android '+type+' host can set or clear music, without opening payment operations',async()=>{
  const {db,sql,json}=fixture();
  try{
    const sessions={owner:crypto.randomUUID(),viewer:crypto.randomUUID()};
    const call=(user,op,input={},mobile=true)=>roomControls({
      env:{PI_GIFTS_DB:db,LIVEKIT_API_SECRET:'fixture'},mobile,room:'native-room',user,ownerUid:'owner',
      host:user==='owner',type,path:'/room-control',input:{...input,op,name:user,session:sessions[user]},
      json,disconnect:async()=>{},mediaToken:async()=>({})
    });
    await call('owner','join');
    await call('viewer','join');
    assert.equal((await call('viewer','roomMusic',{id:'morning'})).status,403);
    assert.equal((await call('owner','roomMusic',{id:'morning'},false)).status,403);
    assert.equal((await call('owner','roomMusic',{id:'bad'})).status,400);
    assert.equal((await call('owner','roomMusic',{id:'morning'})).status,200);
    assert.equal((await call('viewer','poll')).music.id,'morning');
    assert.equal((await call('viewer','poll',{},false)).music,null);
    await call('owner','roomMusic',{id:null});
    assert.equal((await call('viewer','poll')).music,null);
    assert.equal(communityPath('/account-number',{op:'premiumGift'}),'/mobile-community/account-number');
    for(const op of ['premiumQuote','premiumComplete','premiumPrice','externalCreate'])
      assert.equal(communityPath('/account-number',{op}),'/account-number');
  }finally{sql.close();}
});

test('Android public music uploads require a verified native app owner',async t=>{
  const {db,sql}=fixture();
  const uploads=[];
  const project='fixture';
  const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'owner',
    CLIP_MEDIA:{getByName(key){return {async fetch(_url,{method,body}){
      assert.equal(method,'PUT');
      uploads.push({key,body:await new Response(body).text()});
      return new Response(null,{status:204});
    }}}}};
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const id=JSON.parse(body).idToken;
    const claims=JSON.parse(Buffer.from(id.split('.')[1],'base64url'));
    return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
  });
  const token=(uid,provider)=>'header.'+Buffer.from(JSON.stringify({sub:uid,iss:'https://securetoken.google.com/'+project,aud:project,firebase:{sign_in_provider:provider}})).toString('base64url')+'.signature';
  const id=crypto.randomUUID();
  const upload=(uid,provider)=>worker.fetch(new Request('https://clipi.test/mobile-community/music-library/audio/'+id,{
    method:'PUT',headers:{Authorization:'Bearer '+token(uid,provider),'X-Music-Title':encodeURIComponent('أغنية الاختبار')},body:'audio-fixture',
  }),env);
  try{
    assert.equal((await upload('viewer','google.com')).status,403);
    assert.equal((await upload('owner','custom')).status,403);
    assert.equal((await upload('owner','google.com')).status,200);
    assert.deepEqual(uploads,[{key:'music/'+id,body:'audio-fixture'}]);
    assert.equal(sql.prepare('SELECT title FROM clipi_music WHERE id=?').get(id).title,'أغنية الاختبار');
  }finally{sql.close();}
});

test('Android post deletion accepts the author and app owners while rejecting other users and forged roles',async t=>{
  const {db,sql}=fixture();
  try{
    const project='fixture';
    const removed=[];
    const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'owner',
      SHORT_VIDEOS:{async delete(key){removed.push(key);}}};
    t.mock.method(globalThis,'fetch',async(_url,{body})=>{
      const token=JSON.parse(body).idToken;
      const {sub}=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
      return Response.json({users:[{localId:sub,createdAt:'1609459200000'}]});
    });
    function remove(uid,clip,{provider='google.com',mobile=true}={}){
      const claims={sub:uid,iss:'https://securetoken.google.com/'+project,aud:project,firebase:{sign_in_provider:provider}};
      const token='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
      const body={op:'shortDelete',clip,owner:'owner',manage:true};
      const path=mobile?communityPath('/account-number',body):'/account-number';
      return worker.fetch(new Request('https://clipi.test'+path,{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),
      }),env);
    }
    await roomStore(db);
    sql.exec("INSERT INTO clipi_app_owner(uid) VALUES ('second-owner'),('pi:owner')");
    sql.exec("INSERT INTO platform_supervisor(uid,assigned_by,assigned_at) VALUES ('supervisor','owner',unixepoch())");
    function publish(key){
      const id=crypto.randomUUID();
      sql.prepare('INSERT INTO short_clip(id,owner,title,object_key) VALUES (?,?,?,?)').run(id,'author','Post',key);
      return id;
    }
    const video=publish('video.mp4');
    const album=publish('photos/test/upload');
    sql.prepare('INSERT INTO short_album(clip,notes,count) VALUES (?,?,?)').run(album,'["First","Second"]',2);
    const ownVideo=publish('own.mp4');
    assert.equal((await remove('viewer',video)).status,403);
    assert.equal((await remove('supervisor',video)).status,403);
    assert.equal((await remove('owner',video,{provider:'custom'})).status,403);
    assert.equal((await remove('pi:owner',video,{provider:'custom',mobile:false})).status,403);
    assert.deepEqual(removed,[]);
    assert.equal((await remove('owner',video)).status,200);
    assert.equal((await remove('second-owner',album)).status,200);
    assert.equal((await remove('author',ownVideo)).status,200);
    assert.equal((await remove('owner',video)).status,200);
    assert.deepEqual(removed,['video.mp4',['photos/test/upload/0.jpg','photos/test/upload/1.jpg'],'own.mp4']);
    assert.equal(sql.prepare('SELECT count(*) AS count FROM short_clip').get().count,0);
    assert.equal(sql.prepare('SELECT count(*) AS count FROM short_album').get().count,0);
  }finally{sql.close();}
});

test('only the Android app owner can replace a profile photo and clear its public copies',async t=>{
  const {db,sql}=fixture();
  try{
    const project='fixture';
    const signedInProfile={avatar:{stringValue:'private-photo'},displayName:{stringValue:'Author'}};
    const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'owner',
      PI_FIREBASE_SIGNER_EMAIL:'test@example.test',
      PI_FIREBASE_SIGNER_KEY:generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'})};
    let writes=0;
    t.mock.method(globalThis,'fetch',async(url,{body,headers})=>{
      if(url.includes('accounts:lookup?')){
        const token=JSON.parse(body).idToken;
        const {sub}=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
        return Response.json({users:[{localId:sub,createdAt:'1609459200000'}]});
      }
      if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'test-service'});
      assert.equal(headers.Authorization,'Bearer test-service');
      if(url.endsWith(':beginTransaction'))return Response.json({transaction:'test-transaction'});
      if(url.endsWith(':batchGet')){
        assert.ok(JSON.parse(body).documents[0].endsWith('/documents/users/author'));
        return Response.json([{found:{fields:signedInProfile}}]);
      }
      assert.ok(url.endsWith(':commit'));
      const [write]=JSON.parse(body).writes;
      assert.deepEqual(write.updateMask,{fieldPaths:['avatar']});
      Object.assign(signedInProfile,write.update.fields);
      writes++;
      return Response.json({});
    });
    const token=crypto.randomUUID();
    function post(user,op,fields={}){
      const claims={sub:user,iss:'https://securetoken.google.com/'+project,aud:project,firebase:{sign_in_provider:'google.com'}};
      const id='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
      const body={op,uid:'author',token,...fields};
      return worker.fetch(new Request('https://clipi.test'+communityPath('/account-number',body),{
        method:'POST',headers:{Authorization:'Bearer '+id,'Content-Type':'application/json'},body:JSON.stringify(body),
      }),env);
    }
    await roomStore(db);
    sql.exec("INSERT INTO public_numbers(number,uid,cost) VALUES ('1234567','author',0)");
    sql.exec("INSERT INTO short_profile(uid,name,avatar) VALUES ('author','Author','public-photo')");
    sql.exec("INSERT INTO gift_avatar(uid,avatar) VALUES ('author','room-photo')");
    sql.exec("INSERT INTO platform_supervisor(uid,assigned_by,assigned_at) VALUES ('moderator','owner',unixepoch())");
    assert.equal((await (await post('owner','supervisorAccountState')).json()).canRemoveProfilePhoto,true);
    assert.equal((await (await post('moderator','supervisorAccountState')).json()).canRemoveProfilePhoto,false);
    assert.equal((await post('moderator','ownerRemoveProfilePhoto',{manage:true})).status,403);
    assert.equal((await post('viewer','ownerRemoveProfilePhoto')).status,403);
    assert.equal(writes,0);
    assert.equal((await post('owner','ownerRemoveProfilePhoto',{uid:'missing'})).status,404);
    assert.equal((await (await post('owner','ownerRemoveProfilePhoto')).json()).removed,true);
    assert.deepEqual(signedInProfile,{avatar:{stringValue:'👤'},displayName:{stringValue:'Author'}});
    assert.deepEqual({...sql.prepare("SELECT name,avatar FROM short_profile WHERE uid='author'").get()},{name:'Author',avatar:''});
    assert.equal(sql.prepare("SELECT avatar FROM gift_avatar WHERE uid='author'").get(),undefined);
    assert.equal(sql.prepare("SELECT target FROM supervisor_event WHERE action='profilePhotoRemove'").get().target,'author');
    signedInProfile.avatar={stringValue:'replacement'};
    assert.equal((await post('owner','ownerRemoveProfilePhoto')).status,200);
    assert.equal(writes,1);
    assert.equal(signedInProfile.avatar.stringValue,'replacement');
  }finally{sql.close();}
});

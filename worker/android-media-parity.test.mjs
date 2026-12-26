import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync} from 'node:crypto';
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

test('post deletion accepts authors and app owners on Android and Pi while rejecting forged roles',async t=>{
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
    const piVideo=publish('pi-owner.mp4');
    assert.equal((await remove('viewer',video)).status,403);
    assert.equal((await remove('supervisor',video)).status,403);
    assert.equal((await remove('owner',video,{provider:'custom'})).status,403);
    assert.equal((await remove('pi:viewer',piVideo,{provider:'custom',mobile:false})).status,403);
    assert.deepEqual(removed,[]);
    assert.equal((await remove('owner',video)).status,200);
    assert.equal((await remove('second-owner',album)).status,200);
    assert.equal((await remove('author',ownVideo)).status,200);
    assert.equal((await remove('pi:owner',piVideo,{provider:'custom',mobile:false})).status,200);
    assert.equal((await remove('owner',video)).status,200);
    assert.deepEqual(removed,['video.mp4',['photos/test/upload/0.jpg','photos/test/upload/1.jpg'],'own.mp4','pi-owner.mp4']);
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

test('a saved Pi profile photo survives a new session and stale social or room updates',async t=>{
  const {db,sql,json}=fixture();
  t.after(()=>sql.close());
  const q=await roomStore(db);
  const project='fixture',uid='pi:photo-author';
  const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:uid,
    PI_FIREBASE_SIGNER_EMAIL:'test@example.test',
    PI_FIREBASE_SIGNER_KEY:generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'})};
  await q("INSERT INTO public_numbers(number,uid,cost) VALUES('1923456',?,0)",uid).run();
  t.mock.method(globalThis,'fetch',async(url,{body})=>{
    if(url.includes('accounts:lookup?')){
      const token=JSON.parse(body).idToken;
      const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
      return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
    }
    if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'fixture'});
    if(url.endsWith(':beginTransaction'))return Response.json({transaction:'fixture'});
    if(url.endsWith(':batchGet'))return Response.json([{found:{fields:{avatar:{stringValue:'👤'}}}}]);
    if(url.endsWith(':commit'))return Response.json({});
    throw Error('Unexpected request');
  });
  const call=async(who,op,input={},mobile=false)=>{
    const claims={sub:who,iss:'https://securetoken.google.com/'+project,aud:project,
      firebase:{sign_in_provider:mobile?'google.com':'custom'}};
    const token='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
    const response=await worker.fetch(new Request('https://clipi.test'+(mobile?'/mobile-community':'')+'/account-number',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op,...input})
    }),env);
    return {status:response.status,...await response.json()};
  };
  const avatar='data:image/jpeg;base64,/9j/QUFBQQ==',thumbnail='data:image/jpeg;base64,/9j/QkJCQg==';
  const old='data:image/jpeg;base64,/9j/Q0NDQw==';
  const fields={name:'Author',avatar,thumbnail};
  assert.equal((await call(uid,'profilePhotoRead')).avatar,null);
  assert.equal((await call('android-user','profilePhotoSave',fields,true)).status,403);
  assert.equal((await call(uid,'phoneProfilePhotoSave',fields)).status,403);
  assert.equal((await call('android-user','phoneProfilePhotoSave',fields,true)).saved,true);
  await call('android-user','shortProfileSocial',{profile:{name:'Mobile author',avatar:old}},true);
  assert.equal((await call(uid,'shortProfileSocial',{owner:'android-user'})).avatar,thumbnail);
  assert.equal((await call(uid,'profilePhotoSave',{...fields,thumbnail:'data:image/svg+xml,invalid'})).status,400);
  assert.equal((await call(uid,'profilePhotoSave',{...fields,uid:'pi:another'})).saved,true);
  assert.equal((await call(uid,'profilePhotoRead')).avatar,avatar);
  assert.equal((await call('pi:another','profilePhotoRead')).avatar,null);
  await call(uid,'shortProfileSocial',{profile:{name:'Author',avatar:old}});
  const room='photo-test';
  const joined=await roomControls({env,input:{op:'join',name:'Author',avatar:old,session:crypto.randomUUID()},
    room,user:uid,host:true,ownerUid:uid,type:'audio',path:'/room-control',json,disconnect:async()=>{}});
  assert.equal(joined.status,200);
  assert.equal((await call(uid,'profilePhotoRead')).avatar,avatar);
  assert.equal((await call('pi:another','shortProfileSocial',{owner:uid})).avatar,thumbnail);
  assert.equal((await q('SELECT avatar FROM gift_avatar WHERE uid=?',uid).first()).avatar,avatar);

  assert.equal((await call(uid,'ownerRemoveProfilePhoto',{uid,token:crypto.randomUUID()})).removed,true);
  await call(uid,'shortProfileSocial',{profile:{name:'Author',avatar:old}});
  assert.equal((await call(uid,'profilePhotoRead')).avatar,'');
  assert.equal((await call('pi:another','shortProfileSocial',{owner:uid})).avatar,'');
  assert.equal((await call(uid,'profilePhotoSave',{name:'Author',avatar:'😎',thumbnail:'😎'})).saved,true);
  assert.equal((await call(uid,'profilePhotoRead')).avatar,'😎');
});

test('Android number purchases reserve one number and debit only the real phone diamond balance',async t=>{
  const {db,sql}=fixture();
  t.after(()=>sql.close());
  const project='fixture';
  const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'configured-owner'};
  const q=await roomStore(db);
  const {diamondBalance}=await import('./diamond-wallet.mjs');
  await q("INSERT INTO public_numbers(number,uid,cost) VALUES('1122334','previous-owner',0)").run();
  for(const [payment,user,amount] of [['store:one','buyer',670],['pi-credit','buyer',500],['store:two','other',670]]){
    await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)',payment,user,amount,payment).run();
  }
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const claims=JSON.parse(Buffer.from(JSON.parse(body).idToken.split('.')[1],'base64url'));
    return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
  });
  const request=async(uid,op,number,days,customPrice)=>{
    const claims={sub:uid,iss:'https://securetoken.google.com/'+project,aud:project,firebase:{sign_in_provider:'password'}};
    const token='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
    const response=await worker.fetch(new Request('https://clipi.test/account-number',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({op,number,days,...(customPrice===undefined?{}:{custom:true,cost:customPrice})})
    }),env);
    return {status:response.status,...await response.json()};
  };
  const original=await request('buyer','read');
  assert.equal(original.status,200);
  assert.equal(original.canReviewPlayMarkets,false);
  await q("INSERT INTO clipi_app_owner(uid) VALUES('registered-owner')").run();
  assert.equal((await request('configured-owner','read')).canReviewPlayMarkets,true);
  assert.equal((await request('registered-owner','read')).canReviewPlayMarkets,true);
  assert.equal(original.offers.length,200);
  assert.ok(!original.offers.some(offer=>offer.number==='1122334'));
  assert.deepEqual([...new Set(original.offers.map(offer=>offer.cost))],[250,600,1250]);
  assert.equal(original.balance,670);
  assert.equal(original.offers.find(offer=>offer.number==='7777777').days,7);
  assert.equal((await request('buyer','buy','7777777',7)).status,409);
  assert.equal((await request('buyer','buy','345678')).status,409);
  assert.equal((await request('buyer','buy','1122334')).status,409);
  const results=await Promise.all(['buyer','other'].map(uid=>request(uid,'buy','345678',14)));
  assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
  const winner=results[0].status===200?'buyer':'other';
  const purchased=await request(winner,'buy','345678',14);
  assert.equal(purchased.balance,420);
  assert.equal(purchased.number,'345678');
  assert.ok(!purchased.offers.some(offer=>offer.number==='345678'));
  assert.equal(purchased.offers.length,200);
  assert.equal(purchased.offers.filter(offer=>offer.cost===250).length,110);
  assert.ok(purchased.expiries['345678']>=Math.floor(Date.now()/1000)+14*86400-1);
  const standard=await q('SELECT number FROM public_numbers WHERE uid=? AND cost=0',winner).first();
  assert.equal((await request(winner,'equip',standard.number)).number,standard.number);
  assert.equal((await request(winner,'equip','345678')).number,'345678');
  const {releaseExpiredAndroidNumbers}=await import('./android-number-lease.mjs');
  await releaseExpiredAndroidNumbers(q,purchased.expiries['345678']);
  await releaseExpiredAndroidNumbers(q,purchased.expiries['345678']);
  const expired=await request(winner,'read');
  assert.equal(expired.number,standard.number);
  assert.equal(expired.balance,420);
  assert.ok(!expired.owned.includes('345678'));
  assert.ok(!expired.offers.some(offer=>offer.number==='345678'));
  assert.equal((await request(winner,'equip','345678')).status,403);
  assert.equal((await request(winner,'buy','345678',14)).status,409);

  await q(`INSERT INTO diamond_purchase(payment,uid,diamonds,txid)
    VALUES('store:rare','buyer',1600,'store:rare')`).run();
  const rare=await request('buyer','buy','7777777',7);
  assert.equal(rare.status,200);
  assert.ok(rare.expiries['7777777']>=Math.floor(Date.now()/1000)+7*86400-1);
  assert.equal(rare.offers.filter(offer=>offer.days===7).length,25);
  assert.equal((await q('SELECT '+diamondBalance(false)+' AS balance','buyer','buyer').first()).balance,500);
  assert.equal((await request('buyer','customNumberQuote','12')).status,400);
  assert.equal((await request('buyer','customNumberQuote','0123')).status,400);
  assert.equal((await request('buyer','customNumberQuote','345678')).status,409);
  assert.deepEqual((await request('buyer','customNumberQuote','246')).quote,{number:'246',cost:5000,days:7});
  assert.deepEqual((await request('buyer','customNumberQuote','9832')).quote,{number:'9832',cost:3000,days:7});
  assert.deepEqual((await request('buyer','customNumberQuote','85421')).quote,{number:'85421',cost:2000,days:14});
  assert.deepEqual((await request('buyer','customNumberQuote','111111')).quote,{number:'111111',cost:1000,days:7});
  assert.deepEqual((await request('buyer','customNumberQuote','923329')).quote,{number:'923329',cost:750,days:14});
  assert.deepEqual((await request('buyer','customNumberQuote','907415')).quote,{number:'907415',cost:500,days:14});
  assert.equal((await request('buyer','customNumberQuote','8888')).quote.cost,1250);
  assert.equal((await request('buyer','buy','246',7,100)).status,409);
  assert.equal((await request('buyer','buy','246',7,5000)).status,409);
  for(const uid of ['buyer','other']){
    await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)',
      'store:custom:'+uid,uid,6000,'custom:'+uid).run();
  }
  const balances=await Promise.all(['buyer','other'].map(uid=>request(uid,'read')));
  const customPurchases=await Promise.all(['buyer','other'].map(uid=>request(uid,'buy','246',7,5000)));
  assert.deepEqual(customPurchases.map(result=>result.status).sort(),[200,409]);
  const customBuyer=customPurchases[0].status===200?'buyer':'other';
  const granted=await request(customBuyer,'buy','246',7,5000);
  assert.equal(granted.number,'246');
  assert.equal(granted.balance,balances[customBuyer==='buyer'?0:1].balance-5000);
  assert.equal((await request('buyer','customNumberQuote','246')).status,409);
});

test('Pi temporary numbers use only Pi diamonds and stay out of Android identity',async t=>{
  const {db,sql}=fixture();
  t.after(()=>sql.close());
  const q=await roomStore(db);
  const uid='pi:buyer';
  const {account}=await import('./identity.mjs');
  const {shortAccount}=await import('./short-videos.mjs');
  const json=(body,status=200)=>({status,...body});
  const pi=(op,number,days)=>account(q,uid,{op,number,days},100,json,false,true);
  const android=(op,number,days)=>account(q,uid,{op,number,days},100,json,true);
  const original=await pi('read');
  assert.equal(original.offers.length,200);
  const phoneBefore=await android('read');
  assert.ok(original.offers.every(offer=>!phoneBefore.offers.some(item=>item.number===offer.number)));
  const offer=original.offers[0];
  await q("INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES('store:phone-only',?,670,'phone-tx')",uid).run();
  assert.equal((await pi('buy',offer.number,offer.days)).status,409);
  await q("INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES('pi-diamond-payment',?,1500,'pi-tx')",uid).run();
  assert.equal((await android('buy',offer.number,offer.days)).status,400);
  assert.equal((await pi('buy',offer.number)).status,409);
  const bought=await pi('buy',offer.number,offer.days);
  assert.equal(bought.number,offer.number);
  assert.equal(bought.balance,1250);
  assert.equal(bought.offers.length,200);
  assert.ok(!bought.offers.some(item=>item.number===offer.number));
  assert.equal((await pi('buy',offer.number,offer.days)).balance,1250);
  assert.equal((await android('read')).balance,670);
  assert.equal((await android('read')).number,phoneBefore.number);
  assert.equal((await android('equip',offer.number)).status,403);
  await q("INSERT INTO short_profile(uid,name,avatar) VALUES(?,?,?)",uid,'Pi Buyer','').run();
  const search={op:'shortSearch',kind:'accounts',query:offer.number};
  assert.equal((await shortAccount(q,uid,search,json,true,false,true)).items[0].number,offer.number);
  assert.equal((await shortAccount(q,uid,search,json,true,true)).items[0].number,offer.number);
  await q('UPDATE pi_number_lease SET expires_at=unixepoch()-1 WHERE number=?',offer.number).run();
  const expired=await pi('read');
  assert.equal(expired.number,original.number);
  assert.equal(expired.balance,1250);
  assert.ok(!expired.owned.includes(offer.number));
  assert.equal((await pi('equip',offer.number)).status,403);
  assert.ok(!expired.offers.some(item=>item.number===offer.number));
});

test('custom Pi numbers use the quoted price, reserve the ID once and never spend phone diamonds',async t=>{
  const {db,sql,json}=fixture();
  t.after(()=>sql.close());
  const q=await roomStore(db);
  const {account}=await import('./identity.mjs');
  const uid='pi:buyer';
  const pi=(op,fields={})=>account(q,uid,{op,...fields},100,json,false,true);
  const android=(op,fields={})=>account(q,uid,{op,...fields},100,json,true);
  await q("INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES('store:phone',?,6000,'phone-tx')",uid).run();
  const original=await android('read');
  const {quote}=await pi('customNumberQuote',{number:'246'});
  assert.deepEqual(quote,{number:'246',cost:5000,days:7});
  const purchase={...quote,custom:true};
  assert.equal((await pi('buy',purchase)).status,409);
  await q("INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES('pi-payment',?,6000,'pi-tx')",uid).run();
  assert.equal((await pi('buy',{...purchase,cost:10})).status,409);
  assert.equal((await pi('buy',purchase)).number,'246');
  assert.equal((await pi('buy',purchase)).balance,1000);
  assert.equal((await pi('customNumberQuote',{number:'246'})).status,409);
  assert.equal((await android('buy',purchase)).status,409);
  assert.equal((await android('read')).number,original.number);
  assert.equal((await android('read')).balance,6000);
});

test('only the verified Pi app owner can rename a public ID without changing Android identity',async t=>{
  const {db,sql}=fixture();
  t.after(()=>sql.close());
  const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:'fixture',PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'pi:owner'};
  const q=await roomStore(db);
  await q("INSERT INTO public_numbers(number,uid,cost) VALUES('9056366','pi:owner',0),('7654132','pi:member',0)").run();
  await q("INSERT INTO public_numbers(number,uid,cost) VALUES('7654133','native-member',0)").run();
  await q("INSERT INTO pi_owner_number(uid,number) VALUES('native-member','6')").run();
  await q("INSERT INTO android_owner_number(uid,number) VALUES('native-member','7')").run();
  await q("INSERT INTO short_follow VALUES('pi:owner','pi:member'),('pi:member','pi:owner'),('pi:owner','native-member'),('native-member','pi:owner')").run();
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const claims=JSON.parse(Buffer.from(JSON.parse(body).idToken.split('.')[1],'base64url'));
    return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
  });
  async function post(actor,input,mobile=false){
    const claims={sub:actor,aud:'fixture',iss:'https://securetoken.google.com/fixture',
      firebase:{sign_in_provider:mobile?'password':'custom'}};
    const token='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
    const response=await worker.fetch(new Request('https://clipi.test'+(mobile?'/mobile-community':'')+'/account-number',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)
    }),env);
    return {status:response.status,...await response.json()};
  }
  const edit={op:'piOwnerChangePublicNumber',uid:'pi:member',number:'4'};
  assert.equal((await post('pi:member',edit)).status,403);
  assert.equal((await post('pi:owner',edit)).number,'4');
  assert.equal((await post('pi:member',{op:'read'})).number,'4');
  const publicProfile=(owner)=>post('pi:owner',{op:'shortProfileSocial',owner});
  const search=(query)=>post('pi:owner',{op:'shortSearch',kind:'accounts',query});
  assert.equal((await publicProfile('pi:member')).number,'4');
  assert.equal((await publicProfile('native-member')).number,'7');
  assert.equal((await post('native-member',{op:'shortProfileSocial'},true)).number,'7');
  for(const kind of ['friends','followers','followingCount']){
    const {people}=await post('pi:owner',{op:'shortProfilePeople',kind});
    assert.deepEqual(Object.fromEntries(people.map(({uid,number})=>[uid,number])),{'native-member':'7','pi:member':'4'});
  }
  assert.deepEqual((await search('٤')).items.map(({uid,number})=>[uid,number]),[['pi:member','4']]);
  assert.deepEqual((await search('7')).items.map(({uid,number})=>[uid,number]),[['native-member','7']]);
  for(const oldNumber of ['7654132','7654133','6'])assert.deepEqual((await search(oldNumber)).items,[]);
  for(const [number,target] of [['4','pi:member'],['7','native-member']]){
    assert.equal((await post('pi:owner',{op:'supervisorLookup',number})).uid,target);
    const preview=await post('pi:owner',{op:'premiumGiftPreview',number});
    if(target.startsWith('pi:'))assert.equal(preview.recipient,target);else assert.equal(preview.code,'GIFT_EDITION_MISMATCH');
  }
  assert.equal((await post('pi:owner',{op:'supervisorLookup',number:'7654132'})).status,404);
  assert.equal((await post('pi:owner',{op:'premiumGiftPreview',number:'7654132'})).status,404);
  assert.equal((await post('pi:member',{op:'supervisorAccountState',number:'4'})).status,403);
  assert.equal((await post('pi:owner',{op:'supervisorSet',uid:'pi:member',number:'4',enabled:true,token:crypto.randomUUID()})).ok,true);
  assert.equal((await post('pi:owner',{op:'supervisorRoster'})).people[0].number,'4');

  assert.equal((await post('pi:owner',{op:'supervisorAccountState',number:'4'})).person.uid,'pi:member');
  assert.equal((await post('pi:owner',{op:'supervisorAccountState',number:'4'})).person.number,'4');
  assert.equal((await post('pi:owner',{...edit,uid:'pi:owner'})).status,409);
  assert.equal((await post('pi:owner',{...edit,number:'5',uid:'pi:owner'})).number,'5');
  assert.equal((await post('pi:owner',{op:'supervisorAccess'})).manage,true);
  assert.equal((await q("SELECT number FROM public_numbers WHERE uid='pi:member' AND cost=0").first()).number,'7654132');
  assert.equal((await post('pi:member',{op:'piFamily',action:'family'})).memberLimit,50);
  assert.equal((await post('pi:member',{op:'piFamily',action:'momentDelete'})).status,403);
  assert.equal((await post('pi:member',{op:'piProfileCommunity',action:'bio',bio:'قصة كليبي'})).bio,'قصة كليبي');
  assert.equal((await post('pi:member',{op:'piProfileCommunity',action:'checkin'})).claimed,true);
});

test('Android owners can change only their public ID, including to one digit',async t=>{
  const {db,sql,json}=fixture();
  t.after(()=>sql.close());
  const project='fixture';
  const env={PI_GIFTS_DB:db,FIREBASE_PROJECT_ID:project,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'owner'};
  const q=await roomStore(db);
  await q("INSERT INTO clipi_app_owner(uid) VALUES('other-owner')").run();
  await q("INSERT INTO public_numbers(number,uid,cost) VALUES('9056366','owner',0),('5557321','owner',80),('7771209','member',0)").run();
  await q("INSERT INTO selected_number(uid,number) VALUES('owner','5557321')").run();
  await q("INSERT INTO short_profile(uid,name,avatar) VALUES('owner','Clipi','')").run();
  await q("INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES('store:owner','owner',670,'test')").run();
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const claims=JSON.parse(Buffer.from(JSON.parse(body).idToken.split('.')[1],'base64url'));
    return Response.json({users:[{localId:claims.sub,createdAt:'1609459200000'}]});
  });
  const post=async(uid,op,number,provider='password')=>{
    const claims={sub:uid,iss:'https://securetoken.google.com/'+project,aud:project,firebase:{sign_in_provider:provider}};
    const token='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
    const response=await worker.fetch(new Request('https://clipi.test/account-number',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({op,number,uid:'member'})
    }),env);
    return {status:response.status,...await response.json()};
  };
  const change=(uid,number,provider)=>post(uid,'ownerChangePublicNumber',number,provider);
  assert.equal((await post('member','read')).canChangeOwnerNumber,false);
  assert.equal((await change('member','4')).status,403);
  assert.equal((await change('owner','4','custom')).status,403);
  for(const invalid of ['0','04','12345678',4])assert.equal((await change('owner',invalid)).status,400);
  assert.equal((await change('owner','7771209')).status,409);
  assert.equal((await change('owner','777')).status,409);
  const changed=await change('owner','4');
  assert.equal(changed.status,200);
  assert.equal(changed.number,'4');
  assert.equal(changed.balance,670);
  assert.equal(changed.canChangeOwnerNumber,true);
  assert.equal((await change('other-owner','4')).status,409);
  assert.equal((await change('owner','4')).number,'4');
  const {shortAccount}=await import('./short-videos.mjs');
  const search={op:'shortSearch',kind:'accounts',query:'4'};
  assert.equal((await shortAccount(q,'member',search,json,true,true)).items[0].uid,'owner');
  assert.equal((await shortAccount(q,'member',search,json,true,false,true)).items[0].uid,'owner');
  const {account}=await import('./identity.mjs');
  assert.equal((await account(q,'owner',{op:'read'},100,json,false,true)).number,'5557321');
  assert.equal((await change('owner','581')).number,'581');
  assert.equal((await post('member','customNumberQuote','581')).status,409);
  assert.equal((await change('owner','9056366')).number,'9056366');
  assert.equal((await post('owner','read')).canChangeOwnerNumber,true);
  assert.equal((await q("SELECT uid FROM public_numbers WHERE number='9056366' AND cost=0").first()).uid,'owner');
  assert.equal((await post('member','read')).number,'7771209');
});

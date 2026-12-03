import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {communityPath} from './community-path.mjs';
import {roomStore,roomControls} from './room-controls.mjs';
import {shortAccount,receiveShort,serveShort,deleteShort} from './short-videos.mjs';

function fixture(){
  const sql=new DatabaseSync(':memory:');
  const db={prepare(query){return {query,bind(...values){
    const row=sql.prepare(query);
    return {first:()=>row.get(...values),all:()=>({results:row.all(...values)}),run:()=>({meta:row.run(...values)})};
  }};},batch(statements){for(const entry of statements)sql.exec(entry.query);}};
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
test('only the joined Android video host can set or clear music, without opening payment operations',async()=>{
  const {db,sql,json}=fixture();
  try{
    const sessions={owner:crypto.randomUUID(),viewer:crypto.randomUUID()};
    const call=(user,op,input={},mobile=true)=>roomControls({
      env:{PI_GIFTS_DB:db,LIVEKIT_API_SECRET:'fixture'},mobile,room:'native-room',user,ownerUid:'owner',
      host:user==='owner',type:'video',path:'/room-control',input:{...input,op,name:user,session:sessions[user]},
      json,disconnect:async()=>{},mediaToken:async()=>({})
    });
    await call('owner','join');
    await call('viewer','join');
    assert.equal((await call('viewer','roomMusic',{id:'morning'})).status,403);
    assert.equal((await call('owner','roomMusic',{id:'morning'},false)).status,403);
    assert.equal((await call('owner','roomMusic',{id:'bad'})).status,400);
    assert.equal((await call('owner','roomMusic',{id:'morning'})).status,200);
    assert.equal((await call('viewer','poll')).music.id,'morning');
    await call('owner','roomMusic',{id:null});
    assert.equal((await call('viewer','poll')).music,null);
    assert.equal(communityPath('/account-number',{op:'premiumGift'}),'/mobile-community/account-number');
    for(const op of ['premiumQuote','premiumComplete','premiumPrice','externalCreate'])
      assert.equal(communityPath('/account-number',{op}),'/account-number');
  }finally{sql.close();}
});

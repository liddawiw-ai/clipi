import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {guestShorts} from './guest-shorts.mjs';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('Pi guest catalog and playback expose only public eligible video, no mutations or official download',async()=>{
 const sql=new DatabaseSync(':memory:');
 const db={prepare(query){return {query,bind(...args){return {run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)}}}},batch(statements){for(const {query} of statements)sql.exec(query)}};
 await roomStore(db);
 const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
 const add=(i,owner,key)=>sql.prepare('INSERT INTO short_clip VALUES(?,?,?,?)').run(id(i),owner,'clip '+i,key);
 add(1,'pi:public','shorts/a.mp4');
 add(2,'pi:draft',null);
 add(3,'pi:photo','photos/photo');
 add(4,'pi:private','series-display/private.mp4');
 add(5,'pi:deleted','cloud/deleted');
 add(6,'pi:public','pi-display/available.mp4');
 add(7,'pi:hidden','shorts/hidden.mp4');
 add(8,'pi:frozen','shorts/frozen.mp4');
 sql.prepare("INSERT INTO case_action(case_id,action,target,clip,actor,created) VALUES(?,?,?,?,?,?)").run('hide','hide','pi:hidden',id(7),'admin',1);
 sql.exec("INSERT INTO account_freeze VALUES('pi:frozen',NULL,1)");
 sql.exec("INSERT INTO pi_account_deletion(uid,actor,token,number,reason) VALUES('pi:deleted','admin','token','2','test')"); 
 const bucket={head:async()=>({size:8}),get:async()=>({body:new Uint8Array([1,2,3,4,5,6,7,8])})};
 const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:db,SHORT_VIDEOS:bucket};
 const json=(body,status=200)=>Response.json(body,{status});
 const call=(path,method='GET')=>guestShorts(new Request('https://test.local'+path,{method}),env,json);
 const feed=await (await call('/guest/shorts')).json();
 assert.deepEqual(feed.clips,[{id:id(6),title:'clip 6'},{id:id(1),title:'clip 1'}]);
 for(const i of [2,3,4,5,7,8])assert.equal((await call('/guest/shorts/'+id(i))).status,404);
 assert.equal((await call('/guest/shorts/'+id(1))).status,200);
 const ranged=await guestShorts(new Request('https://test.local/guest/shorts/'+id(1),{headers:{Range:'bytes=0-7'}}),env,json);
 assert.equal(ranged.status,206);
 assert.equal(ranged.headers.get('Content-Range'),'bytes 0-7/8');
 assert.equal((await call('/guest/shorts/'+id(1)+'?download=1')).status,401);
 assert.equal((await call('/guest/shorts/'+id(1),'PUT')).status,401);
 assert.equal((await call('/guest/shorts?owner=private')).status,400);
 assert.equal((await call('/guest/shorts','POST')).status,401);
 for(const op of ['shortLike','shortComment','shortProfileFollow','shortPrepare','viewerZeroCatalog','shortSearch','shortHistory']){
  assert.equal((await worker.fetch(new Request('https://test.local/account-number',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op})}),env)).status,401);
 }
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM short_clip').get().n,8);
});

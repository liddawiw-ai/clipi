import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomStore} from './room-controls.mjs';
import {shortAccount} from './short-videos.mjs';
const clipId=i=>'11111111-2222-3333-4444-'+String(i).padStart(12,'0');
const viewer='pi:viewer';
async function setup(){
 const sql=new DatabaseSync(':memory:'),queries=[];
 const db={prepare(query){return {query,bind(...args){return {
   run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)};}};},
   batch(statements){for(const {query} of statements)sql.exec(query);}};
 const store=await roomStore(db),q=(query,...args)=>{queries.push(query);return store(query,...args);};
 const api=(input,uid=viewer,pi=true)=>shortAccount(q,uid,input,(body,status=200)=>({status,...body}),true,!pi,pi,true);
 const clip=(i,owner,objectKey='cloud/'+clipId(i))=>q('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)',clipId(i),owner,'Title '+i,objectKey).run();
 const follow=(owner,uid=viewer)=>q('INSERT OR IGNORE INTO short_follow(viewer,owner) VALUES(?,?)',uid,owner).run();
 const like=(i,kind=null,uid=viewer)=>kind?q('INSERT INTO short_reaction(clip,uid,kind) VALUES(?,?,?)',clipId(i),uid,kind).run():q('INSERT INTO short_like(clip,uid) VALUES(?,?)',clipId(i),uid).run();
 const list=(extra={},uid=viewer,pi=true)=>api({op:'shortList',mode:'forYou',personalize:true,...extra},uid,pi);
 return {sql,q,api,clip,follow,like,list,queries};
}
const ids=rows=>rows.map(x=>x.id);
test('For You interleaves positive-reaction and followed creators only inside each raw chronological window',async()=>{
 const t=await setup();try{
   const authors=['liked','discovery-a','followed','discovery-b'];
   for(let i=1;i<=65;i++)await t.clip(i,authors[i%4],i===64?'pi-display/'+clipId(i)+'/lease.mp4':undefined);
   await t.like(4,'love');await t.follow('followed');
   const raw=await t.list({personalize:false});t.queries.length=0;const page=await t.list();
   assert.equal(t.queries.length,1,'personalized startup is one D1 query');
   assert.match(t.queries[0],/WITH page AS MATERIALIZED/);assert.match(t.queries[0],/recent AS MATERIALIZED/);
   assert.equal(page.clips.length,30);assert.equal(raw.nextCursor,36);assert.equal(page.nextCursor,36);
   assert.deepEqual([...ids(page.clips)].sort(),[...ids(raw.clips)].sort());
   assert.deepEqual(page.clips.slice(0,3).map(x=>x.owner),['liked','followed','discovery-a']);
   const interested=x=>['liked','followed'].includes(x.owner);
   for(const group of [true,false])assert.deepEqual(ids(page.clips.filter(x=>interested(x)===group)),ids(raw.clips.filter(x=>interested(x)===group)));
   assert.notEqual(page.clips.at(-1).cursor,page.nextCursor);
   assert.ok(page.clips.every(x=>!('score' in x)&&!('interested' in x)&&!('preferences' in x)));
   const progressive=page.clips.find(x=>x.id===clipId(64));assert.equal(progressive.progressiveReady,1);
   await t.clip(66,'discovery-a');
   const second=await t.list({before:page.nextCursor});assert.equal(second.nextCursor,6);
   const third=await t.list({before:second.nextCursor});assert.equal(third.nextCursor,null);
   const all=[...ids(page.clips),...ids(second.clips),...ids(third.clips)];
   assert.equal(all.length,65);assert.equal(new Set(all).size,65);assert.equal(all.includes(clipId(66)),false);
   const following=await t.list({mode:'following'});
   assert.ok(following.clips.every(x=>x.owner==='followed'));assert.deepEqual(following.clips.map(x=>x.cursor),[...following.clips.map(x=>x.cursor)].sort((a,b)=>b-a));
   const noHistory=await t.list({},'pi:new');const optOut=await t.list({personalize:false});
   assert.deepEqual(ids(noHistory.clips),ids(optOut.clips));
   t.queries.length=0;const omitted=await t.api({op:'shortList',mode:'forYou'});
   assert.deepEqual(ids(omitted.clips),ids(optOut.clips));assert.equal(t.queries.some(q=>q.includes('recent AS MATERIALIZED')),false);
   const legacy=await t.api({op:'shortList'});assert.equal('nextCursor' in legacy,false);assert.deepEqual(ids(legacy.clips),ids(optOut.clips));
   const mobile=await t.list({},viewer,false);assert.equal(mobile.clips[0].progressiveReady,undefined);
 }finally{t.sql.close();}
});
test('explicit list and lookup gate hidden/moderated/blocked/deleted/frozen/suspended and malformed owners while retaining real legacy publishers',async()=>{
 const t=await setup();try{
   const authors=['unknown-yet-valid','blocked-out','blocked-in','viewer-hidden','moderated','deleted','suspended','frozen','expired','lifted','', ' padded ','x'.repeat(129),'legacy-linked','allowed-block-zero'];
   for(let i=1;i<=authors.length;i++){await t.clip(i,authors[i-1]);await t.follow(authors[i-1]);}
   await t.q('INSERT INTO direct_block(uid,peer,blocked) VALUES(?,?,1)',viewer,'blocked-out').run();
   await t.q('INSERT INTO direct_block(uid,peer,blocked) VALUES(?,?,1)','blocked-in',viewer).run();
   await t.q('INSERT INTO direct_block(uid,peer,blocked) VALUES(?,?,0)',viewer,'allowed-block-zero').run();
   await t.q('INSERT INTO short_hidden(viewer,clip) VALUES(?,?)',viewer,clipId(4)).run();
   await t.q("INSERT INTO case_action(case_id,action,target,clip,actor,created) VALUES('hide','hide','moderated',?,'staff',1)",clipId(5)).run();
   await t.q("INSERT INTO pi_account_deletion(uid,actor,token,number,reason) VALUES('deleted','staff','del-token','123','deleted')").run();
   await t.q("INSERT INTO case_action(case_id,action,target,actor,created) VALUES('suspend','suspend','suspended','staff',1)").run();
   await t.q("INSERT INTO account_freeze(target,expires,event_id) VALUES('frozen',NULL,1),('expired',1,2)").run();
   await t.q("INSERT INTO case_action(case_id,action,target,actor,created,lifted_by) VALUES('lift','suspend','lifted','staff',1,'staff')").run();
   await t.q('INSERT INTO clipi_pi_login_link(pi_uid,email_uid) VALUES(?,?)',viewer,'legacy-linked').run();
   const forYou=await t.list();assert.deepEqual([...ids(forYou.clips)].sort(),[1,9,10,14,15].map(clipId));
   const following=await t.list({mode:'following'});assert.deepEqual(ids(following.clips),[15,10,9,1].map(clipId));
   const lookup=(i,mode='forYou')=>t.api({op:'shortLookup',clip:clipId(i),mode,personalize:true});
   for(const i of [2,3,4,5,6,7,8,11,12,13])assert.equal((await lookup(i)).clip,null,'blocked '+i);
   assert.equal((await lookup(1)).clip.owner,'unknown-yet-valid');assert.equal((await lookup(14,'following')).clip,null);
   assert.equal((await t.api({op:'shortLookup',clip:clipId(2)})).clip.owner,'blocked-out','legacy lookup payload unchanged');
   assert.equal((await t.list({mode:'bad'})).status,400);assert.equal((await t.list({before:'36'})).status,400);assert.equal((await t.list({personalize:'false'})).status,400);
   assert.equal((await t.list({before:0})).status,400);assert.equal((await t.api({op:'shortLookup',mode:'bad',clip:clipId(1)})).status,400);
 }finally{t.sql.close();}
});
test('recent likes are bounded to 100 indexed rows, negative reactions do not signal interest, photos preserve existing opt-in',async()=>{
 const t=await setup();try{
   await t.clip(1,'stale-positive');await t.like(1);
   for(let i=2;i<=101;i++){await t.clip(i,'negative');await t.like(i,'angry');}
   await t.clip(102,'fresh-positive');await t.like(102,'love');
   for(let i=103;i<=132;i++)await t.clip(i,['stale-positive','negative','fresh-positive'][i%3]);
   await t.clip(133,'album-author','photos/test');await t.q('INSERT INTO short_album(clip,notes,count) VALUES(?,?,?)',clipId(133),'[]',2).run();
   const page=await t.list();assert.equal(page.clips.some(x=>x.id===clipId(133)),false);
   assert.deepEqual(page.clips.slice(0,2).map(x=>x.owner),['fresh-positive','fresh-positive']);
   const photos=await t.list({includePhotos:true,personalize:false});assert.equal(photos.clips[0].photoCount,2);
   const plan=t.sql.prepare('EXPLAIN QUERY PLAN SELECT clip FROM short_like WHERE uid=? ORDER BY rowid DESC LIMIT 100').all(viewer).map(x=>x.detail).join(' ');
   assert.match(plan,/short_like_by_viewer/);assert.doesNotMatch(plan,/TEMP B-TREE/);
 }finally{t.sql.close();}
});

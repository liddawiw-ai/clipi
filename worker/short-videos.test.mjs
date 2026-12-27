import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {checkShortVideo} from '../pi-web/short-upload-limits.mjs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomStore} from './room-controls.mjs';
import {readWallet} from './diamond-wallet.mjs';
import {shortAccount,receiveShort,serveShort,deleteShort} from './short-videos.mjs';

test('video uploads, playback ranges, likes, comments and non-cash gifts',async()=>{
  const sql=new DatabaseSync(':memory:');
  const db={prepare(query){return {query,bind(...args){return {
    run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)
  };}};},batch(statements){for(const {query} of statements)sql.exec(query);}};
  const q=await roomStore(db),json=(body,status=200)=>({status,...body});
  const api=(uid,op,extras,configured=true)=>shortAccount(q,uid,{op,...extras},json,configured);
  assert.equal((await api('owner','shortPrepare',{},false)).status,503);
  assert.equal((await api('owner','shortPrepare',{overlay:'x'.repeat(161)})).status,400);
  assert.equal((await api('owner','shortPrepare',{allowDownload:'false'})).status,400);
  const {id}=await api('owner','shortPrepare',{title:'مقطعي',overlay:'نص الاختبار',allowDownload:false});
  assert.equal((await api('other','shortList',{})).clips.length,0);
  const bytes=await readFile(new URL('./fixtures/short-180s.mp4',import.meta.url));
  const objects=new Map(),bucket={
    put:async(k,v)=>objects.set(k,v),delete:async k=>objects.delete(k),head:async k=>({size:objects.get(k).length}),
    get:async(k,{range}={})=>({body:range?objects.get(k).slice(range.offset,range.offset+range.length):objects.get(k)})
  };
  const upload=(uid,data=bytes)=>receiveShort(new Request('https://test.local/',{method:'PUT',headers:{'Content-Length':String(data.length)},body:data}),bucket,q,uid,id,json);
  assert.equal((await upload('other')).status,404);
  assert.equal((await upload('owner',new Uint8Array(16))).status,415);
  const overLimit = await readFile(new URL('./fixtures/short-over-180s.mp4',import.meta.url));
  assert.equal((await upload('owner',overLimit)).status,422);
  assert.equal(objects.size,0);
  assert.equal((await upload('owner')).id,id);
  await upload('owner');assert.equal(objects.size,1);
  assert.equal((await api('other','shortList',{})).clips[0].id,id);
  const adaptive=op=>shortAccount(q,'pi:viewer',{op,clip:id},json,true,false,true,true);
  assert.equal((await adaptive('shortList')).clips[0].streamReady,0);
  await q("INSERT INTO short_stream(clip,video,state) VALUES(?,?,'ready')",id,'f'.repeat(32)).run();
  assert.equal((await adaptive('shortList')).clips[0].streamReady,1);
  assert.equal((await adaptive('shortLookup')).clip.streamReady,1);
  assert.equal((await api('other','shortList',{})).clips[0].streamReady,undefined);
  assert.equal((await api('other','shortList',{})).clips[0].allowDownload,false);
  assert.equal((await api('other','shortDownloadPolicy',{clip:id,allowDownload:true})).status,403);
  for(const method of ['GET','HEAD']){
    assert.equal((await serveShort(new Request('https://test.local/?download=1',{method}),bucket,q,id,json)).status,403);
  }
  assert.equal((await api('owner','shortDownloadPolicy',{clip:id,allowDownload:true})).allowDownload,true);
  const allowed=await serveShort(new Request('https://test.local/?download=1',{headers:{Range:'bytes=4-7'}}),bucket,q,id,json);
  assert.equal(allowed.status,206);
  assert.match(allowed.headers.get('Content-Disposition'),/^attachment;/);
  assert.equal(await allowed.text(),'ftyp');
  const range=await serveShort(new Request('https://test.local/',{headers:{Range:'bytes=4-7'}}),bucket,q,id,json);
  assert.equal(range.status,206);assert.equal(await range.text(),'ftyp');
  const invalid=await serveShort(new Request('https://test.local/',{headers:{Range:'bytes='+bytes.length+'-'}}),bucket,q,id,json);
  assert.equal(invalid.status,416);
  const clip={clip:id};
  for(let n=0;n<3;n++)assert.equal((await api('viewer','shortLike',{...clip,liked:true})).likes,1);
  assert.deepEqual(await api('viewer','shortLike',{...clip,liked:true,likeOnly:true}),{status:200,likes:1,liked:true});
  const state=await api('viewer2','shortState',clip);
  assert.equal(state.overlay,'نص الاختبار');
  assert.equal(state.likes,1);assert.equal(state.liked,false);assert.equal(state.commentCount,0);assert.equal(state.owner,'owner');
  assert.equal((await api('viewer','shortLike',{...clip,liked:false})).likes,0);
  const comment={...clip,nonce:crypto.randomUUID(),body:'أهلًا'};
  for(let n=0;n<2;n++)assert.equal((await api('viewer','shortComment',comment)).comments.length,1);
  const root=(await api('viewer','shortComments',clip)).comments[0].id;
  const reply={...clip,body:'رد',nonce:crypto.randomUUID(),parent:root,profile:{name:'وليد',avatar:'و'}};
  for(let i=0;i<2;i++){
    const posted=await api('author','shortComment',reply);
    assert.equal(posted.count,2);assert.equal(posted.comments[0].name,'وليد');assert.ok(posted.comments[0].created);
  }
  assert.equal((await api('viewer','shortComments',clip)).comments[0].replyCount,1);
  const heart={...clip,commentId:root,liked:true};
  for(let i=0;i<2;i++)assert.equal((await api('owner','shortCommentLike',heart)).likes,1);
  assert.equal((await api('viewer','shortComments',clip)).comments[0].creatorLiked,1);
  assert.equal((await api('viewer','shortCommentLike',{...heart,clip:'dunes'})).status,404);
  assert.equal((await api('viewer','shortComment',{...reply,clip:'dunes'})).status,404);
  await api('viewer','shortFollow',{...clip,following:true});
  assert.equal((await api('viewer','shortState',clip)).following,true);
  assert.equal((await api('other','shortState',clip)).following,false);
  const asset={...clip,body:'',media:'heart',nonce:crypto.randomUUID()};
  assert.equal((await api('viewer','shortComment',asset)).comments[0].media,'heart');
  assert.equal((await api('viewer','shortComment',{...asset,media:'invalid'})).status,400);
  await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)','p','viewer',90000,'tx').run();
  const gift={...clip,nonce:crypto.randomUUID(),gift:'أسد كليبي الملتهب'};
  assert.equal((await api('viewer','shortGift',{...gift,gift:'وردة حمراء'})).status,400);
  for(let n=0;n<2;n++)assert.equal((await api('viewer','shortGift',gift)).status,200);
  assert.equal((await readWallet(q,'viewer')).diamonds,20000);
  const owner=await readWallet(q,'owner');assert.equal(owner.earningsUnits,0);assert.equal(owner.collected,0);assert.equal(owner.rewardPi,0);
  assert.equal((await api('viewer','shortGift',{...gift,nonce:crypto.randomUUID(),gift:'كورفيت حمراء مشتعلة'})).status,409);
  assert.equal((await readWallet(q,'viewer')).diamonds,20000);
  const batch={...clip,nonce:crypto.randomUUID(),gift:'وردة الحب',quantity:4};
  assert.equal((await api('viewer','shortGift',{...batch,quantity:3})).status,400);
  for(let n=0;n<2;n++)assert.equal((await api('viewer','shortGift',batch)).status,200);
  assert.equal((await api('viewer','shortGift',{...batch,quantity:2})).status,409);
  assert.equal((await readWallet(q,'viewer')).diamonds,19960);
  const remove=(uid,target,storage=bucket)=>deleteShort(q,uid,target,json,storage);
  assert.equal((await remove('viewer',id)).status,403);
  assert.equal((await remove('owner','palace')).status,403);
  assert.equal((await remove('owner',id,{delete:async()=>{throw Error('storage offline');}})).status,503);
  assert.equal((await api('owner','shortLookup',clip)).clip.owner,'owner');
  assert.equal((await serveShort(new Request('https://test.local/'),bucket,q,id,json)).headers.get('cache-control'),'private, no-store');
  assert.equal((await remove('owner',id)).deleted,true);
  assert.equal((await remove('owner',id)).deleted,true);
  assert.equal(objects.size,0);
  assert.equal((await serveShort(new Request('https://test.local/'),bucket,q,id,json)).status,404);
  assert.equal((await api('owner','shortLookup',clip)).clip,null);
  assert.equal((await api('viewer','shortList',{})).clips.length,0);
  assert.equal((await api('viewer','shortState',clip)).status,404);
  for(const table of ['short_comment','short_comment_meta','short_comment_heart','short_like','short_overlay']){
    assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,0);
  }
  assert.equal((await readWallet(q,'viewer')).diamonds,19960);
});

test('three-minute fragmented MP4 may start after timestamp zero', async () => {
  const video = await readFile(new URL('./fixtures/short-fragmented-180s.mp4', import.meta.url));
  assert.equal(await checkShortVideo(video), null);
});

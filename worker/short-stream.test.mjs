import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {shortStreamSchema,syncShortStream,shortStreamPlayback} from './short-stream.mjs';

test('backfill and future uploads share a single signed Stream copy and respect catalog visibility',async()=>{
  const first='01234567-1234-1234-1234-123456789012';
  const next='11234567-1234-1234-1234-123456789012';
  const photos='21234567-1234-1234-1234-123456789012';
  const db=new DatabaseSync(':memory:');
  try{
    db.exec('CREATE TABLE short_clip(id TEXT PRIMARY KEY,object_key TEXT,hide INTEGER NOT NULL DEFAULT 0)');
    db.exec('CREATE VIEW visible_short_clips AS SELECT rowid,* FROM short_clip WHERE hide=0 AND object_key IS NOT NULL');
    for(const sql of shortStreamSchema)db.exec(sql);
    const q=(sql,...args)=>{
      const statement=db.prepare(sql);
      return {run:()=>({meta:statement.run(...args)}),first:()=>statement.get(...args),all:()=>({results:statement.all(...args)})};
    };
    const register=(id,key)=>q('INSERT INTO short_clip(id,object_key) VALUES (?,?)',id,key).run();
    const uploaded=[],deleted=[];
    let encoded=false;
    const host='customer-test.cloudflarestream.com';
    const stream={
      async upload(url,opts){
        assert.match(url,/^https:\/\/clipi-mainnet\.liddawiw\.workers\.dev\/shorts\/media\//);
        assert.equal(opts.requireSignedURLs,true);
        assert.ok([first,next].includes(opts.creator));
        uploaded.push(opts.creator);
        return {id:String(uploaded.length).repeat(32)};
      },
      video(id){return {
        async details(){return {readyToStream:encoded,hlsPlaybackUrl:'https://'+host+'/'+id+'/manifest/video.m3u8'};},
        async generateToken(){return 'signed-token';},
        async delete(){deleted.push(id);}
      };},
      videos:{async list(){return [];}}
    };
    register(first,'cloud/first');register(photos,'photos/album');
    const now=1000000;
    await syncShortStream(q,stream,now);
    await syncShortStream(q,stream,now);
    assert.deepEqual(uploaded,[first]);
    assert.equal(await shortStreamPlayback(q,stream,first),null);
    encoded=true;
    register(next,'cloud/next');
    await syncShortStream(q,stream,now+60);
    assert.deepEqual(uploaded,[first,next]);
    const playback=await shortStreamPlayback(q,stream,first);
    assert.equal(playback.status,302);
    assert.equal(playback.headers.get('Location'),'https://'+host+'/signed-token/manifest/video.m3u8');
    q('UPDATE short_clip SET hide=1 WHERE id=?',first).run();
    assert.equal(await shortStreamPlayback(q,stream,first),null);
    q('DELETE FROM short_clip WHERE id=?',first).run();
    await syncShortStream(q,stream,now+120);
    assert.deepEqual(deleted,['1'.repeat(32)]);
    assert.equal(await shortStreamPlayback(q,stream,photos),null);
  }finally{db.close();}
});

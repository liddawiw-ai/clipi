import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {starterMusic} from '../pi-web/music-starters.mjs';
import {readMusic} from '../pi-web/music-input.mjs';
import {musicSchema,musicList,putMusic} from './music-library.mjs';
import {appOwnerSchema} from './app-owners.mjs';

test('the music catalogue accepts real audio and restricts public uploads to the owner',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(musicSchema);db.exec(appOwnerSchema);
  const q=(sql,...args)=>({all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)});
  const wav=starterMusic(1),id=crypto.randomUUID();
  const make=(body)=>new Request('https://clipi.local/music-library/audio/'+id,{method:'PUT',body,headers:{'X-Music-Title':encodeURIComponent('مقطعي'),'Content-Length':body.length}});
  let saves=0;
  const env={CLIPI_OWNER_UID:'owner',CLIP_MEDIA:{getByName:key=>{
    assert.equal(key,'music/'+id);
    return {fetch:async(url,init)=>{
      assert.ok(url.endsWith('/music'));
      const media=await readMusic(new Request(url,{...init,duplex:'half'}));
      assert.equal(media.type,'audio/wav');assert.deepEqual(Buffer.from(media.bytes),wav);saves++;
      return new Response(null,{status:204});
    }};
  }}};
  const json=(body,status=200)=>({body,status});
  assert.equal((await putMusic(make(wav),q,'viewer',env,id,json)).status,403);
  assert.equal(saves,0);
  assert.equal((await putMusic(make(wav),q,'owner',env,id,json)).status,200);
  assert.equal((await musicList(q,'owner',env,json)).body.owner,true);
  const list=(await musicList(q,'viewer',env,json)).body;
  assert.deepEqual(list.tracks.map(track=>({...track})),[{id,title:'مقطعي'}]);assert.equal(list.owner,false);
  assert.equal(await readMusic(make(Buffer.alloc(100))),null);
  db.close();
});

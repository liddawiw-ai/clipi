import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {serveShort,shortAccount} from './short-videos.mjs';

const piId='11111111-2222-3333-4444-555555555555';
const oldId='11111111-2222-3333-4444-555555555556';
const key='pi-display/'+piId+'/11111111-2222-3333-4444-555555555557.mp4';
const oldKey='shorts/legacy-faststart.mp4';
const poster=key.replace(/\.mp4$/,'.jpg');
function atom(type,payload=Buffer.alloc(0)){
  const head=Buffer.alloc(8);head.writeUInt32BE(8+payload.length);head.write(type,4,'ascii');
  return Buffer.concat([head,payload]);
}
// Already fast-start, like the existing private Pi FFmpeg processor output.
const video=Buffer.concat([atom('ftyp',Buffer.from('isom')),atom('moov'),atom('mdat',Buffer.alloc(64000,0xab))]);
const photo=Buffer.from([0xff,0xd8,0xff,0xd9]);
function setup(){
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE short_clip(id TEXT PRIMARY KEY,owner TEXT,title TEXT,object_key TEXT,hidden INTEGER DEFAULT 0);
    CREATE VIEW visible_short_clips AS SELECT rowid,* FROM short_clip WHERE hidden=0 AND object_key IS NOT NULL;
    CREATE TABLE short_stream(clip TEXT PRIMARY KEY,state TEXT);
    CREATE TABLE short_download_policy(clip TEXT PRIMARY KEY,allow_download INTEGER);
    CREATE TABLE short_visit(clip TEXT,uid TEXT,visit TEXT,finished INTEGER,PRIMARY KEY(clip,uid,visit));
    CREATE TABLE short_hidden(viewer TEXT,clip TEXT)`);
  db.prepare('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)').run(piId,'pi:owner','Pi',key);
  db.prepare('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)').run(oldId,'pi:owner','Legacy',oldKey);
  db.prepare("INSERT INTO short_stream VALUES(?,'ready')").run(oldId);
  db.prepare('INSERT INTO short_visit VALUES(?,?,?,?)').run(piId,'pi:old','historical-view',1);
  const queries=[];
  const q=(sql,...args)=>{
    queries.push(sql);
    const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})};
  };
  const objects=new Map([[key,video],[oldKey,video],[poster,photo]]),calls=[];
  const bucket={
    async head(k){calls.push(['head',k]);const bytes=objects.get(k);return bytes?{size:bytes.length,etag:k+'-etag'}:null;},
    async get(k,{range}={}){
      calls.push(['get',k,range]);const bytes=objects.get(k);if(!bytes)return null;
      let offset=0,length=bytes.length;
      if(range){
        if(range.suffix!==undefined)offset=Math.max(0,bytes.length-range.suffix);
        else offset=range.offset??0;
        if(offset>=bytes.length)throw Error('Unsatisfiable range (10039)');
        length=Math.min(range.length??(bytes.length-offset),bytes.length-offset);
      }
      return {size:bytes.length,etag:k+'-etag',body:bytes.subarray(offset,offset+length),...(range?{range:{offset,length}}:{})};
    }
  };
  const json=(data,status=200)=>Response.json(data,{status});
  const play=(id=piId,range,method='GET',query='')=>serveShort(
    new Request('https://clipi.local/shorts/media/'+id+query,{method,headers:range?{Range:range}:{}}),
    bucket,q,id,json,null,bucket);
  return {db,q,queries,bucket,objects,calls,play,json};
}

test('trusted Pi display media cold and repeated startup use one R2 get with no HEAD or metadata probe',async()=>{
  const t=setup();try{
    const direct=await t.play();
    assert.equal(direct.status,200);assert.equal(direct.headers.get('Cache-Control'),'private, no-store');
    assert.equal(direct.headers.get('Accept-Ranges'),'bytes');assert.equal(direct.headers.get('Content-Length'),String(video.length));
    assert.deepEqual(Buffer.from(await direct.arrayBuffer()),video);
    assert.deepEqual(t.calls,[['get',key,undefined]]);
    assert.equal(t.queries.filter(sql=>sql.includes('visible_short_clips')).length,1);
    t.calls.length=0;
    const probe=await t.play(piId,'bytes=0-1');
    assert.equal(probe.status,206);assert.equal(probe.headers.get('Content-Range'),'bytes 0-1/'+video.length);
    assert.equal(probe.headers.get('Content-Length'),'2');assert.deepEqual(Buffer.from(await probe.arrayBuffer()),video.subarray(0,2));
    assert.deepEqual(t.calls,[['get',key,{offset:0,length:2}]]);
    t.calls.length=0;
    const legacy=await t.play(oldId);
    assert.deepEqual(Buffer.from(await legacy.arrayBuffer()),video);
    assert.deepEqual(t.calls.map(c=>c[0]),['head','get','get'],'legacy keeps metadata repair');
    t.calls.length=0;
    const warm=await t.play(oldId);
    assert.deepEqual(Buffer.from(await warm.arrayBuffer()),video);
    assert.deepEqual(t.calls.map(c=>c[0]),['head','get'],'legacy warm layout remains cached');
  }finally{t.db.close();}
});

test('Pi progressive byte ranges, HEAD, overflow/invalid ranges and 416 preserve exact HTTP semantics',async()=>{
  const t=setup();try{
    for(const [value,start,end] of [['bytes=8-',8,video.length-1],['bytes=-10',video.length-10,video.length-1],
      ['bytes=16-999999',16,video.length-1],['bytes=-999999',0,video.length-1],['bytes=0-9007199254740992',0,video.length-1]]){
      const response=await t.play(piId,value);
      assert.equal(response.status,206,value);
      assert.equal(response.headers.get('Content-Range'),`bytes ${start}-${end}/${video.length}`,value);
      assert.equal(response.headers.get('Content-Length'),String(end-start+1),value);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),video.subarray(start,end+1),value);
    }
    t.calls.length=0;
    const head=await t.play(piId,'bytes=0-1','HEAD');
    assert.equal(head.status,206);assert.equal(head.body,null);assert.deepEqual(t.calls,[['head',key]]);
    for(const value of ['bytes=9-2','bytes=-0','bytes=-','bytes=0-1,4-7','bytes='+video.length+'-','bytes=9007199254740992-']){
      const response=await t.play(piId,value);
      assert.equal(response.status,416,value);assert.equal(response.headers.get('Content-Range'),'bytes */'+video.length);
      assert.equal(response.headers.get('Cache-Control'),'private, no-store');
      assert.equal(await response.text(),'');
    }
  }finally{t.db.close();}
});

test('visibility still gates every Pi media request, posters stay separate, and direct format is Pi-only provenance',async()=>{
  const t=setup();try{
    const api=(op,piNumbers=true,extra={})=>shortAccount(t.q,'pi:viewer',{op,clip:piId,owner:'pi:owner',...extra},
      t.json,true,!piNumbers,piNumbers,true).then(r=>r.json());
    const byId=(items,id)=>items.find(item=>item.id===id);
    for(const op of ['shortList','shortProfileList']){
      const clips=(await api(op)).clips;
      assert.equal(byId(clips,piId).progressiveReady,1);
      assert.equal(byId(clips,piId).views,1);assert.equal(byId(clips,oldId).views,0);
      assert.equal(byId((await api(op,false)).clips,piId).views,1);
      assert.equal(byId(clips,oldId).progressiveReady,0);
      assert.equal(byId(clips,oldId).streamReady,1);
      assert.equal(byId((await api(op,false)).clips,piId).progressiveReady,undefined);
    }
    assert.equal((await api('shortLookup')).clip.progressiveReady,1);
    assert.equal((await api('shortLookup',false)).clip.progressiveReady,undefined);
    assert.equal((await api('shortRandom',true,{exclude:oldId})).clip.progressiveReady,1);
    const image=await t.play(piId,undefined,'GET','?poster=1');
    assert.deepEqual(Buffer.from(await image.arrayBuffer()),photo);
    assert.equal(image.headers.get('Content-Type'),'image/jpeg');
    assert.equal(image.headers.get('Cache-Control'),'private, no-store');
    t.calls.length=0;t.db.prepare('UPDATE short_clip SET hidden=1 WHERE id=?').run(piId);
    assert.equal((await t.play()).status,404);assert.equal((await t.play(piId,'bytes=0-1')).status,404);
    assert.equal((await t.play(piId,undefined,'GET','?poster=1')).status,404);
    assert.deepEqual(t.calls,[]);
    t.db.prepare('UPDATE short_clip SET hidden=0 WHERE id=?').run(piId);
    t.objects.delete(key);
    assert.equal((await t.play()).status,404);
    t.calls.length=0;t.db.prepare('DELETE FROM short_clip WHERE id=?').run(piId);
    assert.equal((await t.play()).status,404);assert.deepEqual(t.calls,[]);
  }finally{t.db.close();}
});

test('protected Pi progressive video blocks official GET, HEAD and ranges while watch and poster work',async()=>{
  const t=setup();try{
    assert.equal((await t.play(piId,undefined,'HEAD','?download=1')).headers.get('Content-Disposition'), 'attachment; filename="Clipi-'+piId+'.mp4"');
    t.db.prepare('INSERT INTO short_download_policy VALUES(?,0)').run(piId);
    for(const [method,range] of [['GET',undefined],['HEAD',undefined],['GET','bytes=0-7']]){
      t.calls.length=0;
      const forbidden=await t.play(piId,range,method,'?download=1');
      assert.equal(forbidden.status,403);
      assert.equal(forbidden.headers.get('Cache-Control'),'no-store');
      assert.deepEqual(t.calls,[]);
    }
    assert.equal((await t.play(piId,'bytes=0-7')).status,206);
    assert.equal((await t.play(piId,undefined,'GET','?poster=1')).status,200);
    assert.equal((await t.play(oldId,undefined,'HEAD','?download=1')).status,200);
    t.db.prepare('UPDATE short_download_policy SET allow_download=1 WHERE clip=?').run(piId);
    assert.equal((await t.play(piId,'bytes=0-7','GET','?download=1')).status,206);
  }finally{t.db.close();}
});

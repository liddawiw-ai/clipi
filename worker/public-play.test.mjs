import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {publicPlay} from './public-play.mjs';
import {profileTables} from './profile-tables.mjs';
import {roomStore} from './room-controls.mjs';

test('public guest shares Pi tables and public media without account or wallet access',async()=>{
  const sql=new DatabaseSync(':memory:');
  const db={prepare(query){return {query,bind(...args){
    const stmt=sql.prepare(query);
    return {run:()=>({meta:stmt.run(...args)}),first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})};
  }};},async batch(items){return items.map(item=>sql.exec(item.query));}};
  const env={PI_GIFTS_DB:db},origin='https://clipi.test';
  const json=(data,status=200)=>Response.json(data,{status});
  const call=(path,body,cookie='',site=origin)=>publicPlay(new Request(origin+path,{method:'POST',
    headers:{origin:site,cookie},body:JSON.stringify(body)}),env,path,json);
  const session=await call('/play-api/session',{});
  const cookie=session.headers.get('Set-Cookie').split(';')[0];
  assert.equal((await session.json()).uid,(await (await call('/play-api/session',{},cookie)).json()).uid);
  assert.equal((await call('/play-api/table',{op:'tableMatch',kind:'pool'})).status,401);
  assert.equal((await call('/play-api/table',{op:'tableMatch',kind:'pool'},cookie,'https://elsewhere.test')).status,403);
  assert.equal((await call('/play-api/table',{op:'tableBuyCosmetic'},cookie)).status,403);
  const q=await roomStore(db);
  for(const [kind,count] of [['pool',2],['ludo',2],['jackaroo',4]]){
    const guest=(op,extras={})=>call('/play-api/table',{op,kind,count,...extras},cookie).then(r=>r.json());
    const lobby=(await guest('tableMatch')).table;
    for(let i=1;i<count;i++)await profileTables(q,'pi:tester'+i,{kind,op:'tableMatch',count,name:'Pi player'},json);
    const game=(await guest('tableList')).table;
    assert.equal(game.code,lobby.code);
    assert.equal(game.phase,'playing');
    if(kind==='pool'){
      const move=(await guest('tableMove',{code:game.code,rev:game.rev,action:{type:'shot',angle:-Math.PI/2,power:90}})).table;
      const peer=await (await profileTables(q,'pi:tester1',{op:'tableList',kind},json)).json();
      assert.equal(peer.table.rev,move.rev);assert.ok(peer.table.game.note);
    }
  }
  sql.exec("INSERT INTO short_clip VALUES ('published','owner','Clip','key'),('draft','owner','Draft',NULL)");
  const clips=await publicPlay(new Request(origin+'/play-api/clips'),env,'/play-api/clips',json);
  assert.deepEqual(await clips.json(),{clips:[{id:'published',title:'Clip'}]});
  sql.close();
});

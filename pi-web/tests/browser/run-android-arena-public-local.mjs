// Local-only integration of Android SOLELY registered-player matchmaking.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {arenaSchema} from '../../../worker/clipi-android-arena.mjs';
const {Miniflare}=await import(process.env.ARENA_MINIFLARE_MODULE||'miniflare');
const require=createRequire(new URL('../../package.json',import.meta.url)),{build}=require(process.env.ARENA_ESBUILD_MODULE||'esbuild');
const script=(await build({stdin:{resolveDir:new URL('../../../',import.meta.url).pathname,loader:'js',contents:`
import {arenaSocketRoute,arenaEnabled,arenaLeaderboard,ClipiAndroidArena} from './worker/clipi-android-arena.mjs';
import {standaloneArenaAccount} from './worker/android-arena-public.mjs';
import {arenaProfileOperation,arenaSelection,arenaInvitationInbox,dismissArenaInvitation} from './worker/android-arena-profile.mjs';
export {ClipiAndroidArena};
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path.startsWith('/android-arena/socket/'))return arenaSocketRoute(request,env);
 const uid=request.headers.get('X-fixture-uid'),input=await request.json();
 // These identities stand in for successful Firebase/App Check in fixture only.
 const q=(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args);
 return standaloneArenaAccount({q,env,uid,input,verified:uid==='phone-a'||uid==='phone-b',mobile:true,arenaEnabled,arenaLeaderboard,arenaProfileOperation,arenaSelection,arenaInvitationInbox,dismissArenaInvitation,geometryVersion:2});
}};
`},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'})).outputFiles[0].text;
const mf=new Miniflare({modules:true,script,compatibilityDate:'2025-10-01',durableObjects:{CLIPI_ANDROID_ARENA:{className:'ClipiAndroidArena',useSQLite:true}},bindings:{PI_GIFTS_NETWORK:'mainnet',CLIPI_ANDROID_ARENA_ENABLED:'1',CLIPI_OWNER_UID:'phone-a'},d1Databases:{PI_GIFTS_DB:'android-arena-public-fixture'}});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async(fn,timeout=15000)=>{const started=Date.now();while(!fn()){if(Date.now()-started>timeout)throw Error('Timed out');await delay(25);}};
const origin='http://clipi.local',gameOrigin='https://clipi-arcade.androidplatform.net';
const visits={'phone-a':crypto.randomUUID(),'phone-b':crypto.randomUUID(),'pi:other':crypto.randomUUID()};
const clients=[];
try{
 const db=await mf.getD1Database('PI_GIFTS_DB');
 for(const sql of [...arenaSchema,'CREATE TABLE registration_access(uid PRIMARY KEY)','CREATE TABLE support_case(uid,kind)','CREATE TABLE direct_block(uid,peer,blocked)','CREATE TABLE short_profile(uid PRIMARY KEY,name)','CREATE TABLE clipi_app_owner(uid PRIMARY KEY)','CREATE TABLE case_action(target,action,lifted_by)','CREATE TABLE account_freeze(target,expires)','CREATE TABLE pi_account_deletion(uid PRIMARY KEY)'])await db.prepare(sql).run();
 for(const uid of Object.keys(visits)){await db.prepare('INSERT INTO registration_access VALUES(?)').bind(uid).run();await db.prepare('INSERT INTO short_profile VALUES(?,?)').bind(uid,'User '+uid.slice(-1)).run();}
 async function request(uid,op,body={}){return mf.dispatchFetch(origin+'/fixture',{method:'POST',headers:{'Content-Type':'application/json','X-fixture-uid':uid},body:JSON.stringify({op,accountUid:uid,visit:visits[uid],...body})});}
 const join=uid=>request(uid,'androidArenaPublicQueue',{action:'join'});
 assert.equal((await join('pi:other')).status,403);
 assert.equal((await (await join('phone-a')).json()).status,'waiting');
 const matched=await (await join('phone-b')).json();assert.equal(matched.status,'matched');
 const matchA=await (await request('phone-a','androidArenaPublicQueue',{action:'poll'})).json();assert.deepEqual(matchA,matched);
 assert.match(matched.room,/^android-arena-public-/);
 async function connect(uid){
  const response=await request(uid,'androidArenaPublicTicket',{room:matched.room,geometryVersion:2});
  assert.equal(response.status,200,await response.clone().text());const {ticket,round}=await response.json();
  const headers={Upgrade:'websocket',Origin:gameOrigin,'Sec-WebSocket-Protocol':'clipi-arena.v2, clipi-arena-ticket.'+ticket};
  const res=await mf.dispatchFetch(origin+'/android-arena/socket/'+matched.room,{headers});assert.equal(res.status,101);
  const c={ws:res.webSocket,round,state:null,you:null};clients.push(c);c.ws.accept();
  c.ws.addEventListener('message',event=>{const d=JSON.parse(event.data);if(d.kind==='hello')c.you=d.you;if(d.kind==='state')c.state=d.state;});
  await wait(()=>c.you&&c.state);
  assert.equal((await mf.dispatchFetch(origin+'/android-arena/socket/'+matched.room,{headers})).status,401,'one use ticket');
  return c;
 }
 const a=await connect('phone-a');await delay(1200);assert.equal(a.state.status,'lobby');
 const b=await connect('phone-b');
 await wait(()=>a.state.status==='running'&&b.state.status==='running');
 assert.equal(a.state.players.length,2);assert.equal(b.state.players.length,2);
 assert.ok(!JSON.stringify(a.state).includes('phone-a'));
 b.ws.send(JSON.stringify({round:b.round,op:'leave'}));await wait(()=>a.state.status==='finished');
 assert.equal(a.state.winner,a.you);
 const wins=(await db.prepare('SELECT uid FROM android_arena_wins').all()).results;
 assert.deepEqual(wins,[{uid:'phone-a'}]);assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM android_arena_match').first()).n,2);
 console.log('PASS Android standalone local DO: solo waiting, two distinct registered identities, one-use socket ticket, automatic round start, winner and profile persisted');
}finally{for(const c of clients)c.ws.close();await mf.dispose();}

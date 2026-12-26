import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {arenaSchema,arenaLeaderboard,arenaSummary,arenaEnabled,arenaSocketRoute,roomArenaOperation,weekStart,ClipiAndroidArena} from './clipi-android-arena.mjs';
import {validAndroidArcadeSession} from './android-arcade-progress.mjs';
import {communityPath} from './community-path.mjs';
const visit='11111111-1111-4111-8111-111111111111';
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const sql of [...arenaSchema,'CREATE TABLE registration_access(uid PRIMARY KEY)','CREATE TABLE support_case(uid,kind)','CREATE TABLE case_action(target,action,lifted_by)','CREATE TABLE account_freeze(target,expires)','CREATE TABLE direct_block(uid,peer,blocked)','CREATE TABLE room_member(room,uid,visit,name,seen,banned,PRIMARY KEY(room,uid))'])db.exec(sql);
 const time=Date.now(),now=Math.floor(time/1000);
 for(const uid of ['phone-host','phone-guest','pi:fake']){
   db.prepare('INSERT INTO registration_access VALUES(?)').run(uid);
   db.prepare('INSERT INTO room_member VALUES(?,?,?,?,?,0)').run('room',uid,visit,uid,now);
 }
 const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>db.prepare(sql).run(...args)});
 return {db,q,time,now};
}
test('Android Arena flags, ticket-only local WebView origin, room host and attestation gates',async t=>{
 const {q,db,now}=setup(t);let calls=[];
 const env={PI_GIFTS_NETWORK:'mainnet',CLIPI_ANDROID_ARENA_ENABLED:'1',CLIPI_ANDROID_ARENA:{idFromName:room=>room,get:room=>({fetch:async(url,init)=>{calls.push([room,url,init?.body]);return Response.json({ticket:'fixture'})}})}};
 const data={env,q,input:{op:'androidArenaTicket',create:true,session:visit,geometryVersion:2},room:'room',user:'phone-host',ownerUid:'phone-host',host:true,type:'audio',member:{visit,seen:now,banned:0,name:'Host'},mobile:true,attested:true,now};
 assert.equal(arenaEnabled(env),true);assert.equal(arenaEnabled({...env,CLIPI_ANDROID_ARENA_ENABLED:'0'}),false);
 for(const bad of [{mobile:false},{attested:false},{user:'pi:fake'},{ownerUid:'pi:fake'},{host:false},{member:{...data.member,banned:1}},{member:{...data.member,visit:'other'}}])assert.equal((await roomArenaOperation({...data,...bad})).status,403);
 assert.equal(calls.length,0);
 assert.equal((await roomArenaOperation(data)).status,200);assert.equal(JSON.parse(calls[0][2]).uid,'phone-host');
 db.exec("INSERT INTO direct_block VALUES('phone-host','phone-guest',1)");
 assert.equal((await roomArenaOperation({...data,user:'phone-guest',host:false,input:{...data.input,create:false}})).status,403);
 const ws=(origin,protocol='clipi-arena.v2, clipi-arena-ticket.'+visit)=>new Request('https://example.org/android-arena/socket/room',{headers:{Upgrade:'websocket',Origin:origin,'Sec-WebSocket-Protocol':protocol}});
 for(const origin of ['https://example.org','https://clipi5129.pinet.com','null','https://evil.test'])assert.equal((await arenaSocketRoute(ws(origin),env)).status,403);
 assert.equal((await arenaSocketRoute(ws('https://clipi-arcade.androidplatform.net','clipi-arena.v2'),env)).status,401);
 assert.equal((await arenaSocketRoute(ws('https://clipi-arcade.androidplatform.net'),env)).status,200);
 assert.equal(calls.length,2);
 assert.equal(communityPath('/room-control',{op:'androidArenaTicket'}),'/mobile-community/room-control');
 assert.equal(communityPath('/room-control',{op:'arenaTicket'}),'/room-control');
});
test('Leaderboard refuses Pi and deleted accounts; native auth time rejects revoked tokens',async t=>{
 const {db,q,time}=setup(t);db.prepare('INSERT INTO android_arena_wins VALUES(?,?,?,?)').run('first','phone-host','Host',time);
 db.prepare('INSERT INTO android_arena_wins VALUES(?,?,?,?)').run('pi-first','pi:fake','Pi',time);
 assert.deepEqual((await arenaLeaderboard(q,'phone-host',time)).leaders.map(x=>x.name),['Host']);
 db.exec("INSERT INTO support_case VALUES('phone-host','deletion')");
 assert.deepEqual((await arenaLeaderboard(q,'phone-guest',time)).leaders,[]);
 const tok='x.'+btoa(JSON.stringify({sub:'phone-host',auth_time:100}))+'.x';
 assert.equal(validAndroidArcadeSession(tok,{localId:'phone-host',validSince:'100'},'phone-host'),true);
 assert.equal(validAndroidArcadeSession(tok,{localId:'phone-host',validSince:'101'},'phone-host'),false);
 assert.equal(validAndroidArcadeSession(tok,{localId:'phone-host',disabled:true},'phone-host'),false);
 assert.equal(validAndroidArcadeSession(tok,{localId:'phone-guest'},'phone-host'),false);
});

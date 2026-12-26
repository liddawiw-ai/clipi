import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {arenaSchema,roomArenaOperation} from './clipi-android-arena.mjs';
import {arenaPlayerProfile,arenaEquip,arenaSelection,arenaFriendInvites,recordArenaMatch,arenaProfileDeletionSchema,arenaInvitationInbox,dismissArenaInvitation} from './android-arena-profile.mjs';
import {DEFAULT_ARENA_SELECTION} from '../pi-web/arena-catalog.mjs';
const visit='11111111-1111-4111-8111-111111111111';
const round='fixture-round',room='fixture-room';
function fixture(){
 const db=new DatabaseSync(':memory:');for(const sql of arenaSchema)db.exec(sql);
 db.exec(`CREATE TABLE support_case(uid,kind);CREATE TABLE registration_access(uid TEXT PRIMARY KEY);CREATE TABLE visible_short_follow(viewer TEXT,owner TEXT,PRIMARY KEY(viewer,owner));CREATE TABLE short_profile(uid TEXT PRIMARY KEY,name TEXT);CREATE TABLE direct_block(uid TEXT,peer TEXT,blocked INTEGER);CREATE TABLE case_action(target TEXT,action TEXT,lifted_by TEXT);CREATE TABLE account_freeze(target TEXT,expires INTEGER);CREATE TABLE room_host(room TEXT PRIMARY KEY,uid TEXT);CREATE TABLE room_member(room TEXT,uid TEXT,visit TEXT,name TEXT,seen INTEGER,banned INTEGER,PRIMARY KEY(room,uid));CREATE TABLE broadcast_invite(room TEXT,recipient TEXT,sender TEXT,title TEXT,created INTEGER,dismissed INTEGER DEFAULT 0,PRIMARY KEY(room,recipient));`);
 db.exec(arenaProfileDeletionSchema);
 const time=Date.now(),now=Math.floor(time/1000);
 const q=(sql,...args)=>({first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:db.prepare(sql).run(...args)})});
 const batch=async statements=>{db.exec('BEGIN');try{for(const statement of statements)await statement.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 for(const uid of ['phone:a','phone:b','phone:c','phone:d','phone:blocked','phone:removed','phone:frozen','phone:suspended','phone:present','phone:banned','pi:phone']){db.prepare('INSERT INTO registration_access VALUES(?)').run(uid);db.prepare('INSERT INTO short_profile VALUES(?,?)').run(uid,'Friend '+uid.slice(3));}
 for(const uid of ['phone:b','phone:blocked','phone:removed','phone:frozen','phone:suspended','phone:present','phone:banned','phone:no-registration','pi:phone']){db.prepare('INSERT INTO visible_short_follow VALUES(?,?)').run('phone:a',uid);db.prepare('INSERT INTO visible_short_follow VALUES(?,?)').run(uid,'phone:a');}
 db.prepare('INSERT INTO visible_short_follow VALUES(?,?)').run('phone:a','phone:c'); // not mutual
 db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('phone:blocked','phone:a');
 db.prepare("INSERT INTO support_case VALUES(?,'deletion')").run('phone:removed');db.prepare('INSERT INTO account_freeze VALUES(?,NULL)').run('phone:frozen');db.prepare("INSERT INTO case_action VALUES(?,'suspend',NULL)").run('phone:suspended');
 db.prepare('INSERT INTO room_host VALUES(?,?)').run(room,'phone:a');
 for(const [uid,banned] of [['phone:a',0],['phone:present',0],['phone:banned',1]])db.prepare('INSERT INTO room_member VALUES(?,?,?,?,?,?)').run(room,uid,visit,uid,now,banned);
 db.prepare("INSERT INTO android_arena_active VALUES(?,?, 'lobby',?,NULL,'[]')").run(room,round,time+120000);
 return{db,q,batch,time,now};
}

test('private Android game profile persists validated cosmetics only; client cannot choose identity or game statistics',async()=>{
 const f=fixture();const {q,db,now}=f;
 const env={PI_GIFTS_NETWORK:'mainnet',CLIPI_ANDROID_ARENA_ENABLED:'1',CLIPI_ANDROID_ARENA:{get:()=>({fetch:async()=>Response.json({ok:true})}),idFromName:id=>id}};
 const args={env,q,room,user:'phone:a',host:true,ownerUid:'phone:a',type:'audio',member:{visit,seen:now,banned:0},now,mobile:true,attested:true};
 let response=await roomArenaOperation({...args,input:{op:'androidArenaProfile',uid:'phone:b',session:visit}});assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');const data=await response.json();assert.deepEqual(data.selection,DEFAULT_ARENA_SELECTION);assert.equal(data.stats.matches,0);assert.equal(data.history.length,0);
 response=await roomArenaOperation({...args,input:{op:'androidArenaEquip',category:'wardrobe',id:'urban-slate',uid:'phone:b',wins:999,stats:{matches:88},session:visit}});assert.equal(response.status,200);assert.equal((await response.json()).selection.wardrobe,'urban-slate');
 assert.equal((await arenaSelection(q,'phone:b')).wardrobe,DEFAULT_ARENA_SELECTION.wardrobe);assert.equal((await arenaPlayerProfile(q,'phone:a')).stats.wins,0);
 await arenaEquip(q,'phone:a',{category:'helmet',id:'helmet-desert'});assert.equal((await arenaSelection(q,'phone:a')).helmet,'helmet-desert');assert.equal((await arenaSelection(q,'phone:a')).wardrobe,'urban-slate');
 for(const [category,id] of [['money','paid'],['wardrobe','helmet-field'],['__proto__','field-olive'],['wardrobe','unlisted']])assert.equal((await arenaEquip(q,'phone:a',{category,id})).status,400);
 for(const bad of [{mobile:false},{user:'pi:phone'},{member:{visit:'wrong',seen:now,banned:0}},{member:{visit,seen:now-100,banned:0}}])assert.equal((await roomArenaOperation({...args,...bad,input:{op:'androidArenaProfile',session:visit}})).status,403);
 assert.ok(!JSON.stringify(await arenaPlayerProfile(q,'phone:a')).includes('phone:'));
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM android_arena_profile').get().n,1);db.close();
});

test('authoritative completed match history and achievements are idempotent, cancelled rounds do not count, deletion removes game data',async()=>{
 const {db,q,batch,time}=fixture(),state={status:'finished',reason:'survivor',id:'m1',startedAt:time-92000,endedAt:time,winner:'game-a',players:[{uid:'phone:a',id:'game-a',kills:1},{uid:'phone:b',id:'game-b',kills:0}],events:[{type:'out',player:'game-b',time}]};
 await recordArenaMatch({batch},q,state);await recordArenaMatch({batch},q,state);
 let data=await arenaPlayerProfile(q,'phone:a');assert.equal(data.stats.matches,1);assert.equal(data.stats.wins,1);assert.equal(data.stats.eliminations,1);assert.equal(data.stats.winRate,100);assert.equal(data.history[0].result,'win');assert.equal(data.history[0].survivedMs,92000);assert.ok(data.achievements.find(a=>a.id==='first-win').unlocked);assert.equal((await arenaPlayerProfile(q,'phone:b')).history[0].result,'loss');
 await recordArenaMatch({batch},q,{...state,id:'cancelled',reason:'cancelled'});assert.equal((await arenaPlayerProfile(q,'phone:a')).stats.matches,1);
 await arenaEquip(q,'phone:a',{category:'wardrobe',id:'urban-slate'});db.prepare("INSERT INTO support_case VALUES(?,'deletion')").run('phone:a');
 assert.deepEqual(await arenaSelection(q,'phone:a'),DEFAULT_ARENA_SELECTION);assert.equal((await arenaPlayerProfile(q,'phone:a')).stats.matches,0);await recordArenaMatch({batch},q,{...state,id:'late-retry'});assert.equal((await arenaPlayerProfile(q,'phone:a')).stats.matches,0);assert.equal((await arenaPlayerProfile(q,'phone:b')).stats.matches,2);db.close();
});

test('invite choices and sends require a current lobby, registered mutual Android friends, live visit, and one explicitly chosen recipient',async()=>{
 const {db,q,time}=fixture(),base={round,session:visit};
 let res=await arenaFriendInvites(q,room,'phone:a',{...base,op:'androidArenaInviteChoices'},time);assert.equal(res.status,200);assert.deepEqual((await res.json()).friends.map(f=>f.uid),['phone:b']);
 const send=uid=>arenaFriendInvites(q,room,'phone:a',{...base,op:'androidArenaInvite',uid},time);
 for(const uid of ['phone:a','phone:c','phone:d','phone:blocked','phone:removed','phone:frozen','phone:suspended','phone:present','phone:banned','phone:no-registration','pi:phone'])assert.ok((await send(uid)).status>=400,uid);
 assert.equal((await arenaFriendInvites(q,room,'phone:a',{...base,op:'androidArenaInvite',uid:'phone:b',uids:['phone:b']},time)).status,400);
 assert.equal((await arenaFriendInvites(q,room,'phone:a',{...base,op:'androidArenaInvite',uid:'phone:b',round:'other-round'},time)).status,404);
 assert.equal((await arenaFriendInvites(q,room,'phone:a',{...base,op:'androidArenaInvite',uid:'phone:b',session:'forged'},time)).status,403);
 res=await send('phone:b');assert.equal(res.status,200);assert.deepEqual(await res.json(),{sent:true});assert.equal((await (await send('phone:b')).json()).duplicate,true);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM android_arena_invite').get().n,1);
 assert.deepEqual((await arenaInvitationInbox(q,'phone:b',time)).map(({round,room,sender})=>({round,room,sender})),[{round,room,sender:'phone:a'}]);assert.equal((await arenaInvitationInbox(q,'phone:c',time)).length,0);assert.equal((await arenaInvitationInbox(q,'phone:a',time)).length,0);assert.equal((await arenaInvitationInbox(q,'pi:phone',time)).length,0);
 db.prepare('INSERT INTO direct_block VALUES(?,?,1)').run('phone:b','phone:a');assert.equal((await arenaInvitationInbox(q,'phone:b',time)).length,0);db.prepare('DELETE FROM direct_block WHERE uid=?').run('phone:b');
 await dismissArenaInvitation(q,'phone:a',{room,round});assert.equal((await arenaInvitationInbox(q,'phone:b',time)).length,1);
 db.prepare("UPDATE android_arena_active SET status='running' WHERE room=?").run(room);assert.equal((await arenaInvitationInbox(q,'phone:b',time)).length,0);assert.equal((await send('phone:b')).status,404);db.prepare("UPDATE android_arena_active SET status='lobby' WHERE room=?").run(room);
 assert.equal(await dismissArenaInvitation(q,'phone:b',{room,round}),true);assert.equal((await arenaInvitationInbox(q,'phone:b',time)).length,0);
 db.close();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeLobby,join,start,leave,advance,snapshot,input,cancel,zone,islandMap,MAX_DURATION,MAX_PLAYERS,AX,AY} from './arena-engine.mjs';
import {arenaSchema,arenaLeaderboard,arenaSummary,arenaEnabled,roomArenaOperation,arenaSocketRoute,weekStart} from './clipi-arena.mjs';
const begin=1_700_000_000_000,visit='11111111-1111-4111-8111-111111111111';
function game(n=2){
 const s=makeLobby({id:'round',room:'test',owner:'pi:0',seed:144,now:begin});
 for(let i=0;i<n;i++)assert.equal(join(s,{uid:'pi:'+i,name:'Human '+i,visit,id:'public-'+i},begin),null);
 return s;
}
test('capacity, only true users, no UID leakage, random safe spaced spawns and original pickups',()=>{
 const s=game(20);assert.equal(join(s,{uid:'pi:last',name:'Extra',visit,id:'extra'},begin),'ROUND_FULL');assert.equal(s.players.length,MAX_PLAYERS);
 assert.ok(start(s,begin));assert.equal(s.players.length,20);assert.ok(s.pickups.length>45);
 assert.ok(s.players.every((p,i)=>s.players.slice(i+1).every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=95)));
 assert.ok(s.players.every(p=>p.weapon===null&&p.health===100));
 const data=snapshot(s,begin);assert.equal(JSON.stringify(data).includes('pi:'),false);assert.equal(JSON.stringify(data).includes(visit),false);
 assert.ok(s.map.obstacles.some(x=>x.kind==='house')&&s.map.obstacles.some(x=>x.kind==='tree')&&s.map.obstacles.some(x=>x.kind==='rock'));
 assert.notDeepEqual(islandMap(144).obstacles,islandMap(145).obstacles);
});
test('movement normalized, stale input stops, client cannot fabricate coordinates or health',()=>{
 const s=game();start(s,begin);const p=s.players[0];
 assert.equal(input(s,p.uid,'wrong',{x:1,y:0,fire:true},begin),false);
 assert.equal(input(s,p.uid,visit,{x:Infinity,y:0,fire:true},begin),false);
 assert.equal(input(s,p.uid,visit,{x:70,y:0,fire:true},begin),false);
 const old=p.x;assert.ok(input(s,p.uid,visit,{x:1,y:0,fire:false,health:999,xPosition:1e9},begin+1));advance(s,begin+200);
 assert.ok(p.x-old<=32);assert.equal(p.health,100);
 advance(s,begin+700);const ended=p.x;advance(s,begin+1500);assert.equal(p.x,ended);
});
test('weapons/pickups/shield/game damage, obstacle blocking, danger damage, survivor and immutable result',()=>{
 const s=game();start(s,begin);
 s.map.obstacles=[];const [a,b]=s.players;Object.assign(a,{x:AX/2-100,y:AY/2,safeUntil:begin,weapon:null});Object.assign(b,{x:AX/2+70,y:AY/2,safeUntil:begin});
 s.pickups=[{id:1,kind:'pistol',x:AX/2-100,y:AY/2},{id:2,kind:'shield',x:AX/2+70,y:AY/2}];
 advance(s,begin+100);assert.equal(a.weapon,'pistol');assert.equal(b.shield,30);
 s.map.obstacles=[{kind:'wall',x:AX/2-20,y:AY/2,w:30,h:80}];
 for(let t=200;t<=1500;t+=100){input(s,a.uid,visit,{x:0,y:0,ax:1,ay:0,fire:true},begin+t);advance(s,begin+t);}
 assert.equal(b.health,100);assert.equal(b.shield,30);
 s.map.obstacles=[];
 for(let t=1600;t<=5500&&s.status==='running';t+=100){input(s,a.uid,visit,{x:0,y:0,ax:1,ay:0,fire:true},begin+t);advance(s,begin+t);}
 assert.equal(s.status,'finished');assert.equal(s.winner,a.id);assert.equal(a.kills,1);assert.equal(s.events.filter(e=>e.type==='out').length,1);
 const before=JSON.stringify(snapshot(s,begin+6000));advance(s,begin+100000);assert.equal(snapshot(s,begin+6000).winner,a.id);
});
test('circle waits 90 seconds then contracts, timeout is hard cap, exactly one winner or fair draw',()=>{
 const s=game(3);start(s,begin);s.map.obstacles=[];s.pickups=[];
 const [a,b,c]=s.players;Object.assign(a,{x:AX/2,y:AY/2,health:100});Object.assign(b,{x:AX/2,y:AY/2,health:95});Object.assign(c,{x:AX/2,y:AY/2,health:60});
 assert.equal(zone(s,begin+90000).r,zone(s,begin).r);assert.ok(zone(s,begin+150000).r<zone(s,begin+90000).r);
 // Put a survivor in the safe final circle to verify real elapsed cap.
 const end=zone(s,begin+MAX_DURATION);for(const p of s.players){p.x=end.x;p.y=end.y;}
 advance(s,begin+MAX_DURATION+5000);
 assert.equal(s.status,'finished');assert.equal(s.endedAt,begin+MAX_DURATION);assert.equal(s.winner,a.id);assert.equal(s.reason,'time');
 const out=game();start(out,begin);out.map.obstacles=[];out.pickups=[];Object.assign(out.players[0],{x:AX/2,y:AY/2});Object.assign(out.players[1],{x:AX/2-1600,y:AY/2});
 advance(out,begin+90000);assert.equal(out.players[1].health,100);advance(out,begin+110000);assert.ok(out.players[1].health<100);assert.ok(out.players[0].health===100);
});
test('host close and simultaneous room departure do not fabricate a winner',()=>{
 const s=game();start(s,begin);leave(s,s.players[0].uid,visit,begin+50,false);leave(s,s.players[1].uid,visit,begin+50,false);advance(s,begin+100);assert.equal(s.winner,null);assert.equal(s.status,'finished');
 const c=game();cancel(c,begin+100);assert.equal(c.winner,null);assert.equal(c.status,'finished');
});
test('leaderboard and 24h title persist and honor account deletion; no duplicate wins',async()=>{
 const db=new DatabaseSync(':memory:');for(const sql of arenaSchema)db.exec(sql);db.exec('CREATE TABLE pi_account_deletion(uid PRIMARY KEY)');
 const q=(sql,...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)})});
 const now=Date.UTC(2026,11,25,10,0); const insert=db.prepare('INSERT OR IGNORE INTO clipi_arena_wins VALUES(?,?,?,?)');
 insert.run('a','pi:a','Human A',now-500);insert.run('a','pi:a','Human A',now-500);insert.run('b','pi:a','Human A',now-25*3600000);insert.run('c','pi:b','Human B',now-3*86400000);insert.run('lastweek','pi:c','Last week',weekStart(now)-1);
 const out=await arenaLeaderboard(q,'pi:a',now);assert.equal(out.leaders[0].wins,2);assert.equal(out.titleUntil,now-500+86400000);assert.equal(out.leaders.length,2);assert.equal((await arenaLeaderboard(q,'pi:b',now)).titleUntil,0);
 db.prepare('INSERT INTO pi_account_deletion VALUES(?)').run('pi:a');assert.equal((await arenaLeaderboard(q,'pi:b',now)).leaders.length,1);
 db.prepare('INSERT INTO clipi_arena_active VALUES(?,?,?,?,?,?)').run('test','round','finished',now+1,'Human A','[]');assert.equal((await arenaSummary(q,'test',now)).winner,'Human A');assert.equal(await arenaSummary(q,'test',now+2),null);
});
test('Pi-only gate before database/DO access, host-only creation and socket credentials',async()=>{
 const enabled={PI_GIFTS_NETWORK:'mainnet',CLIPI_ARENA_ENABLED:'1',CLIPI_ARENA:{}};
 const data={env:enabled,input:{op:'arenaTicket',create:true,session:visit},room:'test',ownerUid:'pi:host',user:'pi:watch',host:false,type:'audio',member:{visit,seen:1,banned:0},now:1,q:()=>({first:()=>({ok:true})})};
 assert.equal(arenaEnabled({...enabled,CLIPI_ARENA_ENABLED:'0'}),false);
 assert.equal((await roomArenaOperation({...data,env:{...enabled,CLIPI_ARENA_ENABLED:'0'}})).status,403);
 assert.equal((await arenaSocketRoute(new Request('https://app.example/arena/socket/test',{headers:{Upgrade:'websocket',Origin:'https://app.example'}}),{...enabled,CLIPI_ARENA_ENABLED:'0'})).status,404);
 assert.equal((await roomArenaOperation({...data,mobile:true})).status,403);
 assert.equal((await roomArenaOperation({...data,ownerUid:'android-host'})).status,403);
 assert.equal((await roomArenaOperation(data)).status,403);
 assert.equal((await roomArenaOperation({...data,host:true,member:{visit:'wrong'}})).status,403);
 assert.equal((await arenaSocketRoute(new Request('https://app.example/arena/socket/test',{headers:{Upgrade:'websocket',Origin:'https://attacker.invalid'}}),enabled)).status,403);
 assert.equal((await arenaSocketRoute(new Request('https://app.example/arena/socket/test',{headers:{Upgrade:'websocket',Origin:'https://app.example'}}),enabled)).status,401);
});

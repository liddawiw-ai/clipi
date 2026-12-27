// Local integration / capacity test of the actual ClipiAndroidArena Durable Object.
// Install optional miniflare in temporary development directory, set
// ARENA_MINIFLARE_MODULE if needed. No production services or real identities.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {arenaSchema} from '../../../worker/clipi-android-arena.mjs';
const {Miniflare}=await import(process.env.ARENA_MINIFLARE_MODULE||'miniflare');
const repo=new URL('../../../',import.meta.url).pathname;
const require=createRequire(new URL('../../package.json',import.meta.url)),{build}=require(process.env.ARENA_ESBUILD_MODULE||'esbuild');
const script=(await build({stdin:{resolveDir:repo,loader:'js',contents:`
import {arenaSocketRoute,roomArenaOperation,ClipiAndroidArena} from './worker/clipi-android-arena.mjs';
export {ClipiAndroidArena};
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path.startsWith('/android-arena/socket/'))return arenaSocketRoute(request,env);
 const data=await request.json(),room='capacity-room',user=data.uid,ownerUid='phone-fixture-0';
 const q=(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args);
 const member=await q('SELECT * FROM room_member WHERE room=? AND uid=?',room,user).first();
 return roomArenaOperation({env,q,input:{op:'androidArenaTicket',session:data.visit,create:data.create,geometryVersion:2},room,user,host:user===ownerUid,ownerUid,type:'audio',member,mobile:true,attested:true,now:Math.floor(Date.now()/1000)});
}};
`},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',plugins:[{name:'fixture-diagnostics',setup(build){build.onLoad({filter:/worker\/clipi-android-arena\.mjs$/},args=>({contents:readFileSync(args.path,'utf8').replaceAll('e?.name','e?.stack||e?.message'),loader:'js'}))}}]})).outputFiles[0].text;
const mf=new Miniflare({modules:true,script,compatibilityDate:'2025-10-01',durableObjects:{CLIPI_ANDROID_ARENA:{className:'ClipiAndroidArena',useSQLite:true}},bindings:{PI_GIFTS_NETWORK:'mainnet',CLIPI_ANDROID_ARENA_ENABLED:'1',CLIPI_OWNER_UID:'phone-fixture-0'},d1Databases:{PI_GIFTS_DB:'arena-capacity-fixture'}});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async(fn,timeout=10000)=>{const start=performance.now();while(!fn()){if(performance.now()-start>timeout)throw Error('Timed out waiting for authoritative state');await delay(20);}return performance.now()-start;};
const clients=[];
try{
 const db=await mf.getD1Database('PI_GIFTS_DB');
 for(const sql of [...arenaSchema,'CREATE TABLE room_member(room,uid,visit,name,seen,banned,PRIMARY KEY(room,uid))','CREATE TABLE clipi_app_owner(uid PRIMARY KEY)','CREATE TABLE case_action(target,action,lifted_by)','CREATE TABLE account_freeze(target,expires)','CREATE TABLE pi_account_deletion(uid PRIMARY KEY)','CREATE TABLE support_case(uid,kind)','CREATE TABLE registration_access(uid PRIMARY KEY)','CREATE TABLE direct_block(uid,peer,blocked)','CREATE TABLE owner_admin_current(id,section,document)'])await db.prepare(sql).run();
 const origin='http://clipi.local',gameOrigin='https://clipi-arcade.androidplatform.net';
 const ids=Array.from({length:23},(_,i)=>({uid:'phone-fixture-'+i,name:'Player '+i,visit:crypto.randomUUID()}));
 await db.batch(ids.flatMap(x=>[db.prepare('INSERT INTO room_member VALUES(?,?,?,?,?,0)').bind('capacity-room',x.uid,x.visit,x.name,Math.floor(Date.now()/1000)),db.prepare('INSERT INTO registration_access VALUES(?)').bind(x.uid)]));
 async function connect(i,create=false){
   const x=ids[i];
   const ticketResponse=await mf.dispatchFetch(origin+'/ticket',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...x,create})});
   assert.equal(ticketResponse.status,200,await ticketResponse.clone().text());
   const {ticket,round}=await ticketResponse.json();
   const res=await mf.dispatchFetch(origin+'/android-arena/socket/capacity-room',{headers:{Upgrade:'websocket',Origin:gameOrigin,'Sec-WebSocket-Protocol':'clipi-arena.v2, clipi-arena-ticket.'+ticket}});
   assert.equal(res.status,101);
   const ws=res.webSocket,c={ws,round,state:null,you:null,errors:[],arrivals:[],map:null};
   ws.accept();
   ws.addEventListener('message',event=>{const d=JSON.parse(event.data);
     if(d.kind==='hello')c.you=d.you;
     if(d.kind==='map')c.map=d.map;
     if(d.kind==='state'){c.state=d.state;c.arrivals.push(performance.now());}
     if(d.kind==='error')c.errors.push(d.code);
   });
   await wait(()=>c.you&&c.state);
   clients[i]=c;return c;
 }
 const send=(c,op,extra={})=>c.ws.send(JSON.stringify({round:c.round,op,...extra}));
 const host=await connect(0,true);
 await Promise.all(Array.from({length:22},(_,i)=>connect(i+1)));
 for(let i=0;i<20;i++)send(clients[i],'join');
 await wait(()=>host.state.players.length===20);
 for(let i=20;i<23;i++)send(clients[i],'join');
 await wait(()=>clients.slice(20).every(c=>c.errors.includes('ROUND_FULL')));
 assert.equal(host.state.players.length,20);
 const start=performance.now();send(host,'start');
 await wait(()=>clients.every(c=>c.state.status==='running'&&c.map));
 const startLatency=Math.round(performance.now()-start);
 const before=new Map(host.state.players.map(p=>[p.id,[p.x,p.y]]));
 for(const c of clients)c.arrivals.length=0;
 // 20 active controllers at real ~10Hz input cadence, plus 3 observers.
 for(let tick=0;tick<25;tick++){
   for(let i=0;i<20;i++){const c=clients[i],a=i*1.77+Math.floor(tick/8)*1.3;send(c,'input',{x:Math.cos(a),y:Math.sin(a),fire:true});}
   for(const c of clients.slice(20))send(c,'input',{x:1,y:0,fire:true,uid:ids[0].uid});
   await delay(100);
 }
 await delay(250);
 assert.equal(host.state.players.length,20);assert.ok(host.state.players.every(p=>!ids.some(id=>id.uid===p.id)));
 const moved=host.state.players.filter(p=>Math.hypot(p.x-before.get(p.id)[0],p.y-before.get(p.id)[1])>10).length;
 assert.ok(moved>=16,'Players move authoritatively under full load (some may be behind obstacles)');
 for(const c of clients.slice(20))assert.equal(c.state.players.some(p=>p.id===c.you),false);
 const gaps=clients.slice(0,20).flatMap(c=>c.arrivals.slice(1).map((t,i)=>t-c.arrivals[i])).sort((a,b)=>a-b);
 assert.ok(gaps.length>=200,'Observed full-cadence snapshots across active clients');
 const p95=Math.round(gaps[Math.floor(gaps.length*.95)]);
 for(let i=1;i<20;i++)send(clients[i],'leave');
 await wait(()=>clients.every(c=>c.state.status==='finished'));
 const winner=host.state.players.find(p=>p.id===host.state.winner);
 assert.equal(winner.name,ids[0].name);
 assert.ok(clients.every(c=>c.state.winner===winner.id));
 const rows=(await db.prepare('SELECT round,uid FROM android_arena_wins').all()).results;
 assert.equal(rows.length,1);assert.equal(rows[0].uid,ids[0].uid);
 console.log(JSON.stringify({activePlayers:20,spectators:3,extraJoinRejected:3,startToAllClientsMs:startLatency,activeSnapshotGapP95Ms:p95,moved,all23SawWinner:true,persistedWins:rows.length,environment:'local Miniflare simulator; not real device/network benchmark'}));
}finally{for(const c of clients)try{c?.ws.close();}catch{};await mf.dispose();}

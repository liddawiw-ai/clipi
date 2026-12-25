// Optional offline integration test. Install Miniflare and Playwright in a temporary dev location and set environment module paths if not locally installed.
const {Miniflare}=await import(process.env.ARENA_MINIFLARE_MODULE||'miniflare');
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const repo=new URL('../../../',import.meta.url).pathname.replace(/\/$/,'');
const require=createRequire(repo+'/pi-web/package.json');
const {build}=require('esbuild'),{chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const {arenaSchema}=await import(repo+'/worker/clipi-arena.mjs');
const {checkClipiArena}=await import(repo+'/pi-web/tests/browser/check-clipi-arena.mjs');
const fixedSeed=process.env.ARENA_FIXTURE_SEED,plugins=fixedSeed&&/^\d{1,9}$/.test(fixedSeed)?[{name:'arena-fixture-seed',setup(build){build.onLoad({filter:/worker\/clipi-arena\.mjs$/},args=>({contents:readFileSync(args.path,'utf8').replace('const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];','const seed=()=>'+fixedSeed+';'),loader:'js'}))}}]:[];
const script=(await build({stdin:{resolveDir:repo,loader:'js',contents:`
import {arenaSocketRoute,roomArenaOperation,arenaSummary,ClipiArena} from './worker/clipi-arena.mjs';
export {ClipiArena};
const users=['pi:arena-host','pi:arena-lina','pi:arena-viewer'],names=['Amir','Lina','Samir'];
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/room')return new Response(env.TEST_PAGE,{headers:{'content-type':'text/html'}});
 if(path.startsWith('/arena/socket/'))return arenaSocketRoute(request,env);
 if(path!='/fixture/room-control')return new Response('Not found',{status:404});
 const user=request.headers.get('x-fixture-uid'),idx=users.indexOf(user),input=await request.json(),room=input.roomId,owner=users[0],time=Math.floor(Date.now()/1000);
 if(idx<0||!['cover-audio','cover-video'].includes(room))return Response.json({error:'fixture only'},{status:403});
 const q=(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args);
 if(input.op==='join')await q('INSERT OR REPLACE INTO room_member VALUES(?,?,?,?,?,0)',room,user,input.session,names[idx],time).run();
 else if(input.op==='poll')await q('UPDATE room_member SET seen=? WHERE room=? AND uid=? AND visit=?',time,room,user,input.session).run();
 else if(input.op==='leave'){await q('DELETE FROM room_member WHERE room=? AND uid=? AND visit=?',room,user,input.session).run();return Response.json({ok:true});}
 const member=await q('SELECT * FROM room_member WHERE room=? AND uid=?',room,user).first();
 if(['arenaTicket','arenaLeaderboard','arenaProfile','arenaEquip','arenaInviteChoices','arenaInvite'].includes(input.op))return roomArenaOperation({env,q,input,room,user,host:idx===0,ownerUid:owner,type:room==='cover-video'?'video':'audio',member,mobile:false,now:time});
 return Response.json({arenaEnabled:true,arena:await arenaSummary(q,room,Date.now()),people:users.map((uid,i)=>({uid,name:names[i],seat:i===0?0:-1,muted:false,joined:time})),chat:[{id:1,userUid:users[1],userName:'Lina',text:'Live room chat remains'}],lockedSlots:[],micFree:true,supportBalance:0,giftEvents:[],media:{token:'fixture',serverUrl:'wss://fixture.example',canPublish:idx===0}});
}};
`},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',plugins})).outputFiles[0].text;
let browser;const mf=new Miniflare({cf:false,modules:true,script,compatibilityDate:'2025-10-01',durableObjects:{CLIPI_ARENA:{className:'ClipiArena',useSQLite:true}},bindings:{PI_GIFTS_NETWORK:'mainnet',CLIPI_ARENA_ENABLED:'1',CLIPI_OWNER_UID:'pi:arena-host',TEST_PAGE:readFileSync(repo+'/pi-web/index.html','utf8')},d1Databases:{PI_GIFTS_DB:'arena-test-db'}});
try{
 const db=await mf.getD1Database('PI_GIFTS_DB');
 for(const sql of [...arenaSchema,'CREATE TABLE room_member(room,uid,visit,name,seen,banned,PRIMARY KEY(room,uid))','CREATE TABLE clipi_app_owner(uid PRIMARY KEY)','CREATE TABLE case_action(target,action,lifted_by)','CREATE TABLE account_freeze(target,expires)','CREATE TABLE pi_account_deletion(uid PRIMARY KEY)','CREATE TABLE owner_admin_current(id,section,document)','CREATE TABLE public_numbers(uid PRIMARY KEY,cost)','CREATE TABLE visible_short_follow(viewer,owner)','CREATE TABLE short_profile(uid PRIMARY KEY,name)','CREATE TABLE direct_block(uid,peer,blocked)','CREATE TABLE room_host(room,uid,status)'])await db.prepare(sql).run();
 for(const [uid,name] of [['pi:arena-host','Amir'],['pi:arena-lina','Lina'],['pi:arena-viewer','Samir'],['pi:arena-friend','Noor']]){await db.prepare('INSERT INTO public_numbers VALUES(?,0)').bind(uid).run();await db.prepare('INSERT INTO short_profile VALUES(?,?)').bind(uid,name).run();}
 await db.prepare('INSERT INTO visible_short_follow VALUES(?,?),(?,?)').bind('pi:arena-host','pi:arena-friend','pi:arena-friend','pi:arena-host').run();
 const url=await mf.ready;console.log('EMULATOR',url.origin);
 browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets,LocalNetworkAccessChecksWebRTC']});
 const result=await checkClipiArena(browser,{origin:url.origin,roomId:process.env.ARENA_MENU_ROOM||'cover-audio',screenshot:process.env.ARENA_SCREENSHOT||undefined,readRows:async()=>(await db.prepare('SELECT * FROM clipi_arena_wins').all()).results});
 console.log('PASS MOBILE ROOM ARENA',result);
}finally{await browser?.close();await mf.dispose();}

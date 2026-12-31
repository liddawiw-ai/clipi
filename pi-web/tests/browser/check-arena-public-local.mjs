// Real Durable Object + D1 matchmaking and 3D browser game, local-only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const {Miniflare}=await import(process.env.ARENA_MINIFLARE_MODULE||'miniflare');
const repo=new URL('../../../',import.meta.url).pathname;
const {arenaSchema}=await import(repo+'worker/clipi-arena.mjs');
const script=(await build({stdin:{resolveDir:repo,loader:'js',contents:`
 import {arenaSocketRoute,arenaEnabled,arenaLeaderboard,ClipiArena} from './worker/clipi-arena.mjs';
 import {standaloneArenaAccount} from './worker/arena-public.mjs';
 import {arenaSelection,arenaProfileOperation} from './worker/arena-profile.mjs';
 import {ARENA_GEOMETRY_VERSION} from './pi-web/arena-world.mjs';
 export {ClipiArena};
 export default {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/')return new Response(env.TEST_PAGE,{headers:{'content-type':'text/html'}});
  if(path.startsWith('/arena/socket/'))return arenaSocketRoute(request,env);
  if(path!='/account-number')return new Response('Not found',{status:404});
  const uid=request.headers.get('x-fixture-uid'),input=await request.json(),q=(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args);
  return standaloneArenaAccount({q,env,uid,input,verified:['pi:one','pi:two'].includes(uid),mobile:false,arenaEnabled,arenaLeaderboard,arenaProfileOperation,arenaSelection,geometryVersion:ARENA_GEOMETRY_VERSION});
 }};
`},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'})).outputFiles[0].text;
const bundle=await build({stdin:{resolveDir:repo+'pi-web/',loader:'jsx',contents:`
 import React from 'react';import {createRoot} from 'react-dom/client';
 import ArenaPublicLobby from './ArenaPublicLobby.jsx';
 const uid=new URLSearchParams(location.hash.slice(1)).get('uid');
 const request=async(path,input)=>{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','x-fixture-uid':uid},body:JSON.stringify(input)});const p=await r.json();if(!r.ok)throw Object.assign(Error(p.error),{status:r.status});return p};
 function Fixture(){const [open,setOpen]=React.useState(true);return open?<ArenaPublicLobby uid={uid} request={request} onExit={()=>setOpen(false)}/>:<main data-testid="clipi-restored">Clipi</main>;}
 createRoot(document.getElementById('root')).render(<Fixture/>);
`},bundle:true,write:false,outfile:'app.js',format:'iife',loader:{'.js':'jsx','.css':'css','.webp':'dataurl','.glb':'dataurl','.png':'dataurl','.jpg':'dataurl','.mp3':'dataurl'}});
const js=bundle.outputFiles.find(f=>f.path.endsWith('.js')).text,css=bundle.outputFiles.find(f=>f.path.endsWith('.css')).text;
const html='<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body><div id="root"></div><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
let browser;
const mf=new Miniflare({modules:true,script,compatibilityDate:'2025-10-01',durableObjects:{CLIPI_ARENA:{className:'ClipiArena',useSQLite:true}},bindings:{PI_GIFTS_NETWORK:'mainnet',CLIPI_ARENA_ENABLED:'1',TEST_PAGE:html},d1Databases:{PI_GIFTS_DB:'arena-public-test'}});
try{
 const db=await mf.getD1Database('PI_GIFTS_DB');for(const sql of [...arenaSchema,'CREATE TABLE public_numbers(uid,cost)','CREATE TABLE short_profile(uid,name)','CREATE TABLE pi_account_deletion(uid PRIMARY KEY)','CREATE TABLE case_action(target,action,lifted_by)','CREATE TABLE account_freeze(target,expires)','CREATE TABLE direct_block(uid,peer,blocked)','CREATE TABLE clipi_app_owner(uid PRIMARY KEY)'])await db.prepare(sql).run();
 for(const [uid,name] of [['pi:one','Amir'],['pi:two','Lina']]){await db.prepare('INSERT INTO public_numbers VALUES(?,0)').bind(uid).run();await db.prepare('INSERT INTO short_profile VALUES(?,?)').bind(uid,name).run();}
 const url=await mf.ready;
 browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets']});
 // A single real Pi fixture can launch the identical 3D frontend
 // immediately, and automatic matchmaking fallback also opens practice.
 async function testMultiTouch(page,rotated){
  const joy=page.getByTestId('arena-joystick'),fire=page.getByTestId('arena-fire'),canvas=page.locator('.ca-canvas-3d[data-camera-pitch]');
  await canvas.waitFor({timeout:60000});await joy.waitFor();await fire.waitFor();
  const j=await joy.boundingBox(),f=await fire.boundingBox();
  const J={x:Math.round(j.x+j.width/2),y:Math.round(j.y+j.height/2),id:11},F={x:Math.round(f.x+f.width/2),y:Math.round(f.y+f.height/2),id:12};
  const initialYaw=Number(await canvas.getAttribute('data-camera-yaw')),initialPitch=Number(await canvas.getAttribute('data-camera-pitch'));
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await touch('touchStart',[J]);await touch('touchStart',[J,F]);
  await touch('touchMove',[{...J,x:J.x+(rotated?0:30),y:J.y+(rotated?30:0)},{...F,x:F.x+(rotated?-18:-32),y:F.y+(rotated?-28:18)}]);
  await page.waitForFunction(()=>document.querySelector('[data-testid=arena-fire]')?.classList.contains('active')&&document.querySelector('.ca-stick')?.style.transform!=='translate(0px, 0px)');
  const changed=await page.waitForFunction(({yaw,pitch})=>{const c=document.querySelector('.ca-canvas-3d');return Math.abs(+c.dataset.cameraYaw-yaw)>.05&&Math.abs(+c.dataset.cameraPitch-pitch)>.03;},{yaw:initialYaw,pitch:initialPitch},{timeout:60000});
  assert.ok(changed);
  await touch('touchCancel',[]);
  await page.waitForFunction(()=>!document.querySelector('[data-testid=arena-fire]')?.classList.contains('active')&&document.querySelector('.ca-stick').style.transform==='translate(0px, 0px)');
  await touch('touchStart',[F]);await page.waitForFunction(()=>document.querySelector('[data-testid=arena-fire]')?.classList.contains('active'));await touch('touchEnd',[]);
  await page.waitForFunction(()=>!document.querySelector('[data-testid=arena-fire]')?.classList.contains('active'));
  const mode=page.getByTestId('arena-camera-mode');await mode.click({timeout:90000});
  await page.waitForFunction(()=>document.querySelector('.ca-canvas-3d').dataset.perspective==='third',null,{timeout:60000});
  console.log('PASS two fingers, yaw/pitch, hold/release/cancel and mode switch '+(rotated?'portrait-rotated':'landscape'));
 }
 const viewportFits=page=>page.evaluate(()=>{
  const r=document.querySelector('[data-testid=arena-public-stage]').getBoundingClientRect(),v=window.visualViewport;
  return Math.abs(r.width-(v?.width||innerWidth))<2&&Math.abs(r.height-(v?.height||innerHeight))<2;
 });
 if(process.env.ARENA_FULLSCREEN_ONLY!=='ios'){
 const soloContext=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await soloContext.addInitScript(()=>{const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=1234;return a;}return original(a);};});
 const solo=await soloContext.newPage(),errors=[];solo.on('pageerror',e=>errors.push(e.message));solo.on('dialog',d=>d.accept());
 await solo.goto(url.origin+'/#uid=pi%3Aone');
 const stage=solo.getByTestId('arena-public-stage');

 assert.equal(await viewportFits(solo),true);
 const nativeAvailable=await solo.evaluate(()=>document.fullscreenEnabled&&typeof document.querySelector('[data-testid=arena-public-stage]').requestFullscreen==='function');

 await solo.getByTestId('arena-public-practice').tap();
 await solo.getByTestId('arena-alive').waitFor({timeout:45000});
 if(nativeAvailable)await solo.waitForFunction(()=>document.fullscreenElement===document.querySelector('[data-testid=arena-public-stage]'),{},{timeout:10000});
 assert.equal(await viewportFits(solo),true);
 assert.match(await solo.getByTestId('arena-alive').innerText(),/5/);
 const canvas=solo.locator('.ca-canvas-3d[data-camera-yaw]');await canvas.waitFor({timeout:45000});
 const prev=await canvas.getAttribute('data-camera-yaw'),box=await canvas.boundingBox();
 await solo.mouse.move(box.x+box.width*.6,box.y+box.height*.4);await solo.mouse.down();
 await solo.mouse.move(box.x+box.width*.7,box.y+box.height*.4,{steps:6});await solo.mouse.up();
 await solo.waitForFunction(prev=>document.querySelector('.ca-canvas-3d')?.dataset.cameraYaw!==prev,prev,{timeout:30000});
 if(process.env.ARENA_TOUCH_QA==='1')await testMultiTouch(solo,false);
 assert.equal(await solo.getByTestId('arena-voice').count(),0);
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_active').first()).n,0);
 await solo.locator('.ca-back').click({timeout:90000});
 await solo.getByTestId('arena-public-practice').waitFor();
 await solo.waitForFunction(()=>!document.fullscreenElement,{},{timeout:10000});
 console.log('PASS native fullscreen and actual 3D camera motion; Back exits fullscreen');
 if(process.env.ARENA_TOUCH_FOCUSED==='landscape'){await soloContext.close();console.log('Focused landscape touch QA complete');process.exitCode=0;}else{
 await solo.getByTestId('arena-public-search').tap();
 await solo.getByTestId('arena-public-waiting').waitFor();
 await solo.getByTestId('arena-alive').waitFor({timeout:45000});
 assert.match(await solo.getByTestId('arena-alive').innerText(),/5/);
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_queue').first()).n,0);
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_match').first()).n,0);
 assert.deepEqual(errors,[]);
 await solo.locator('.ca-back').click({timeout:90000});
 await solo.getByTestId('arena-public-lobby').waitFor();
 await solo.getByTestId('arena-public-lobby').getByRole('button',{name:'رجوع',exact:true}).tap();
 await solo.getByTestId('clipi-restored').waitFor();
 assert.equal(await stage.count(),0);assert.equal(await solo.evaluate(()=>!!document.fullscreenElement),false);
 await soloContext.close();
 }
 }
 // iOS element fullscreen can be unavailable. The portrait visible viewport
 // is still covered, the game rotates its own content, and back restores app.
 if(process.env.ARENA_TOUCH_FOCUSED!=='landscape'){
 const iosContext=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:1,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
 await iosContext.addInitScript(()=>{Object.defineProperty(document,'fullscreenEnabled',{value:false});Object.defineProperty(document,'webkitFullscreenEnabled',{value:false});});
 await iosContext.addInitScript(()=>{const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=1234;return a;}return original(a);};});
 const ios=await iosContext.newPage();await ios.goto(url.origin+'/#uid=pi%3Aone');
 await ios.getByTestId('arena-public-practice').waitFor();assert.equal(await viewportFits(ios),true);
 assert.equal(await ios.getByTestId('arena-native-fullscreen').count(),0);
 await ios.getByTestId('arena-public-practice').tap();await ios.getByTestId('arena-alive').waitFor({timeout:45000});
 assert.equal(await viewportFits(ios),true);assert.equal(await ios.evaluate(()=>!!document.fullscreenElement),false);
 if(process.env.ARENA_TOUCH_QA==='1')await testMultiTouch(ios,true);
 const landscapeFits=await ios.evaluate(()=>{const a=document.querySelector('.ca-shell').getBoundingClientRect(),v=visualViewport;return Math.abs(a.width-v.width)<3&&Math.abs(a.height-v.height)<3;});assert.equal(landscapeFits,true);
 await ios.locator('.ca-back').click({timeout:90000});await ios.getByTestId('arena-public-lobby').waitFor();
 await ios.getByTestId('arena-public-lobby').getByRole('button',{name:'رجوع',exact:true}).tap();await ios.getByTestId('clipi-restored').waitFor();assert.equal(await ios.getByTestId('arena-public-stage').count(),0);
 await iosContext.close();
 console.log('PASS no native API fallback on portrait, actual game viewport, and back restores Clipi');
 if(process.env.ARENA_FULLSCREEN_ONLY==='ios'){console.log('Focused iOS-like viewport QA complete');}else{
 console.log('PASS solo practice now and automatic no-human fallback: rendered five-player local rounds, no ranked room, queue lease or match result');
 const pages=[];for(const uid of ['pi:one','pi:two']){
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage();page.on('dialog',d=>d.accept());page.on('pageerror',e=>console.error('page',e.message));pages.push(page);
  await page.goto(url.origin+'/#uid='+encodeURIComponent(uid));
  await page.getByTestId('arena-public-search').tap();
  if(uid==='pi:one'){await page.getByTestId('arena-public-waiting').waitFor();assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_active').first()).n,0);await page.waitForTimeout(1000);}
 }
 for(const page of pages){
  await page.getByTestId('arena-alive').waitFor({timeout:45000});
  assert.match(await page.getByTestId('arena-alive').innerText(),/2/);
  assert.equal(await page.getByTestId('arena-voice').count(),0);
 }
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM clipi_arena_active WHERE status='running'").first()).n,1);
 // Leave the match from the second user; authoritative winner/profile persist.
 await pages[1].locator('.ca-match-foot button').tap();
 await pages[0].getByTestId('arena-winner-entrance').waitFor({timeout:45000});
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_match').first()).n,2);
 console.log('PASS actual standalone online Arena: two distinct registered Pi fixtures matched, both running same authoritative round without microphone, leaving persists winner and two profiles');
 }
 }
}finally{await browser?.close();await mf.dispose()}

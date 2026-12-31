// Real Durable Object + D1 matchmaking and 3D browser game, local-only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const {Miniflare}=await import(process.env.ARENA_MINIFLARE_MODULE||'miniflare');
const repo=new URL('../../../',import.meta.url).pathname;
const {arenaSchema}=await import(repo+'worker/clipi-arena.mjs');
const {segmentWalkable,cameraRelativeVector}=await import(repo+'pi-web/arena-world.mjs');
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
 createRoot(document.getElementById('root')).render(<ArenaPublicLobby uid={uid} request={request} onExit={()=>{}}/>);
`},bundle:true,write:false,outfile:'app.js',format:'iife',loader:{'.js':'jsx','.css':'css','.webp':'dataurl','.png':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.glb':'dataurl'}});
const js=bundle.outputFiles.find(f=>f.path.endsWith('.js')).text,css=bundle.outputFiles.find(f=>f.path.endsWith('.css')).text;
const html='<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body><div id="root"></div><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
let browser;
const mf=new Miniflare({modules:true,script,compatibilityDate:'2025-10-01',durableObjects:{CLIPI_ARENA:{className:'ClipiArena',useSQLite:true}},bindings:{PI_GIFTS_NETWORK:'mainnet',CLIPI_ARENA_ENABLED:'1',TEST_PAGE:html},d1Databases:{PI_GIFTS_DB:'arena-public-test'}});
try{
 const db=await mf.getD1Database('PI_GIFTS_DB');for(const sql of [...arenaSchema,'CREATE TABLE public_numbers(uid,cost)','CREATE TABLE short_profile(uid,name)','CREATE TABLE pi_account_deletion(uid PRIMARY KEY)','CREATE TABLE case_action(target,action,lifted_by)','CREATE TABLE account_freeze(target,expires)','CREATE TABLE direct_block(uid,peer,blocked)','CREATE TABLE clipi_app_owner(uid PRIMARY KEY)'])await db.prepare(sql).run();
 for(const [uid,name] of [['pi:one','Amir'],['pi:two','Lina']]){await db.prepare('INSERT INTO public_numbers VALUES(?,0)').bind(uid).run();await db.prepare('INSERT INTO short_profile VALUES(?,?)').bind(uid,name).run();}
 const url=await mf.ready;
 browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets']});
 const pages=[],frames=new Map(),maps=new Map();for(const uid of ['pi:one','pi:two']){
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage();page.on('websocket',ws=>ws.on('framereceived',event=>{try{const m=JSON.parse(event.payload);if(m.kind==='state')frames.set(uid,m.state);if(m.kind==='map')maps.set(uid,m.map);}catch{}}));
  await page.addInitScript(()=>{
    window.audioStarts=0;
    const ac=window.AudioContext||window.webkitAudioContext;
    if(ac?.prototype?.createBufferSource){const create=ac.prototype.createBufferSource;ac.prototype.createBufferSource=function(){const source=create.call(this),start=source.start;source.start=function(...args){window.audioStarts++;return start.apply(this,args)};return source}}
    const descriptor=Object.getOwnPropertyDescriptor(WebSocket.prototype,'onmessage');let n=0,tail=0;
    Object.defineProperty(WebSocket.prototype,'onmessage',{...descriptor,set(fn){descriptor.set.call(this,fn?function(e){
      let isState=false;try{isState=JSON.parse(e.data).kind==='state'}catch{}
      if(!isState){fn.call(this,e);return}
      const delay=[0,90,15,120,20,45,5][n++%7],due=Math.max(performance.now()+delay,tail+1);tail=due;
      setTimeout(()=>fn.call(this,e),Math.max(0,due-performance.now()));
    }:fn)}});
  });
  page.on('dialog',d=>d.accept());page.on('pageerror',e=>console.error('page',e.message));pages.push(page);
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
 // Both real fixture players reached the match. Background the second
 // renderer to avoid falsely benchmarking two software GPUs on one host.
 await pages[1].evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
 const page=pages[0];await page.bringToFront();const canvas=page.locator('.ca-canvas'),joy=page.getByTestId('arena-joystick');
 await canvas.waitFor({timeout:45000});await page.waitForFunction(()=>Number.isFinite(Number(document.querySelector('.ca-canvas')?.dataset.motionX)),{},{timeout:45000});
 const cdp=await page.context().newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:75000,uploadThroughput:32000});
 const before=frames.get('pi:one').players.find(p=>p.name==='Amir'),map=maps.get('pi:one'),yaw=Number(await canvas.getAttribute('data-camera-yaw'));
 const directions=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>({x,y,world:cameraRelativeVector(x,y,yaw)}));
 const direction=directions.find(d=>segmentWalkable(map,before,{x:before.x+d.world.x*170,y:before.y+d.world.y*170}));
 assert.ok(direction,'Clear walking direction available');
 const box=await joy.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await page.evaluate(()=>{window.motionSamples=[];window.recordMotion=true;function tick(){const d=document.querySelector('.ca-canvas')?.dataset;if(d?.motionT&&window.motionSamples.at(-1)?.[0]!==+d.motionT)window.motionSamples.push([+d.motionT,+d.motionX,+d.motionY,+d.motionBlend]);if(window.recordMotion)requestAnimationFrame(tick)}requestAnimationFrame(tick)});
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+direction.x*36,y+direction.y*36);await page.waitForTimeout(1050);await page.mouse.up();
 await page.waitForTimeout(1800);
 const after=frames.get('pi:one').players.find(p=>p.name==='Amir');
 const traveled=(after.x-before.x)*direction.world.x+(after.y-before.y)*direction.world.y;assert.ok(traveled>35,'Server accepted actual joystick motion');
 assert.ok(Math.hypot(after.vx,after.vy)<1,'Server stopped after released joystick');
 const samples=await page.evaluate(()=>{window.recordMotion=false;return window.motionSamples});
 console.log('RENDER SAMPLES',samples.length);assert.ok(samples.length>=4,'Actual mobile rendered movement samples');
 assert.ok(samples.every(s=>s.slice(1).every(Number.isFinite)),'Finite visual locomotion');
 const steps=samples.slice(1).map((s,i)=>Math.hypot(s[1]-samples[i][1],s[2]-samples[i][2]));
 const excess=steps.map((step,i)=>step-(samples[i+1][0]-samples[i][0])*.205);console.log('Motion metrics',JSON.stringify({samples:samples.length,maxStep:Math.max(...steps),maxExcess:Math.max(...excess),finalGait:samples.at(-1)[3]}));assert.ok(Math.max(...excess)<22,'No visual teleport beyond elapsed-time movement under delayed packet arrivals');
 await page.waitForFunction(()=>Number(document.querySelector('.ca-canvas')?.dataset.motionBlend)<.25,{},{timeout:12000});
 const settled=Number(await canvas.getAttribute('data-motion-blend'));assert.ok(settled<.25,'Gait eases to idle after authoritative stop');
 assert.ok(await page.evaluate(()=>window.audioStarts)>0,'Real game gesture unlocks actual game audio');
 console.log('MOTION REAL BROWSER',JSON.stringify({samples:samples.length,serverTravel:traveled,maxVisualStep:Math.max(...steps),finalGait:settled,audioStarts:await page.evaluate(()=>window.audioStarts),latencyMs:120,downloadKbps:600}));
 
 // Leave the match from the second user; authoritative winner/profile persist.
 await pages[1].locator('.ca-match-foot button').tap();
 await pages[0].getByTestId('arena-winner-entrance').waitFor({timeout:45000});
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM clipi_arena_match').first()).n,2);
 console.log('PASS actual standalone online Arena: solo waiting, two distinct registered Pi fixtures matched, both running same authoritative round without microphone, leaving persists winner and two profiles');
}finally{await browser?.close();await mf.dispose()}

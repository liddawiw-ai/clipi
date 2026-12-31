// Real Shorts feed source, synthetic local movie, constrained shared HTTP pipe.
// No production request/private clips. Override CLIPI_TEST_KIBPS, CLIPI_TEST_RTT,
// CLIPI_TEST_FFMPEG, CHROME_EXECUTABLE, PLAYWRIGHT_MODULE and strict timing/prefetch
// budgets as needed. Metrics are local fixture observations, not device SLA.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const kibps=Number(process.env.CLIPI_TEST_KIBPS||600),rtt=Number(process.env.CLIPI_TEST_RTT||180);
assert.ok(kibps>=100&&kibps<=4000&&rtt>=0&&rtt<=1500);
const catalogSize=12;
const folder=await mkdtemp(join(tmpdir(),'clipi-feed-throttle-'));
const moviePath=join(folder,'synthetic.mp4');
const ffmpeg=spawnSync(process.env.CLIPI_TEST_FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=480x854:rate=24','-t','12','-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-b:v','1100k','-maxrate','1300k','-bufsize','1100k','-g','24','-movflags','+faststart','-an',moviePath],{encoding:'utf8'});
if(ffmpeg.status!==0){await rm(folder,{recursive:true,force:true});throw Error(ffmpeg.stderr||'ffmpeg unavailable');}
const movie=await readFile(moviePath);
assert.ok(movie.length>500_000,'Movie must exceed metadata size so preload competition is visible');
const source=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {ShortVideoHome} from './ShortVideoHome';
import {configureInterface} from './interface-language.mjs';
import {accountLabels} from './AccountLabels';
configureInterface('', 'en', null, accountLabels);
const clips=Array.from({length:${catalogSize}},(_,i)=>({id:'test-'+i,title:'Synthetic clip '+i,owner:'fixture-creator'}));
async function request(_path,input){
 if(input.op==='shortList'){await new Promise(r=>setTimeout(r,150));window.catalogResolved=performance.now();return {clips};}
 if(input.op==='shortState')return {social:false,likes:0,commentCount:0};
 if(input.op==='shortProfileList')return {clips:[],nextCursor:null};
 return {};
}
createRoot(document.getElementById('app')).render(<ShortVideoHome viewer={{uid:'fixture-user'}} request={request} endpoint={location.origin} roomLabels={accountLabels.en} onReport={()=>{}} gifts={[]}/>);
`},bundle:true,minify:true,write:false,outfile:'feed.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const files=new Map(source.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/feed.css"><style>html,body,#app{margin:0;height:100%;display:flex;flex-direction:column}</style><div id="app"></div><script src="/feed.js"></script>';
const logs=[],transfers=new Set();let maxConcurrent=0,startTime=performance.now();
const now=()=>performance.now()-startTime;
const interval=40;
const timer=setInterval(()=>{
  const active=[...transfers].filter(t=>t.readyAt<=performance.now()&&!t.res.destroyed&&!t.res.writableEnded);
  maxConcurrent=Math.max(maxConcurrent,active.length);
  if(!active.length)return;
  // Fixed aggregate throughput shared by all live range responses, not an
  // independent 600KiB/s pipe per video (which would mask preload contention).
  const quota=Math.max(1024,Math.floor(kibps*1024*interval/1000/active.length));
  for(const t of active){
    const take=Math.min(quota,t.end-t.pos+1);
    if(take<=0){transfers.delete(t);t.res.end();continue;}
    t.res.write(movie.subarray(t.pos,t.pos+take));t.pos+=take;t.log.bytes+=take;t.log.lastAt=now();
    if(t.pos>t.end){transfers.delete(t);t.log.completed=true;t.res.end();}
  }
},interval);
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 const m=/^\/shorts\/media\/test-(\d+)$/.exec(path);
 if(m){
   const index=Number(m[1]),range=req.headers.range||'',match=/^bytes=(\d+)-(\d*)$/.exec(range);
   const start=match?Number(match[1]):0,end=match?.[2]?Math.min(movie.length-1,Number(match[2])):movie.length-1;
   if(index>=catalogSize||start<0||start>end){res.writeHead(416,{'Content-Range':'bytes */'+movie.length});res.end();return;}
   const log={index,start,end,at:now(),bytes:0,completed:false};logs.push(log);
   res.writeHead(match?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'no-store','Content-Length':String(end-start+1),...(match?{'Content-Range':`bytes ${start}-${end}/${movie.length}`}:{})});res.flushHeaders();
   const t={res,log,pos:start,end,readyAt:performance.now()+rtt};transfers.add(t);
   res.on('close',()=>{transfers.delete(t);if(!log.completed)log.aborted=true;});return;
 }
 if(files.has(path)){res.writeHead(200,{'Content-Type':path.endsWith('.css')?'text/css':'application/javascript'});res.end(files.get(path));return;}
 if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return;}
 res.writeHead(404);res.end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 const external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||url.protocol==='data:'||url.protocol==='blob:')return route.continue();external.push(url.origin);return route.abort();});
 await page.addInitScript(()=>{
   try{Object.defineProperty(navigator,'connection',{value:{effectiveType:'3g',saveData:false}});}catch{}
   window.feedAudits=[];window.maxVideoDOM=0;window.maxInactiveAuto=0;
   setInterval(()=>{
     const videos=[...document.querySelectorAll('.clipi-feed-scroll video')];
     window.maxVideoDOM=Math.max(window.maxVideoDOM,videos.length);
     const active=document.querySelector('.clipi-feed-page[data-active="true"] video');
     window.maxInactiveAuto=Math.max(window.maxInactiveAuto,videos.filter(v=>v!==active&&v.preload==='auto').length);
     const playing=videos.filter(v=>!v.paused&&v.readyState>=2&&v.currentTime>0.05);
     if(playing.some(v=>v!==active)||playing.length>1)window.feedAudits.push({kind:'wrong-playback',time:performance.now(),urls:playing.map(v=>v.currentSrc)});
   },50);
 });
 startTime=performance.now();
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 async function visibleMoving(index){
   await page.waitForFunction(i=>{
     const active=document.querySelector('.clipi-feed-page[data-active="true"]'),v=active?.querySelector('video'),bounds=v?.getBoundingClientRect();
     return v?.currentSrc.endsWith('/test-'+i)&&!v.paused&&v.readyState>=2&&v.currentTime>.08&&bounds?.top<innerHeight/2&&bounds.bottom>innerHeight/2&&[...document.querySelectorAll('.clipi-feed-scroll video')].filter(x=>!x.paused&&x.readyState>=2).length===1;
   },index,{timeout:18000}).catch(async error=>{console.error("WAIT_MOVING_FAILED",index,await page.evaluate(()=>({scroll:document.querySelector(".clipi-feed-scroll")?.scrollTop,height:document.querySelector(".clipi-feed-scroll")?.clientHeight,active:[...document.querySelectorAll(".clipi-feed-page")].findIndex(p=>p.dataset.active==="true"),videos:[...document.querySelectorAll(".clipi-feed-scroll video")].map(v=>({src:v.currentSrc,paused:v.paused,t:v.currentTime,ready:v.readyState,error:v.error?.message,top:v.getBoundingClientRect().top}))})),JSON.stringify(summary(logs)));throw error;});
 }
 async function jump(index){
   const before=performance.now();await page.locator('.clipi-feed-scroll').evaluate((list,i)=>{list.scrollTo({top:list.clientHeight*i,behavior:"instant"});},index);return before;
 }
 function summary(rows){const perClip={};for(const row of rows)perClip[row.index]=(perClip[row.index]||0)+row.bytes;return{requests:rows.length,unique:Object.keys(perClip).map(Number).sort((a,b)=>a-b),bytes:perClip,total:rows.reduce((a,row)=>a+row.bytes,0),aborted:rows.filter(x=>x.aborted).length};}
 await visibleMoving(0);
 const first=await page.evaluate(()=>({startupMs:Math.round(performance.now()-window.catalogResolved),navigationMs:Math.round(performance.now())}));
 const firstRequests=summary(logs);console.log("CLIPI_STARTUP",JSON.stringify({first,firstRequests}));
 assert.ok(firstRequests.unique.every(i=>i<=2),'Initial page must not request distant clips');
 assert.ok(firstRequests.unique.length<=3);
 // Leave the first page idle for a short dwell and observe whether neighboring
 // browsers compete for bandwidth/download complete files despite no swipe.
 await page.waitForTimeout(1200);
 const dwell=summary(logs),startupAdjacentBytes=Object.entries(dwell.bytes).filter(([i])=>Number(i)!==0).reduce((n,[,b])=>n+b,0);
 // Actual touch flick through Chromium input, not an internal React handler.
 const cdp=await page.context().newCDPSession(page),swipeStarted=performance.now();
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:130,y:650}]});
 for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:130,y:650-65*i}]});await page.waitForTimeout(20);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await visibleMoving(1);const swipeMs=Math.round(performance.now()-swipeStarted);console.log("CLIPI_SWIPE",swipeMs);
 await page.waitForFunction(()=>{const l=document.querySelector(".clipi-feed-scroll");return Math.abs(l.scrollTop-l.clientHeight)<3});await page.waitForTimeout(550);
 // Fast jumps with no dwell, then reverse. This stresses cancellation of the
 // stale media window and ensures the intended visible target takes over.
 await jump(2);await page.waitForTimeout(70);await jump(3);await page.waitForTimeout(70);const rapidAt=await jump(5);await visibleMoving(5);
 const rapidMs=Math.round(performance.now()-rapidAt);
 const reverseAt=await jump(4);await visibleMoving(4);const reverseMs=Math.round(performance.now()-reverseAt);
 const all=summary(logs),audit=await page.evaluate(()=>({maxVideoDOM:window.maxVideoDOM,maxInactiveAuto:window.maxInactiveAuto,wrong:window.feedAudits}));
 assert.ok(audit.maxVideoDOM<=4,'Rolling DOM window capped at four');
 assert.deepEqual(audit.wrong,[],'Only the current visible clip must play');
 assert.ok(!all.unique.some(i=>i>=8),'Never fetch the untouched tail of the catalog');
 assert.ok(all.unique.length<catalogSize,'Must not download the whole feed');
 assert.deepEqual(errors,[],'No unexpected page error');
 const report={kibps,rtt,movieBytes:movie.length,catalogSize,...first,swipeMs,rapidMs,reverseMs,maxConcurrent,startupAdjacentBytes,firstRequests,dwell,all,maxVideoDOM:audit.maxVideoDOM,maxInactiveAuto:audit.maxInactiveAuto,externalBlocked:external.length};
 console.log('CLIPI_THROTTLED_FEED '+JSON.stringify(report));
 if(process.env.CLIPI_REQUIRE_BOUNDED_PREFETCH==='1'){
  assert.equal(audit.maxInactiveAuto,0,'Inactive clips must not use preload auto');
  assert.ok(dwell.unique.every(i=>i<=1),'Before a swipe only current/one adjacent next may request media');
 }
 // Strict optional acceptance budgets: calibrate against baseline and device.
 // Always enforce behavioral invariants above, even if budgets are omitted.
 for(const [env,actual] of [['CLIPI_MAX_STARTUP_MS',first.startupMs],['CLIPI_MAX_SWIPE_MS',swipeMs],['CLIPI_MAX_RAPID_MS',rapidMs],['CLIPI_MAX_ADJACENT_BYTES',startupAdjacentBytes]])if(process.env[env])assert.ok(actual<=Number(process.env[env]),`${env}: ${actual} exceeds ${process.env[env]}`);
}finally{
 await browser?.close();clearInterval(timer);
 for(const t of transfers)t.res.destroy();server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));await rm(folder,{recursive:true,force:true});
}

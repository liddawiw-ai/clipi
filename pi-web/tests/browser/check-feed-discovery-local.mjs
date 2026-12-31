// Actual ShortVideoHome with synthetic local fast-start video and slow,
// adversarial catalog responses. No production requests or private clips.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const kibps=Number(process.env.CLIPI_TEST_KIBPS||600),rtt=Number(process.env.CLIPI_TEST_RTT||180);
assert.ok(kibps>=100&&kibps<=4000&&rtt>=0&&rtt<=1500);
const folder=await mkdtemp(join(tmpdir(),'clipi-discovery-')),moviePath=join(folder,'synthetic.mp4');
const ffmpeg=spawnSync(process.env.CLIPI_TEST_FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=480x854:rate=24','-t','10','-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-b:v','1100k','-maxrate','1300k','-bufsize','1100k','-g','24','-movflags','+faststart','-an',moviePath],{encoding:'utf8'});
if(ffmpeg.status!==0){await rm(folder,{recursive:true,force:true});throw Error(ffmpeg.stderr||'ffmpeg unavailable');}
const movie=await readFile(moviePath);
assert.ok(movie.length>500000);
const fixture=[
 "import React,{useState} from 'react';",
 "import {createRoot} from 'react-dom/client';",
 "import {ShortVideoHome} from './ShortVideoHome';",
 "import {configureInterface} from './interface-language.mjs';",
 "import {accountLabels} from './AccountLabels';",
 "configureInterface('', 'en', null, accountLabels);",
 "const actors={a:'pi:fixture-discovery-a',b:'pi:fixture-discovery-b'};",
 "const logs=[];window.discoveryLogs=logs;let actor='a',delayNext=null;",
 "const clip=(prefix,i)=>({id:prefix+'-'+i,title:prefix+'-'+i,owner:'fixture-'+prefix+'-author',progressiveReady:true});",
 "async function request(_path,input,options){",
 " const user=actor,mode=input.mode,personalize=input.personalize!==false,signal=options?.signal||options;",
 " if(input.op==='shortList'){",
 "   const entry={user,mode,personalize,before:input.before??null,start:performance.now(),aborted:false};logs.push(entry);",
 "   if(signal?.addEventListener){if(signal.aborted)entry.aborted=true;signal.addEventListener('abort',()=>{entry.aborted=true;},{once:true});}",
 "   const delay=delayNext??(mode==='following'?320:260);delayNext=null;",
 "   // Adversarial transport delivers even after abort; the UI must reject the stale reply.",
 "   await new Promise(r=>setTimeout(r,delay));entry.resolved=performance.now();",
 "   if(!['forYou','following'].includes(mode))throw Error('Unexpected discovery mode '+mode);",
 "   if(mode==='following'&&user==='b')return {clips:[],nextCursor:null};",
 "   const tag=user+'-'+(mode==='following'?'following':personalize?'personalized':'plain');",
 "   if(mode==='following'){",
 "     if(input.before===321)return {clips:[clip(tag,3),clip(tag,4),clip(tag,4),clip(tag,5)],nextCursor:null};",
 "     return {clips:[0,1,2,3].map(i=>clip(tag,i)),nextCursor:321};",
 "   }",
 "   return {clips:[0,1,2,3].map(i=>clip(tag,i)),nextCursor:null};",
 " }",
 " if(input.op==='shortState')return {social:false,likes:0,commentCount:0};",
 " if(input.op==='shortProfileList')return {clips:[],nextCursor:null};",
 " return {};",
 "}",
 "function Fixture(){",
 " const [uid,setUid]=useState(actors.a);",
 " window.discoveryFixture={switchTo:key=>{actor=key;setUid(actors[key]);},delayNext:ms=>{delayNext=ms;},current:()=>actors[actor]};",
 " return <ShortVideoHome viewer={{uid}} getCurrentViewer={()=>actors[actor]} request={request} endpoint={location.origin} roomLabels={accountLabels.en} onReport={()=>{}} gifts={[]}/>;",
 "}",
 "createRoot(document.getElementById('app')).render(<Fixture/>);"
].join('\n');
const source=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:fixture},bundle:true,minify:true,write:false,outfile:'feed.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const files=new Map(source.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/feed.css"><style>html,body,#app{margin:0;height:100%;display:flex;flex-direction:column}</style><div id="app"></div><script src="/feed.js"></script>';
const media=[],transfers=new Set();let maxConcurrent=0;
const interval=40;
const timer=setInterval(()=>{
 const active=[...transfers].filter(t=>t.readyAt<=performance.now()&&!t.res.destroyed&&!t.res.writableEnded);
 maxConcurrent=Math.max(maxConcurrent,active.length);
 if(!active.length)return;
 const quota=Math.max(1024,Math.floor(kibps*1024*interval/1000/active.length));
 for(const t of active){
  const take=Math.min(quota,t.end-t.pos+1);
  if(take<=0){transfers.delete(t);t.res.end();continue;}
  t.res.write(movie.subarray(t.pos,t.pos+take));t.pos+=take;t.log.bytes+=take;
  if(t.pos>t.end){transfers.delete(t);t.log.completed=true;t.res.end();}
 }
},interval);
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 const m=/^\/shorts\/media\/([ab]-(?:following|personalized|plain)-[0-5])$/.exec(path);
 if(m){
  const range=req.headers.range||'',match=/^bytes=(\d+)-(\d*)$/.exec(range);
  const start=match?Number(match[1]):0,end=match?.[2]?Math.min(movie.length-1,Number(match[2])):movie.length-1;
  if(start<0||start>end){res.writeHead(416,{'Content-Range':'bytes */'+movie.length});res.end();return;}
  const log={id:m[1],at:performance.now(),bytes:0,completed:false};media.push(log);
  res.writeHead(match?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'no-store','Content-Length':String(end-start+1),...(match?{'Content-Range':'bytes '+start+'-'+end+'/'+movie.length}:{})});res.flushHeaders();
  const t={res,log,pos:start,end,readyAt:performance.now()+rtt};transfers.add(t);res.on('close',()=>{transfers.delete(t);if(!log.completed)log.aborted=true;});return;
 }
 if(files.has(path)){res.writeHead(200,{'Content-Type':path.endsWith('.css')?'text/css':'application/javascript'});res.end(files.get(path));return;}
 if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return;}
 res.writeHead(404);res.end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||url.protocol==='data:'||url.protocol==='blob:')return route.continue();external.push(url.origin);return route.abort()});
 await page.addInitScript(()=>{
   try{Object.defineProperty(navigator,'connection',{value:{effectiveType:'3g',saveData:false}});}catch{}
   window.discoveryPlaybackAudit=[];window.discoveryMaxDOM=0;window.discoveryInactiveAuto=0;
   setInterval(()=>{
     const videos=[...document.querySelectorAll('.clipi-feed-scroll video')];
     const active=document.querySelector('.clipi-feed-page[data-active="true"] video');
     window.discoveryMaxDOM=Math.max(window.discoveryMaxDOM,videos.length);
     window.discoveryInactiveAuto=Math.max(window.discoveryInactiveAuto,videos.filter(v=>v!==active&&v.preload==='auto').length);
     const playing=videos.filter(v=>!v.paused&&v.readyState>=2&&v.currentTime>0.05);
     if(playing.some(v=>v!==active)||playing.length>1)window.discoveryPlaybackAudit.push({time:performance.now(),urls:playing.map(v=>v.currentSrc)});
   },50);
 });
 const began=performance.now();await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.discoveryFixture);
 const forYou=page.getByRole('tab',{name:'For You',exact:true}),following=page.getByRole('tab',{name:'Following',exact:true});
 const prefs=page.getByRole('button',{name:'Feed preferences',exact:true});
 const toggle=page.getByRole('button',{name:'Personalize For You',exact:true});
 const logs=()=>page.evaluate(()=>window.discoveryLogs);
 async function waitRequest(match,from=0){
   await page.waitForFunction(({match,from})=>window.discoveryLogs.slice(from).some(r=>Object.entries(match).every(([k,v])=>r[k]===v)),{match,from},{timeout:12000});
 }
 async function moving(id){
   await page.waitForFunction(i=>{
    const active=document.querySelector('.clipi-feed-page[data-active="true"]'),v=active?.querySelector('video'),b=v?.getBoundingClientRect();
    return v?.currentSrc.endsWith('/'+i)&&!v.paused&&v.readyState>=2&&v.currentTime>.08&&b?.top<innerHeight/2&&b.bottom>innerHeight/2&&[...document.querySelectorAll('.clipi-feed-scroll video')].filter(x=>!x.paused&&x.readyState>=2).length===1;
   },id,{timeout:18000}).catch(async error=>{console.error('DISCOVERY_WAIT_FAILED',id,await page.evaluate(()=>({active:document.querySelector('.clipi-feed-page[data-active="true"]')?.textContent?.slice(0,150),videos:[...document.querySelectorAll('.clipi-feed-scroll video')].map(v=>({src:v.currentSrc,paused:v.paused,ready:v.readyState,t:v.currentTime})),logs:window.discoveryLogs})));throw error;});
 }
 async function stopOld(prefix){
   await page.waitForFunction(tag=>[...document.querySelectorAll('.clipi-feed-scroll video')].every(v=>!v.currentSrc.includes('/'+tag)||v.paused),prefix,{timeout:3000});
 }
 async function activePrefix(prefix){
   await page.waitForFunction(tag=>{const v=document.querySelector('.clipi-feed-page[data-active="true"] video');return v?.currentSrc.includes('/'+tag)},prefix);
 }
 async function setDelay(ms){await page.evaluate(v=>window.discoveryFixture.delayNext(v),ms);}
 async function switchActor(actor){await page.evaluate(a=>window.discoveryFixture.switchTo(a),actor);}
 async function jump(index){const before=performance.now();await page.locator('.clipi-feed-scroll').evaluate((l,i)=>l.scrollTo({top:l.clientHeight*i,behavior:'instant'}),index);return before;}
 async function dismissPrefs(){
   const close=page.getByRole('button',{name:'Close',exact:true});
   if(await close.count())await close.first().tap();
   else if(await toggle.isVisible())await prefs.tap();
 }
 await forYou.waitFor();await following.waitFor();
 assert.equal(await forYou.getAttribute('aria-selected'),'true');
 await moving('a-personalized-0');const firstMs=Math.round(performance.now()-began);
 await waitRequest({user:'a',mode:'forYou',personalize:true,before:null});
 // Slow Following must neither keep old For You playing nor overwrite a
 // newer For You catalog after rapid tab reversal, even if abort is ignored.
 await setDelay(1050);const raceStart=(await logs()).length;await following.tap();await stopOld('a-personalized');
 await waitRequest({user:'a',mode:'following'},raceStart);
 const slowIndex=(await logs()).findIndex((r,i)=>i>=raceStart&&r.mode==='following');
 assert.ok(slowIndex>=0);await forYou.tap();await moving('a-personalized-0');await page.waitForTimeout(1150);
 assert.equal(await forYou.getAttribute('aria-selected'),'true');await activePrefix('a-personalized');
 const stale=(await logs())[slowIndex];assert.ok(stale.aborted,'Tab switch aborts obsolete catalog');assert.ok(stale.resolved,'Adversarial stale response delivered');
 // Following has its own list, cursor, deduplication and normal media playback.
 const followingAt=performance.now();await following.tap();await stopOld('a-personalized');await moving('a-following-0');
 const followingMs=Math.round(performance.now()-followingAt);
 assert.equal(await following.getAttribute('aria-selected'),'true');
 const cdp=await page.context().newCDPSession(page),swipeAt=performance.now();
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:130,y:650}]});
 for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:130,y:650-65*i}]});await page.waitForTimeout(20);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await moving('a-following-1');
 const swipeMs=Math.round(performance.now()-swipeAt);
 await page.waitForFunction(()=>{const l=document.querySelector('.clipi-feed-scroll');return Math.abs(l.scrollTop-l.clientHeight)<3});await page.waitForTimeout(550);
 await waitRequest({user:'a',mode:'following',before:321});
 await page.waitForFunction(()=>document.querySelectorAll('.clipi-feed-page').length===6);
 const cursorRows=(await logs()).filter(r=>r.user==='a'&&r.mode==='following'&&r.before===321);assert.equal(cursorRows.length,1,'One cursor fetch only');
 await jump(3);await page.waitForTimeout(70);const rapidAt=await jump(5);await moving('a-following-5');const rapidMs=Math.round(performance.now()-rapidAt);
 assert.equal(await page.locator('.clipi-feed-page').count(),6,'Duplicate IDs removed');
 // Explicit account A opt-out, followed by a raced account switch.
 await forYou.tap();await moving('a-personalized-0');await prefs.tap();
 await toggle.waitFor();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 await setDelay(300);await toggle.tap();await waitRequest({user:'a',mode:'forYou',personalize:false});
 await dismissPrefs();await moving('a-plain-0');
 await setDelay(1050);const accountRaceStart=(await logs()).length;await following.tap();
 await waitRequest({user:'a',mode:'following'},accountRaceStart);
 const accountSlowIndex=(await logs()).findIndex((r,i)=>i>=accountRaceStart&&r.user==='a'&&r.mode==='following');
 await switchActor('b');await stopOld('a-');await moving('b-personalized-0');await page.waitForTimeout(1150);
 assert.equal(await forYou.getAttribute('aria-selected'),'true');await activePrefix('b-personalized');
 const accountStale=(await logs())[accountSlowIndex];assert.ok(accountStale.aborted,'Account change aborts old catalog');assert.ok(accountStale.resolved);
 await prefs.tap();await toggle.waitFor();assert.equal(await toggle.getAttribute('aria-pressed'),'true','Account B has independent default');
 await dismissPrefs();
 // Empty Following never silently substitutes recommendations.
 await following.tap();await stopOld('b-personalized');
 await page.getByText('No videos from followed creators yet',{exact:true}).waitFor();
 assert.equal(await page.locator('.clipi-feed-scroll video').count(),0);
 await page.getByRole('button',{name:'Explore For You',exact:true}).tap();await moving('b-personalized-0');
 await switchActor('a');await stopOld('b-');await moving('a-plain-0');
 await prefs.tap();await toggle.waitFor();assert.equal(await toggle.getAttribute('aria-pressed'),'false','Account A opt-out restored');
 const final=await page.evaluate(()=>({logs:window.discoveryLogs,wrong:window.discoveryPlaybackAudit,maxDOM:window.discoveryMaxDOM,maxInactiveAuto:window.discoveryInactiveAuto}));
 assert.equal(final.maxInactiveAuto,0);assert.ok(final.maxDOM<=4);assert.deepEqual(final.wrong,[]);assert.deepEqual(errors,[]);
 const report={firstMs,followingMs,swipeMs,rapidMs,kibps,rtt,requests:final.logs.length,abortedRequests:final.logs.filter(x=>x.aborted).length,mediaRequests:media.length,uniqueMedia:[...new Set(media.map(m=>m.id))],maxConcurrent,maxDOM:final.maxDOM,maxInactiveAuto:final.maxInactiveAuto,blockedExternal:external.length};
 console.log('PASS PI FEED DISCOVERY '+JSON.stringify(report));
}finally{
 await browser?.close();clearInterval(timer);
 for(const t of transfers)t.res.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(folder,{recursive:true,force:true});
}

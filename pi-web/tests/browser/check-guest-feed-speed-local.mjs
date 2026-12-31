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
const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),clips=[{id:id(1),title:'First',views:0},{id:id(2),title:'Series',kind:'viewer-zero-redirect',seriesPart:1,seriesEpisode:4,seriesSlot:4,ownerPlayback:false,views:0,redirectUrl:'https://dramazivo6856.pinet.com/?series=viewer-zero&episode=viewer-zero-1-4'},{id:id(3),title:'Second',views:0},{id:id(4),title:'Third',views:0}];
const folder=await mkdtemp(join(tmpdir(),'clipi-guest-speed-')),moviePath=join(folder,'movie.mp4');
const ff=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=480x854:rate=24','-t','10','-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-b:v','1100k','-maxrate','1300k','-bufsize','1100k','-g','24','-movflags','+faststart','-an',moviePath],{encoding:'utf8'});assert.equal(ff.status,0,ff.stderr);
const movie=await readFile(moviePath);
const source=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:`
import React from 'react';import {createRoot} from 'react-dom/client';
import GuestShorts from './GuestShorts';import {configureInterface} from './interface-language.mjs';import {accountLabels} from './AccountLabels';
configureInterface('','en',null,accountLabels);
createRoot(document.getElementById('app')).render(<GuestShorts endpoint={location.origin} locale="en" onLocale={()=>{}} busy={false} words={{wait:'Wait',pi:'Sign in'}}/>);
`},bundle:true,minify:true,write:false,outfile:'feed.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},plugins:[{name:'mock-auth',setup(b){b.onResolve({filter:/^\.\/services$/},()=>({path:'mock',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:'export const auth=()=>({currentUser:null});export const firestore=()=>({});export const Alert={alert(){}};export const piSdk=()=>({});export const functions=()=>({});'}))}}]});
const files=new Map(source.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/feed.css"><style>html,body,#app{margin:0;height:100%;display:flex;flex-direction:column}</style><div id="app"></div><script src="/feed.js"></script>';
const requests=[],transfers=new Set();let start=performance.now(),maxActive=0;
const now=()=>Math.round(performance.now()-start);
const timer=setInterval(()=>{const active=[...transfers].filter(t=>t.readyAt<=performance.now()&&!t.res.destroyed&&!t.res.writableEnded);maxActive=Math.max(maxActive,active.length);for(const t of active){const n=Math.min(24576/active.length|0,t.end-t.pos+1);if(n<=0){t.res.end();transfers.delete(t);continue;}t.res.write(movie.subarray(t.pos,t.pos+n));t.pos+=n;t.log.bytes+=n;if(t.pos>t.end){t.res.end();transfers.delete(t);}}},40);
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://local'),p=u.pathname;
 if(p==='/guest/shorts'||p==='/guest/viewer-zero'){const log={p,at:now(),bytes:0};requests.push(log);setTimeout(()=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(p.endsWith('/shorts')?{clips,next:null}:{cards:[]}));},400);return}
 const m=/^\/guest\/shorts\/([^/]+)$/.exec(p);
 if(m){const log={p,at:now(),bytes:0};requests.push(log);if(m[1]===id(2)){res.writeHead(404);res.end();return}
  const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||''),a=match?Number(match[1]):0,b=match?.[2]?Math.min(movie.length-1,Number(match[2])):movie.length-1;
  if(a>b){res.writeHead(416,{'Content-Range':'bytes */'+movie.length});res.end();return}
  res.writeHead(match?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':b-a+1,...(match?{'Content-Range':`bytes ${a}-${b}/${movie.length}`}:{})});res.flushHeaders();
  const t={res,log,pos:a,end:b,readyAt:performance.now()+180};transfers.add(t);res.on('close',()=>transfers.delete(t));return}
 if(p.endsWith('/watch')){res.setHeader('Content-Type','application/json');res.end('{"recorded":true,"views":1}');return}
 if(p==='/'){res.setHeader('Content-Type','text/html');res.end(html);return}if(files.has(p)){res.setHeader('Content-Type',p.endsWith('.css')?'text/css':'application/javascript');res.end(files.get(p));return}
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin||r.request().url().startsWith('data:')?r.continue():r.abort());
 await page.addInitScript(()=>{Object.defineProperty(navigator,'connection',{value:{effectiveType:'3g',saveData:false}});window.maxInactiveAuto=0;setInterval(()=>{const active=document.querySelector('.clipi-feed-page[data-active=true] video');window.maxInactiveAuto=Math.max(window.maxInactiveAuto,[...document.querySelectorAll('.clipi-feed-page video')].filter(v=>v!==active&&v.preload==='auto').length)},40)});
 start=performance.now();await page.goto(origin);
 const moving=async i=>page.waitForFunction(id=>{const v=document.querySelector('.clipi-feed-page[data-active=true] video');return v?.currentSrc.endsWith('/'+id)&&v.readyState>=2&&!v.paused&&v.currentTime>.08},id(i),{timeout:15000});
 await moving(1);const first=now();const atFirst=requests.map(x=>({...x}));await page.waitForTimeout(850);
 const nextAt=now();await page.locator('.clipi-feed-scroll').evaluate(el=>el.scrollTo({top:el.clientHeight*2,behavior:'instant'}));await moving(3);const swipe=now()-nextAt;
 assert.equal(await page.locator('.clipi-series-promotion video').count(),0);
 assert.ok(!requests.some(x=>x.p==='/guest/shorts/'+id(2)));
 assert.equal(requests.filter(x=>x.p==='/guest/shorts').length,1);assert.equal(requests.filter(x=>x.p==='/guest/viewer-zero').length,1);
 assert.deepEqual(errors,[]);
 const report={firstMs:first,swipeMs:swipe,firstRequest:atFirst,requests,maxActive,inactiveAuto:await page.evaluate(()=>window.maxInactiveAuto)};
 console.log('CLIPI_GUEST_SPEED '+JSON.stringify(report));
 if(process.env.CLIPI_REQUIRE_IMPROVED==='1'){
  assert.ok(Math.abs(atFirst.find(x=>x.p==='/guest/shorts').at-atFirst.find(x=>x.p==='/guest/viewer-zero').at)<100,'catalog requests concurrent');
  assert.equal(report.inactiveAuto,0);assert.equal(atFirst.filter(x=>x.p.includes('/'+id(3))).length,0,'not preloading before first frame');
  assert.ok(requests.some(x=>x.p.endsWith(id(3))&&x.at<nextAt),'prewarm next real video even across promotion');
 }
}finally{await browser?.close();clearInterval(timer);for(const t of transfers)t.res.destroy();server.closeAllConnections();await new Promise(r=>server.close(r));await rm(folder,{recursive:true,force:true});}

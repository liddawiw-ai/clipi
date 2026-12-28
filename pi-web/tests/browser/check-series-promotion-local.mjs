import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const video=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=180x320:r=24','-t','5','-c:v','libx264','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']).stdout;
assert.ok(video.length>1000);
const id='1d3282d2-e8eb-417a-bb1c-6588fdb5b28a',grant='/shorts/series-private/'+id+'/'+('a'.repeat(64)),destination='https://dramazivo6856.pinet.com/?series=viewer-zero&episode=viewer-zero-1-4';
const fixture=`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';import {SeriesClipCard} from './ViewerZeroHome';import {configureInterface} from './interface-language.mjs';
configureInterface('','ar');
const q=new URLSearchParams(location.search),owner=q.has('owner'),uid=owner?'pi:founder':'pi:other';
window.currentUid=uid;window.calls=[];
const item={id:'${id}',kind:owner?'viewer-zero-founder':'viewer-zero-redirect',seriesPart:1,seriesEpisode:4,seriesSlot:4,ownerPlayback:owner,redirectUrl:'${destination}',views:11,title:'الهدف التالي: إيفا!'};
function Main(){const [active,setActive]=useState(true);window.deactivate=()=>setActive(false);return <SeriesClipCard item={item} viewer={{uid}} endpoint={location.origin} active={active} muted request={async(p,x)=>{window.calls.push(x);if(x.op==='shortSeriesOpen')return {playbackUrl:'${grant}'};return {recorded:true,views:12}}}/>};
createRoot(document.getElementById('app')).render(<Main/>);
`;
const output=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:fixture},bundle:true,write:false,outfile:'fixture.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.jpg':'dataurl','.png':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},plugins:[{name:'mock-firebase',setup(b){b.onResolve({filter:/^\.\/services$/},()=>({path:'mock',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:'export const auth=()=>({currentUser:{uid:window.currentUid,getIdToken:async()=> "fixture-founder-token"}});'}))}}]});
const files=new Map(output.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="app"></div><script src="/fixture.js"></script>';
const b=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
try{
 const page=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const req=r.request(),u=new URL(req.url());
  if(u.hostname==='pinet.fixture')return r.fulfill({contentType:'text/html',body:'<iframe style="width:390px;height:844px" src="https://clipi.fixture/?owner"></iframe>'});
  if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});
  if(files.has(u.pathname))return r.fulfill({contentType:u.pathname.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(files.get(u.pathname))});
  requests.push({path:u.pathname,auth:req.headers().authorization});
  if(u.pathname===grant&&req.headers().authorization==='Bearer fixture-founder-token')return r.fulfill({headers:{'Content-Type':'video/mp4','Content-Length':String(video.length)},body:video});
  return r.fulfill({status:404,body:'Not found'});
 });
 await page.goto('https://clipi.fixture/');
 await page.getByRole('link',{name:'تابع القصة على DramaZivo'}).waitFor();
 assert.equal(await page.getByRole('link').getAttribute('href'),destination);
 assert.equal(await page.locator('video').count(),0);
 assert.doesNotMatch(await page.locator('body').innerText(),/مدفوعة|🔒|مجانية/);
 assert.equal(await page.locator('.clipi-series-promotion-art').evaluate(el=>el.complete&&el.naturalWidth>0),true);
 assert.ok(!requests.some(x=>x.path.includes('/shorts/')));
 // A cross-site app with all third-party cookies denied; only the verified
 // bearer media response can succeed. The actual video must play.
 await page.goto('https://pinet.fixture/');const frame=page.frameLocator('iframe');
 await frame.getByRole('button',{name:'▶ مشاهدة الحلقة'}).click();
 await frame.locator('video').waitFor();
 await frame.locator('video').evaluate(el=>new Promise((resolve,reject)=>{const end=Date.now()+12000;const t=setInterval(()=>{if(el.readyState>=2&&el.currentTime>.1&&!el.paused){clearInterval(t);resolve(true)}else if(Date.now()>end){clearInterval(t);reject(Error('never played'))}},100)}));
 assert.match(await frame.locator('video').getAttribute('src'),/^blob:/);
 assert.equal(requests.filter(x=>x.path===grant&&x.auth==='Bearer fixture-founder-token').length,1);
 await frame.locator('body').evaluate(()=>window.deactivate());
 await frame.getByRole('button',{name:'▶ مشاهدة الحلقة'}).waitFor();assert.equal(await frame.locator('video').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: cinema promotion preserves exact destination without paid/free label or private media; owner video plays with verified bearer inside third-party iframe without cookies, removed on deactivation.');
}finally{await b.close()}

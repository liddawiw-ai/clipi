// Actual home feed with SDK/account endpoint fixture; no external calls.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {build} from 'esbuild';
const root=new URL('../../',import.meta.url);
const bundle=await build({absWorkingDir:root.pathname,stdin:{resolveDir:root.pathname,loader:'jsx',contents:`
import React from 'react';import {createRoot} from 'react-dom/client';
import {ShortVideoHome} from './ShortVideoHome';
import {configureInterface} from './interface-language.mjs';
import {accountLabels} from './AccountLabels';
configureInterface('', 'en', null, accountLabels);
let actual='founder',rendered='founder',failed=false,held=null,followed=new Set(['already']);
window.calls=[];window.liveClicks=0;window.followChanges=0;
const request=async(path,body)=>{
 const uid=actual;
 if(body.op==='shortOfficialState'){
  window.calls.push({uid,op:body.op});
  if(uid==='founder'&&!failed){failed=true;throw Error('temporary network');}
  if(uid==='held')return new Promise(resolve=>{window.releaseHeld=()=>resolve({available:true,following:false});});
  return uid==='founder'?{available:false,ownProfile:true}:uid==='unavailable'?{available:false}:{available:true,following:followed.has(uid)};
 }
 if(body.op==='shortOfficialFollow'){window.calls.push({uid,op:body.op});followed.add(uid);return {available:true,following:true};}
 if(body.op==='shortList'||body.op==='shortRandom')return {clips:[]};
 if(body.op==='shortState')return {reaction:null};
 return {};
};
const app=createRoot(document.getElementById('app'));
function render(){app.render(<ShortVideoHome key={rendered} viewer={rendered?{uid:rendered,name:rendered,avatar:''}:null} getCurrentViewer={()=>actual} request={request} endpoint={location.origin} roomLabels={accountLabels.en} gifts={[]} onOpenLive={()=>window.liveClicks++} onFollowChange={()=>window.followChanges++}/>);}
window.switchAuth=(uid,commit=true)=>{actual=uid;if(commit){rendered=uid;render();}};
window.commitAuth=()=>{rendered=actual;render();};
render();
`},bundle:true,minify:true,write:false,outfile:'test.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.png':'dataurl','.jpg':'dataurl','.gif':'dataurl','.mp3':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const files=new Map(bundle.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const server=createServer((req,res)=>{
 if(files.has(req.url)){res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css':'application/javascript');return res.end(files.get(req.url));}
 res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/test.css"><style>html,body,#app{margin:0;height:100%;display:flex;flex-direction:column}</style><div id="app"></div><script src="/test.js"></script>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 const banner=page.locator('[data-feed-official="true"]');
 await page.waitForFunction(()=>window.calls?.filter(c=>c.uid==='founder'&&c.op==='shortOfficialState').length>=1);
 assert.equal(await banner.count(),0,'Founder hidden even during failed first check');
 await page.waitForFunction(()=>window.calls.filter(c=>c.uid==='founder'&&c.op==='shortOfficialState').length>=2);
 assert.equal(await banner.count(),0);
 await page.locator('.clipi-feed-live').tap();assert.equal(await page.evaluate(()=>window.liveClicks),1,'Real Go Live preserved for founder');
 await page.evaluate(()=>window.switchAuth('follower'));
 await banner.waitFor();
 assert.match(await banner.innerText(),/Go Live Clipi Official/);
 await page.evaluate(()=>window.switchAuth('founder',false)); // stale rendered button
 await banner.tap();
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.op==='shortOfficialFollow').length),0,'Stale banner cannot follow from switched identity');
 await page.evaluate(()=>window.commitAuth());await banner.waitFor({state:'detached'});
 await page.evaluate(()=>window.switchAuth('held'));
 await page.waitForFunction(()=>!!window.releaseHeld);
 await page.evaluate(()=>window.switchAuth('founder'));
 await page.evaluate(()=>window.releaseHeld());
 await page.waitForTimeout(200);assert.equal(await banner.count(),0,'Stale available response cannot show for founder');
 await page.evaluate(()=>window.switchAuth('follower'));await banner.waitFor();await banner.tap();
 await banner.waitFor({state:'detached'});
 assert.deepEqual(await page.evaluate(()=>window.calls.filter(c=>c.op==='shortOfficialFollow').map(c=>c.uid)),['follower']);
 assert.equal(await page.evaluate(()=>window.followChanges),1);
 for(const uid of ['already','unavailable',null]){
  await page.evaluate(uid=>window.switchAuth(uid),uid);await page.waitForTimeout(150);assert.equal(await banner.count(),0);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS actual feed: founder hidden including retry, normal Go Live still active, other user can follow, delayed account switch cannot expose banner or follow wrong account, followed/unavailable/guest hidden');
}finally{await browser.close();await new Promise(r=>server.close(r))}

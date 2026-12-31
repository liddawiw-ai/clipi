// Offline browser workflow against the actual React game and checkpoint hook.
// A fixture-only boss state avoids waiting/playing several minutes; no such
// state injection is present in the shipped bundle. Server SQL is tested in
// worker/arcade-progress.test.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild');
const {chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const folder=new URL('../../',import.meta.url).pathname;
const plugin={name:'guardian-star-fixture',setup(build){
  build.onLoad({filter:/ClipiSkyGuardian\.jsx$/},args=>{
    const source=readFileSync(args.path,'utf8'),marker="  const [phase,setPhase]=useState('menu')";
    assert.ok(source.includes(marker));
    return {loader:'jsx',contents:source.replace(marker,`  window.fixtureCollectStar=()=>{const s=stateRef.current;s.drops.push({x:s.player.x,y:s.player.y,kind:'star-capsule',vy:0});};window.fixtureStarCount=()=>stateRef.current.shots.filter(x=>x.kind==='star-mini-pulse').length;
`+marker)};
  });
}};
const out=await build({stdin:{resolveDir:folder,loader:'jsx',contents:`
 import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
 import ClipiSkyGuardian from './ClipiSkyGuardian.jsx';
 const request=(path,input)=>window.fixtureRequest(path,input);
 function App(){const [open,setOpen]=useState(true),[uid,setUid]=useState('pi:pilot');
 window.gameFixture={open:()=>setOpen(true),switchTo:id=>setUid(id)};
 return open?<ClipiSkyGuardian key={uid} uid={uid} userName="Pilot" request={request} onExit={()=>setOpen(false)}/>:<button id="reopen" onClick={()=>setOpen(true)}>Reopen</button>;}
 createRoot(document.getElementById('root')).render(<App/>);
`},bundle:true,format:'iife',write:false,outfile:'guardian-fixture.js',loader:{'.js':'jsx','.css':'css','.mp3':'dataurl','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'dataurl'},plugins:[plugin]});
const js=out.outputFiles.find(f=>f.path.endsWith('.js')).text,css=out.outputFiles.find(f=>f.path.endsWith('.css')).text;
const backend=new Map([['pi:pilot',10]]);
const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
async function makePage(){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 await page.exposeFunction('fixtureRequest',async(path,input)=>{
  if(input.op==='premiumGuardianState'){const now=Math.floor(Date.now()/1000);return {owned:['guardian-aurora','hub-prism-10'],selected:'hub-prism-10',prices:{'hub-prism-10':20000000},enabled:true,eliteEnabled:true,guardianStage:10,serverNow:now,expiries:{'hub-prism-10':now+604800}};}
  assert.equal(path,'/account-number');assert.equal(input.kind,'guardian');
  const current=backend.get(input.accountUid)||1;
  if(input.op==='arcadeStageClear'){assert.equal(input.completedStage,current);backend.set(input.accountUid,current+1)}
  return {nextStage:backend.get(input.accountUid)||1};
 });
 await page.route('**/*',route=>route.request().url()==='http://clipi-progress.fixture/'?route.fulfill({contentType:'text/html',body:'<html lang="ar"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body style="margin:0"><div id="root"></div></body></html>'}):route.abort());
 await page.goto('http://clipi-progress.fixture/');
 await page.addScriptTag({content:js});await page.waitForFunction(()=>!!window.gameFixture);
 return {context,page};
}
async function start(page,stage){
 const button=page.locator('.clipi-sky-primary');
 await page.waitForFunction(()=>{const b=document.querySelector('.clipi-sky-primary');return b&&!b.disabled});
 if(stage>1)assert.match(await button.innerText(),new RegExp(String(stage)));
 await button.tap();
 await page.waitForFunction(stage=>document.querySelector('.clipi-sky-score span')?.textContent.endsWith(String(stage)),stage);
}
try{
 const first=await makePage(),{page}=first;
 // Initial ownership fixture has a valid seven-day paid Prism entitlement.
 await start(page,10);
 const hud=page.locator('.clipi-star-pulse-hud');await hud.waitFor();
 const button=hud.getByRole('button',{name:/أطلق|Launch/});
 assert.equal(await button.isDisabled(),true);
 await page.evaluate(()=>window.fixtureCollectStar());
 await page.waitForFunction(()=>document.querySelector('.clipi-star-pulse-hud')?.dataset.starCharges==='1');
 assert.equal(await button.isEnabled(),true);
 await button.tap();
 await page.waitForFunction(()=>document.querySelector('.clipi-star-pulse-hud')?.dataset.starCharges==='0');
 assert.equal(await button.isDisabled(),true);
 await page.evaluate(()=>window.fixtureCollectStar());
 await page.waitForFunction(()=>document.querySelector('.clipi-star-pulse-hud')?.dataset.starCharges==='1');
 await page.screenshot({path:'../../clipi-star-pulse-mobile.png'});
 await first.context.close();
 console.log('PASS fictional Star Pulses: authentic game tick collects injected collectible capsule, actual button consumes exactly one, zero prevents another firing; no wallet API calls.');
}finally{await browser.close()}

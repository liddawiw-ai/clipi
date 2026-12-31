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
const plugin={name:'guardian-boss-fixture',setup(build){
  build.onLoad({filter:/ClipiSkyGuardian\.jsx$/},args=>{
    const source=readFileSync(args.path,'utf8'),marker='  const [phase,setPhase]=useState(\'menu\')';
    assert.ok(source.includes(marker));
    return {loader:'jsx',contents:source.replace(marker,`  window.fixtureWin=()=>{const s=stateRef.current;s.elapsed=s.rules.waveDuration*waveCount;s.hearts=3;s.enemies=[];s.rocks=[];s.hostile=[];s.boss={x:s.player.x,y:180,hp:1,max:1,phase:3,shieldFor:0};s.shots=[{x:s.player.x,y:180,vx:0,vy:-50,damage:2}];};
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
const backend=new Map([['pi:pilot',5]]);
const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
async function makePage(){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 await page.exposeFunction('fixtureRequest',async(path,input)=>{
  if(input.op==='premiumGuardianState')return {owned:['hero'],selected:'hero',prices:{},enabled:false};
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
 await start(page,5);
 await page.evaluate(()=>window.fixtureWin());
 await page.waitForFunction(()=>localStorage.getItem('clipi.arcade.progress.v1.guardian.pi%3Apilot')==='6');
 // Exit during the victory animation: progress is already committed locally.
 await page.locator('.clipi-sky-exit').tap();await page.locator('#reopen').tap();
 await start(page,6);
 await page.locator('.clipi-sky-exit').tap();await page.locator('#reopen').tap();
 await start(page,6); // exiting an unfinished stage does not unlock another
 await page.waitForTimeout(100);
 assert.equal(backend.get('pi:pilot'),6);
 await first.context.close();
 const second=await makePage();await start(second.page,6); // no browser cache
 await second.page.evaluate(()=>window.gameFixture.switchTo('pi:other'));
 await start(second.page,1); // account isolation in same browser
 await second.context.close();
 console.log('PASS MOBILE GUARDIAN: authenticated saved stage 5, actual boss-hit handler saves stage 6 before exit, reopens at 6, partial round remains 6, fresh browser recovers 6, another account starts 1');
}finally{await browser.close()}

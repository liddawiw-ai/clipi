// Standalone browser fixture: verifies ArenaVoice's explicit UI consent and
// delegation to already authenticated room-control stubs; not physical RTC.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild');
const {chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const folder=new URL('../../',import.meta.url).pathname;
const out=await build({stdin:{resolveDir:folder,loader:'jsx',contents:`
 import React,{useState} from 'react';
 import {createRoot} from 'react-dom/client';
 import ArenaVoice from './ArenaVoice.jsx';
 window.calls=[];
 function App(){
 const [owner,setOwner]=useState(false),[eligible,setEligible]=useState(false),[waiting,setWaiting]=useState(false),[micOn,setMicOn]=useState(false),[muted,setMuted]=useState(false);
 window.fixture={join:()=>setOwner(true),approve:()=>{setWaiting(false);setEligible(true)},mute:()=>setMuted(true),leave:()=>setOwner(false)};
 return <header className="ca-top"><ArenaVoice participant={owner} voice={{eligible,muted,waiting,canRequest:true,mediaControls:{micOn,mic:async()=>{window.calls.push(micOn?'mute':'enable');setMicOn(v=>!v)}},onRequest:async()=>{window.calls.push('request');setWaiting(true)},onCancel:async()=>{window.calls.push('cancel');setWaiting(false)}}}/></header>;
 }
 createRoot(document.getElementById('root')).render(<App/>);
`},bundle:true,format:'iife',write:false,outfile:'voice-fixture.js',loader:{'.css':'css'}});
const js=out.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css=out.outputFiles.find(f=>f.path.endsWith('.css')).text;
const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.setContent('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body><div id="root"></div></body></html>');
 await page.addScriptTag({content:js});await page.waitForFunction(()=>!!window.fixture);
 const root=page.getByTestId('arena-voice');
 assert.equal(await root.count(),0);
 await page.evaluate(()=>window.fixture.join());await root.waitFor();
 const toggle=page.getByTestId('arena-voice-toggle'),confirm=page.getByTestId('arena-voice-confirm');
 const state=()=>root.getAttribute('data-state'),calls=()=>page.evaluate(()=>window.calls);
 assert.equal(await state(),'request');
 await toggle.tap();await confirm.waitFor();assert.deepEqual(await calls(),[]);
 await confirm.tap();await page.waitForFunction(()=>document.querySelector('[data-testid="arena-voice"]')?.dataset.state==='waiting');
 assert.deepEqual(await calls(),['request']);
 await page.evaluate(()=>window.fixture.approve());await page.waitForFunction(()=>document.querySelector('[data-testid="arena-voice"]')?.dataset.state==='off');
 assert.deepEqual(await calls(),['request']); // approval must not open the mic
 await toggle.tap();await confirm.waitFor();assert.deepEqual(await calls(),['request']);
 await confirm.tap();await page.waitForFunction(()=>document.querySelector('[data-testid="arena-voice"]')?.dataset.state==='on');
 assert.deepEqual(await calls(),['request','enable']);
 await toggle.tap();await page.waitForFunction(()=>document.querySelector('[data-testid="arena-voice"]')?.dataset.state==='off');
 assert.deepEqual(await calls(),['request','enable','mute']);
 await page.evaluate(()=>window.fixture.mute());await page.waitForFunction(()=>document.querySelector('[data-testid="arena-voice"]')?.dataset.state==='locked');
 assert.equal(await toggle.isDisabled(),true);
 await page.evaluate(()=>window.fixture.leave());await root.waitFor({state:'detached'});
 assert.deepEqual(await calls(),['request','enable','mute']);
 console.log('PASS MOBILE ARENA VOICE: spectator hidden; request explicit; approved seat silent; explicit enable; mute; host lock; no extra capture');
}finally{await browser.close();}

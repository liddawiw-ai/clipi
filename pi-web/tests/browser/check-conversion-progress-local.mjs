// Synthetic owner-only My Videos entrypoint in a real mobile Chromium viewport.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const fixture=`
import React from 'react';import {createRoot} from 'react-dom/client';
import ProfileShorts from './ProfileShorts';import {configureInterface} from './interface-language.mjs';
import {accountLabels} from './AccountLabels';
configureInterface('','en',null,accountLabels);
window.statusItems=[
 {id:'q',title:'Queued episode',state:'processing',phase:'queued',queuePosition:2,percent:null},
 {id:'p',title:'Preparing episode',state:'processing',phase:'preparing',percent:null},
 {id:'m',title:'Measured episode',state:'processing',phase:'encoding',percent:43},
 {id:'u',title:'Unknown duration',state:'processing',phase:'encoding',percent:null},
 {id:'s',title:'Publishing episode',state:'processing',phase:'publishing',percent:null},
 {id:'r',title:'Ready episode',state:'ready',phase:'ready',percent:100},
 {id:'f',title:'Failed episode',state:'failed',phase:'failed',percent:null,canRetry:true}
];
async function request(_path,input){if(input.op==='shortPiStatus')return {items:window.statusItems.map(x=>({...x}))};if(input.op==='shortProfileList')return {clips:[],canDelete:true,nextCursor:null};if(input.op==='shortPiRetry')return {state:'processing'};return {};}
createRoot(document.getElementById('app')).render(<ProfileShorts request={request} endpoint={location.origin} playerProps={{viewer:{uid:'pi:owner'},roomLabels:accountLabels.en,gifts:[]}}/>);
`;
const source=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:fixture},bundle:true,minify:true,write:false,outfile:'fixture.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const files=new Map(source.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const browser=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="app"></div><script src="/fixture.js"></script>'});
   if(files.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(files.get(path))});
   return route.abort();
 });
 await page.addInitScript(()=>{const original=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>original(fn,ms===10000?80:ms,...args);});
 await page.goto('https://clipi.fixture/');
 const list=page.getByRole('list',{name:'Video upload status'});
 await list.waitFor();
 const row=title=>list.getByRole('listitem').filter({hasText:title});
 assert.match(await row('Queued episode').innerText(),/Waiting in conversion queue.*Queue position 2/);
 assert.match(await row('Preparing episode').innerText(),/Preparing the file on the server/);
 assert.equal(await row('Measured episode').locator('progress').getAttribute('value'),'43');
 assert.equal(await row('Unknown duration').locator('progress').count(),0);
 assert.equal(await row('Publishing episode').locator('progress').count(),0);
 assert.match(await row('Publishing episode').innerText(),/Publishing video/);
 assert.equal(await row('Ready episode').locator('progress').getAttribute('value'),'100');
 assert.equal(await row('Failed episode').locator('progress').count(),0);
 assert.equal(await row('Failed episode').getByRole('button',{name:/retry/i}).count(),1);
 await page.evaluate(()=>{window.statusItems[2].percent=67;});
 await page.waitForFunction(()=>[...document.querySelectorAll('progress')].some(el=>el.value===67),null,{timeout:5000});
 assert.deepEqual(errors,[]);console.log('PASS actual mobile Pi My Videos: queued, preparing, 43→67 measured poll, unknown/publishing indeterminate, true 100, failed retry');
}finally{await browser.close();}

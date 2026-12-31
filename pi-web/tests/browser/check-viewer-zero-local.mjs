import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const input=readFileSync(process.env.CLIPI_EDITOR_INPUT),output=readFileSync(process.env.CLIPI_EDITOR_VIDEO),poster=readFileSync(process.env.CLIPI_EDITOR_POSTER);
const fixture=`
import React from 'react';import {createRoot} from 'react-dom/client';import ViewerZero from './ViewerZero';import {configureInterface} from './interface-language.mjs';import {accountLabels} from './AccountLabels';
configureInterface('','en',null,accountLabels);
const params=new URLSearchParams(location.search),founder=params.has('founder'),uid=founder?'pi:founder':'pi:viewer',owner=params.has('ordinary')?'pi:ordinary':'pi:founder';
window.currentUid=uid;window.calls=[];window.payments=[];window.unlocked=false;window.seriesStatus=null;window.dialogs=[];
function catalog(){
 const titles=['The Disappearance','The Organization','The Truth'];
 return {visible:owner==='pi:founder',founder,parts:titles.map((title,i)=>({part:i+1,titleEn:title,titleAr:title,price:5,unlocked:founder||i===0&&window.unlocked,pending:false,episodes:Array.from({length:20},(_,j)=>({slot:i*20+j+1,episode:j+1,title:'',free:i===0&&j<2,published:[1,3,21].includes(i*20+j+1),locked:!founder&&!(i===0&&(window.unlocked||j<2)),revision:null}))}))};
}
async function request(path,input){window.calls.push(input);
 if(input.op==='viewerZeroCatalog')return catalog();
 if(input.op==='viewerZeroPlay')return {url:'/viewer-zero/media/'+input.slot+'/'+('a'.repeat(64)),poster:'/viewer-zero/media/'+input.slot+'/'+('a'.repeat(64))+'?poster=1'};
 if(input.op==='viewerZeroQuote')return {id:'order',part:input.part,price:5000000};
 if(input.op==='shortEditList')return {items:[]};
 if(input.op==='shortEditBegin'){window.begin=input;return {id:input.id,state:'uploading',partSize:8388608};}
 if(input.op==='shortEditFinish'){window.seriesStatus={id:input.id,state:'preview_ready',phase:'preview',previewReady:true,previewUrl:'/shorts/editor-preview/'+input.id,posterUrl:'/shorts/editor-preview/'+input.id+'?poster=1'};return {id:input.id,state:'processing'};}
 if(input.op==='shortEditStatus')return window.seriesStatus||{id:input.id,state:'uploading',phase:'uploading'};
 if(input.op==='shortEditPublish'){window.published=input.id;return {id:input.id,clip:{id:input.id},seriesSlot:window.begin.seriesSlot,state:'ready'};}
 return {};
}
createRoot(document.getElementById('app')).render(<ViewerZero owner={owner} viewer={{uid,displayName:'Fixture'}} request={request} endpoint={location.origin} getToken={async()=> 'fixture'} locale={params.has('ar')?'ar':'en'}/>);
`;
const source=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:fixture},bundle:true,minify:true,write:false,outfile:'series.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},plugins:[{name:'mock-pi-sdk-only',setup(b){b.onResolve({filter:/^\.\/services$/},()=>({path:'services-fixture',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:'export const auth=()=>({currentUser:{uid:window.currentUid,getIdToken:async()=> "fixture"}});export const piSdk=()=>({authenticate:async()=>({user:{uid:window.currentUid.slice(3)},accessToken:"fixture"}),createPayment:async(data,callbacks)=>{window.payments.push(data);await callbacks.onReadyForServerApproval("test-payment");window.unlocked=true;await callbacks.onReadyForServerCompletion("test-payment","fake-tx");}});'}))}}]});
const files=new Map(source.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const browser=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/series.css"><div id="app"></div><script src="/series.js"></script>'});
  if(files.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(files.get(path))});
  if(path==='/account-number'){const p=req.postDataJSON();return route.fulfill({json:p.op==='viewerZeroApprove'?{approved:true}:{completed:true}});}
  if(path.startsWith('/shorts/editor-upload/')){assert.equal(req.headers().authorization,'Bearer fixture');return route.fulfill({json:{partNumber:1,etag:'fixture-tag'}});}
  if(path.startsWith('/shorts/editor-preview/')||path.startsWith('/viewer-zero/media/')){if(path.includes('/end/'))return route.fulfill({json:{closed:true}});const data=url.searchParams.get('poster')==='1'?poster:output;return route.fulfill({headers:{'Content-Type':url.searchParams.get('poster')==='1'?'image/jpeg':'video/mp4','Content-Length':String(data.length)},body:data});}
  return route.abort();
 });
 await page.goto('https://clipi.fixture/?ordinary');
 assert.equal(await page.getByRole('button',{name:/VIEWER ZERO/}).count(),0);
 await page.goto('https://clipi.fixture/');
 await page.getByRole('button',{name:/VIEWER ZERO/}).click();
 assert.equal(await page.locator('.viewer-zero-grid article').count(),20);
 assert.equal(await page.getByText('Free',{exact:true}).count(),2);
 assert.equal(await page.getByText('Locked',{exact:true}).count(),18);
 assert.ok(await page.getByText('5 Pi one-time unlock for this part',{exact:true}).isVisible());
 assert.ok(await page.getByText('2 / 20 episodes published',{exact:true}).isVisible());
 assert.equal(await page.getByRole('button',{name:'Add episode'}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Not published yet'}).count(),18);
 await page.getByRole('button',{name:'🔒 Unlock part'}).click();
 await page.getByRole('dialog',{name:'Unlock part'}).waitFor();
 assert.ok(await page.getByText('Pay 5 Pi to watch the remaining episodes of this part').isVisible());
 assert.ok(await page.getByText('1 paid episodes published now. Unpublished episodes become available when added.').isVisible());
 await page.getByRole('button',{name:'Pay 5 Pi',exact:true}).click();
 await page.waitForFunction(()=>window.payments.length===1);
 const pay=(await page.evaluate(()=>window.payments))[0];assert.equal(pay.amount,5);assert.equal(pay.metadata.kind,'viewer_zero_part');assert.equal(pay.metadata.part,1);
 await page.getByText('Part unlocked',{exact:true}).waitFor();
 assert.equal(await page.getByText('Unlocked',{exact:true}).count(),18);
 await page.getByRole('tab',{name:/Part 2/}).click();assert.equal(await page.getByText('Free',{exact:true}).count(),0);
 await page.getByRole('tab',{name:/Part 3/}).click();assert.equal(await page.getByText('Free',{exact:true}).count(),0);
 await page.getByRole('tab',{name:/Part 1/}).click();await page.getByRole('button',{name:'▶ Watch'}).first().click();await page.locator('video').waitFor();
 assert.match(await page.locator('video').getAttribute('src'),/viewer-zero\/media\/1/);
 await page.getByRole('button',{name:'Close player'}).click();
 await page.goto('https://clipi.fixture/?founder');await page.getByRole('button',{name:/VIEWER ZERO/}).click();
 for(let i=1;i<=3;i++){
  await page.getByRole('tab',{name:new RegExp('Part '+i)}).click();
  assert.equal(await page.getByText('Free',{exact:true}).count(),i===1?2:0);
  assert.equal(await page.getByText('Paid for viewers · Available to founder',{exact:true}).count(),i===1?18:20);
  assert.ok(await page.getByText('5 Pi for viewers · Available to founder',{exact:true}).isVisible());
  assert.equal(await page.getByText('Unlocked',{exact:true}).count(),0);
 }
 await page.getByRole('tab',{name:/Part 1/}).click();
 await page.getByRole('button',{name:'Add episode'}).first().click();await page.getByRole('heading',{name:'Advanced video editor'}).waitFor();
 await page.locator('input[type=file][accept="video/*"]').setInputFiles([{name:'episode.mp4',mimeType:'video/mp4',buffer:input}]);
 await page.getByText('1 · episode.mp4',{exact:true}).waitFor({timeout:15000});
 assert.equal(await page.getByRole('switch',{name:'Allow video downloads'}).isChecked(),false);
 assert.equal(await page.getByRole('switch',{name:'Allow video downloads'}).isDisabled(),true);
 await page.getByRole('checkbox',{name:/permission to use all uploaded media/}).check();
 await page.getByRole('button',{name:'Render final preview',exact:true}).click();
 await page.getByRole('heading',{name:'Final preview before publishing'}).waitFor({timeout:15000}).catch(async e=>{console.error(await page.locator('body').innerText(),await page.evaluate(()=>window.calls),errors);throw e});
 const begin=await page.evaluate(()=>window.begin);assert.equal(begin.seriesSlot,2);assert.equal(begin.seriesRevision,null);assert.equal(begin.allowDownload,false);
 assert.equal(await page.evaluate(()=>window.published),undefined);
 await page.getByRole('button',{name:'Publish this preview',exact:true}).click();
 await page.waitForFunction(()=>!!window.published);
 for(const founder of [true,false]){
  await page.goto('https://clipi.fixture/?ar'+(founder?'&founder':''));
  await page.getByRole('button',{name:/VIEWER ZERO/}).click();
  for(let i=1;i<=3;i++){
   await page.getByRole('tab',{name:new RegExp('الجزء '+i)}).click();
   assert.equal(await page.getByText('مجانية',{exact:true}).count(),i===1?2:0);
   assert.equal(await page.getByText(founder?'مدفوعة للمستخدمين • متاحة للمؤسس':'مقفلة',{exact:true}).count(),i===1?18:20);
   assert.ok(await page.getByText(founder?'5 Pi للمستخدمين • متاح للمؤسس':'٥ Pi مرة واحدة لفتح الجزء',{exact:true}).isVisible());
   assert.equal(await page.getByRole('button',{name:'لم تُنشر بعد'}).count(),i===1?18:i===2?19:20);
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS real mobile series component, founder profile only, two free slots, locked modal/5 Pi SDK synthetic, protected playback, owner upload/preview/series-only publish');
} finally {await browser.close();}

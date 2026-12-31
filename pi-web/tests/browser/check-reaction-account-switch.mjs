import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';

// Render the actual feed using an auth identity that can change independently
// of React. Hold avatar compression at its actual async Image.decode step.
const root=new URL('../../',import.meta.url);
const bundle=await build({stdin:{resolveDir:root.pathname,loader:'jsx',contents:`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {ShortVideoHome} from './ShortVideoHome';
import {configureInterface} from './interface-language.mjs';
import {accountLabels} from './AccountLabels';
configureInterface('', 'en', null, accountLabels);
const clip={id:'shared-clip',owner:'creator',photoCount:1,title:'Account switch test'};
let uid='A',rendered='A',largeAvatar=false;
const reactions=new Map(),preferences=new Map(),writes=[];
window.writes=writes;window.stateReads=[];
const decode=Image.prototype.decode;
Image.prototype.decode=function(){if(this.src.startsWith('data:image/png;base64,AAAA'))return new Promise((resolve,reject)=>{window.releaseProfile=()=>{window.releaseProfile=null;reject(Error('fixture decode finished'));};});return decode.call(this);};
function state(){const reaction=reactions.get(uid)||null;return {owner:'creator',social:true,likes:Number(!!reaction),reaction,commentCount:0,reactionCounts:{like:Number(reaction==='like'),love:Number(reaction==='love'),wow:Number(reaction==='wow')},reactionPreference:preferences.get(uid)??null};}
async function request(path,body,signal){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  if(body.op==='shortList')return {clips:[clip]};
  if(body.op==='shortState'){window.stateReads.push(uid);return state();}
  if(body.op==='shortComments')return {comments:[],count:0,social:true};
  if(body.op==='shortReactions')return {items:[{uid:'reactor',name:'Public Reader',reaction:body.kind,canFollow:true,following:false,publicReaction:true}],nextCursor:null,ownPublic:preferences.get(uid)===true};
  if(body.op==='shortReaction'){writes.push({uid,body});reactions.set(uid,body.reaction);if(typeof body.publicPreference==='boolean')preferences.set(uid,body.publicPreference);return state();}
  if(body.op==='shortProfileFollow'){writes.push({uid,body});return {following:body.following};}
  return {};
}
const app=createRoot(document.getElementById('app'));
function render(){app.render(<ShortVideoHome viewer={{uid:rendered,name:rendered,avatar:largeAvatar?'data:image/png;base64,'+'A'.repeat(40000):'👤'}} getCurrentViewer={()=>uid} request={request} endpoint={location.origin} roomLabels={accountLabels.en} gifts={[]}/>);}
window.switchAuth=(next,commit=true)=>{uid=next;if(commit){rendered=next;largeAvatar=false;render();}};
window.commitAuth=()=>{rendered=uid;largeAvatar=false;render();};
window.holdAvatar=()=>{largeAvatar=true;render();};
render();
`},bundle:true,write:false,minify:true,outfile:'test.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.png':'dataurl','.jpg':'dataurl','.gif':'dataurl','.mp3':'dataurl','.webp':'dataurl','.glb':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}}); 
const files=new Map(bundle.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const photo=await readFile(new URL('assets/arena/ludo.jpg',root));
const server=createServer((req,res)=>{
  if(req.url.startsWith('/shorts/media/')){res.setHeader('Content-Type','image/jpeg');return res.end(photo);}
  if(files.has(req.url)){res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css':'application/javascript');return res.end(files.get(req.url));}
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/test.css"><style>html,body,#app{margin:0;height:100%;display:flex;flex-direction:column}</style><div id="app"></div><script src="/test.js"></script>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));let prompts=0;
  page.on('dialog',async d=>{prompts++;if(prompts===1)await d.accept();else await d.dismiss();});
  await page.goto('http://127.0.0.1:'+server.address().port);
  const button=name=>page.getByRole('button',{name,exact:true});
  const waitState=uid=>page.waitForFunction(uid=>window.stateReads?.includes(uid),uid);
  const waitWrites=n=>page.waitForFunction(n=>window.writes?.length===n,n);
  await waitState('A');await button('Like').tap();await waitWrites(1);
  await page.waitForFunction(()=>window.writes[0].body.publicPreference===true);
  assert.equal(prompts,1);
  await page.evaluate(()=>window.switchAuth('B'));
  await waitState('B');await button('Like').tap();await waitWrites(2);
  assert.deepEqual(await page.evaluate(()=>window.writes.map(w=>[w.uid,w.body.publicPreference,w.body.publicReaction])),[['A',true,true],['B',false,false]]);
  assert.equal(prompts,2,'B has its own consent');
  // On account A, begin changing a reaction while its avatar is decoding.
  // Switch the real auth identity before committing the React render.
  await page.evaluate(()=>window.switchAuth('A'));
  await button('Unlike').waitFor();await page.evaluate(()=>window.holdAvatar());
  await button('Comments').tap();const panel=page.getByTestId('short-comments-sheet');
  await panel.locator('.clipi-comment-own-reactions').getByRole('button',{name:'Love',exact:true}).tap();
  await page.waitForFunction(()=>typeof window.releaseProfile==='function');
  await page.evaluate(()=>{window.switchAuth('B',false);window.releaseProfile();});
  await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>window.writes.length),2,'auth transition blocks pending A reaction even before unmount');
  await page.evaluate(()=>window.commitAuth());
  await button('Like').or(button('Unlike')).first().waitFor();
  // Start an actual public list follow as A but unmount it during compression.
  await page.evaluate(()=>window.switchAuth('A'));
  await button('Unlike').waitFor();await page.evaluate(()=>window.holdAvatar());
  await button('Comments').tap();
  await panel.getByRole('tab',{name:/Like/}).tap();
  await panel.getByText('Public Reader',{exact:true}).waitFor();
  await panel.getByRole('button',{name:'Follow',exact:true}).tap();
  await page.waitForFunction(()=>typeof window.releaseProfile==='function');
  await page.evaluate(()=>window.switchAuth('B'));
  await page.waitForTimeout(100);await page.evaluate(()=>window.releaseProfile());
  await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>window.writes.length),2,'unmount blocks pending A follow');
  // Visibility toggle is guarded separately.
  await page.evaluate(()=>window.switchAuth('A'));
  await button('Unlike').waitFor();await page.evaluate(()=>window.holdAvatar());
  await button('Comments').tap();await panel.getByRole('tab',{name:/Like/}).tap();
  await panel.getByRole('button',{name:/Hide my name/}).tap();
  await page.waitForFunction(()=>typeof window.releaseProfile==='function');
  await page.evaluate(()=>{window.switchAuth('B',false);window.releaseProfile();});
  await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>window.writes.length),2,'auth transition blocks pending visibility toggle');
  await page.evaluate(()=>window.commitAuth());
  assert.deepEqual(errors,[]);assert.equal(prompts,2);
  console.log('PASS mobile account A public -> B private; stale profile/reaction, follow and visibility do not execute across auth changes/unmount');
}finally{await browser.close();await new Promise(r=>server.close(r));}

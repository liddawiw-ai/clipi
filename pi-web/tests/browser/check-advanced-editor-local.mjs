// Actual ShortUpload -> CaptureStudio editor entry in a mobile Chromium fixture.
// Private preview bytes were rendered by the real synthetic FFmpeg test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const input=readFileSync(process.env.CLIPI_EDITOR_INPUT);
const output=readFileSync(process.env.CLIPI_EDITOR_VIDEO);
const poster=readFileSync(process.env.CLIPI_EDITOR_POSTER);
const fixture=`
import React,{useState} from 'react';import ProfileShorts from './ProfileShorts';import {createRoot} from 'react-dom/client';
import {ShortUpload} from './ShortVideoHome';import AdvancedShortEditor from './AdvancedShortEditor';import {configureInterface} from './interface-language.mjs';import {accountLabels} from './AccountLabels';
configureInterface('','en',null,accountLabels);
window.editorCalls=[];window.editorStatus=null;window.published=null;window.target=null;
async function request(path,input){window.editorCalls.push(input);if(input.op==='shortEditSource')return {url:'/shorts/editor-source/'+input.clip+'?revision='+('a'.repeat(64)),size:${input.length},duration:null,revision:'a'.repeat(64),title:'Editor test',allowDownload:false};
 if(input.op==='shortEditBegin'){window.target=input.replaceClip||null;return {id:input.id,state:'uploading',partSize:8388608};}
 if(input.op==='shortEditFinish'){window.editorStatus={id:input.id,state:'preview_ready',phase:'preview',percent:null,previewReady:true,previewUrl:'/shorts/editor-preview/'+input.id,posterUrl:'/shorts/editor-preview/'+input.id+'?poster=1'};return {id:input.id,state:'processing'};}
 if(input.op==='shortEditStatus')return window.editorStatus||{id:input.id,state:'uploading',phase:'uploading',percent:null,previewReady:false};
 if(input.op==='shortEditPublish'){window.published=window.target||input.id;return {id:input.id,clip:{id:window.published},state:'ready'};}
 if(input.op==='shortProfileList'||input.op==='shortList')return {clips:window.published?[{id:window.published,owner:'pi:editor-fixture',title:'Editor test',poster:'/shorts/media/'+window.published+'?poster=1',progressiveReady:1,allowDownload:false,canDelete:true}]:[],canDelete:true,nextCursor:null};
 if(input.op==='shortPiStatus')return {items:[]};
 if(input.op==='shortState')return {owner:'pi:editor-fixture',authorName:'Fixture',allowDownload:false,canDelete:true,social:false,commentCount:0};
 return {};
}
function App(){const [published,setPublished]=useState(false),[editing,setEditing]=useState(null),viewer={uid:'pi:editor-fixture',displayName:'Fixture'};
 return editing?<AdvancedShortEditor request={request} endpoint={location.origin} getToken={async()=> 'fixture'} viewer={viewer} replaceClip={editing} onDone={id=>{window.done=id;setEditing(null);}} onBack={()=>setEditing(null)}/>:published?<ProfileShorts request={request} endpoint={location.origin} playerProps={{viewer,roomLabels:accountLabels.en,gifts:[],onEditVideo:id=>{window.editorStatus=null;setEditing(id)}}}/>:
 <ShortUpload request={request} endpoint={location.origin} getToken={async()=> 'fixture'} viewer={viewer} onDone={id=>{window.done=id;setPublished(true);}} onClose={()=>{}}/>;
}
createRoot(document.getElementById('app')).render(<App/>);
`;
const source=await build({absWorkingDir:root,stdin:{resolveDir:root,loader:'jsx',contents:fixture},bundle:true,minify:true,write:false,outfile:'editor.js',alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const files=new Map(source.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const browser=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 const errors=[],puts=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/editor.css"><div id="app" style="height:100vh;display:flex;flex-direction:column"></div><script src="/editor.js"></script>'});
  if(files.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(files.get(path))});
  if(path.startsWith('/shorts/editor-upload/')){assert.equal(req.headers().authorization,'Bearer fixture');puts.push(req.postDataBuffer());return route.fulfill({json:{partNumber:1,etag:'fixture-tag'}});}
  if(path.startsWith('/shorts/media/')){const photo=url.searchParams.get('poster')==='1',data=photo?poster:output;return route.fulfill({headers:{'Content-Type':photo?'image/jpeg':'video/mp4','Content-Length':String(data.length)},body:data});}
  if(path.startsWith('/shorts/editor-source/')){assert.equal(req.headers().authorization,'Bearer fixture');return route.fulfill({headers:{'Content-Type':'video/mp4','Content-Length':String(input.length)},body:input});}
  if(path.startsWith('/shorts/editor-preview/')){assert.equal(req.headers().authorization,'Bearer fixture');const photo=url.searchParams.get('poster')==='1',data=photo?poster:output;return route.fulfill({headers:{'Content-Type':photo?'image/jpeg':'video/mp4','Content-Length':String(data.length)},body:data});}
  return route.abort();
 });
 async function open(){await page.goto('https://clipi.fixture/');await page.getByRole('button',{name:'Advanced video editor',exact:true}).first().click();await page.getByRole('heading',{name:'Advanced video editor'}).waitFor();}
 await open();
 await page.locator('input[type=file][accept="video/*"]').setInputFiles([{name:'one.mp4',mimeType:'video/mp4',buffer:input},{name:'two.mp4',mimeType:'video/mp4',buffer:input}]);
 await page.getByText('1 · one.mp4',{exact:true}).waitFor({timeout:15000});
 await page.getByText('2 · two.mp4',{exact:true}).waitFor();
 await page.getByRole('button',{name:'↑',exact:true}).last().click();
 assert.equal(await page.getByText('1 · two.mp4',{exact:true}).count(),1);
 await page.getByLabel('Speed',{exact:true}).first().selectOption('1.5');
 await page.getByRole('button',{name:'Add text overlay',exact:true}).click();
 await page.getByLabel('Text on video',{exact:true}).fill('مرحبا Clipi');
 await page.getByRole('button',{name:'Add sticker',exact:true}).click();
 await page.getByRole('button',{name:'Add sound effect',exact:true}).click();
 await page.getByLabel('Cover title',{exact:true}).fill('جوهرة التنين');
 await page.getByLabel('Video title',{exact:true}).fill('Editor test');
 await page.getByRole('switch',{name:'Allow video downloads'}).uncheck();
 await page.getByRole('checkbox',{name:/permission to use all uploaded media/}).check();
 await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await page.getByText(/draft.*saved/i).waitFor({timeout:5000});
 await open();
 await page.getByText('1 · two.mp4',{exact:true}).waitFor({timeout:5000});
 assert.equal(await page.getByLabel('Cover title',{exact:true}).inputValue(),'جوهرة التنين');
 assert.equal(await page.getByLabel('Speed',{exact:true}).first().inputValue(),'1.5');
 assert.equal(await page.getByRole('switch',{name:'Allow video downloads'}).isChecked(),false);
 const render=page.getByRole('button',{name:'Render final preview',exact:true});
 assert.equal(await render.isEnabled(),true);
 await render.click();
 await page.getByRole('heading',{name:'Final preview before publishing'}).waitFor({timeout:15000});
 await page.getByRole('img',{name:'Final video cover'}).waitFor();
 const calls=await page.evaluate(()=>window.editorCalls);
 const begin=calls.find(x=>x.op==='shortEditBegin');
 assert.equal(begin.manifest.cover.title,'جوهرة التنين');
 assert.equal(begin.manifest.segments[0].source,1);
 assert.equal(begin.manifest.segments[0].speed,1.5);
 assert.equal(begin.manifest.overlays.length,2);
 assert.equal(begin.manifest.audio.length,1);
 assert.equal(begin.allowDownload,false);
 assert.deepEqual(Buffer.concat(puts),Buffer.concat([input,input]));
 assert.equal(calls.some(x=>x.op==='shortEditPublish'),false);
 await page.getByRole('button',{name:'Publish this preview',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.done),begin.id);
 const tile=page.locator('.clipi-profile-tile').first();
 await tile.waitFor({timeout:10000});
 const publicPoster='/shorts/media/'+begin.id+'?poster=1';
 assert.equal(await tile.locator('img').getAttribute('src'),publicPoster);
 await tile.locator('img').evaluate(el=>el.decode());
 await tile.click();
 await page.locator('.clipi-feed-stage video').first().waitFor({timeout:10000});
 assert.match(await page.locator('.clipi-feed-stage video').first().getAttribute('poster'),/poster=1/);
 assert.equal(await page.getByRole('button',{name:'Download video',exact:true}).count(),0);
 await page.getByRole('button',{name:'More',exact:true}).click();
 await page.getByRole('button',{name:'Allow video downloads',exact:true}).waitFor();
 await page.getByRole('button',{name:'Edit video',exact:true}).click();
 await page.getByText('1 · clipi.mp4',{exact:true}).waitFor({timeout:15000});
 assert.equal(await page.getByLabel('Video title',{exact:true}).inputValue(),'Editor test');
 assert.equal(await page.getByRole('switch',{name:'Allow video downloads'}).isDisabled(),true);
 await page.getByLabel('Cover title',{exact:true}).fill('New cover');
 await page.getByRole('checkbox',{name:/permission to use all uploaded media/}).check();
 await page.getByRole('button',{name:'Render final preview',exact:true}).click();
 await page.getByRole('heading',{name:'Final preview before publishing'}).waitFor({timeout:15000});
 const replacement=(await page.evaluate(()=>window.editorCalls)).filter(x=>x.op==='shortEditBegin').at(-1);
 assert.equal(replacement.replaceClip,begin.id);assert.equal(replacement.replaceRevision,'a'.repeat(64));assert.equal(replacement.manifest.cover.title,'New cover');
 await page.getByRole('button',{name:'Publish this preview',exact:true}).click();
 await page.locator('.clipi-profile-tile').first().waitFor();
 assert.equal(await page.evaluate(()=>window.done),begin.id);

 assert.deepEqual(errors,[]);
 console.log('PASS actual mobile capture entry, multi-clip reorder/speed, text/sticker/SFX, cover, account draft reload, bounded original upload, private final preview, explicit publish, public profile/feed cover and preserved owner download control');
}finally{await browser.close();}

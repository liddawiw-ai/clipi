import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../../',import.meta.url).pathname;
const fixture=`
import React,{useState,useRef,useCallback} from 'react';import {createRoot} from 'react-dom/client';import {createPortal} from 'react-dom';
import RepeatGiftShortcut from './RepeatGiftShortcut';import {makeRepeatGift,repeatMatchesContext,repeatContextUnchanged,preflightRepeatGift,repeatNeedsConfirmation,repeatContextKey,giftReceiptMatches} from './repeat-gift.mjs';
import './entrances.css';
const input={roomId:'room',ownerUid:'host',userId:'viewer',session:'visit',recipientId:'host',roomType:'audio',state:{people:[{uid:'viewer',name:'Viewer',seat:0},{uid:'host',name:'Host',seat:0}],lockedSlots:[]}};
const key=repeatContextKey(input),context={key,recipientId:'host',recipientName:'Host'},gift=['🌹','Rose',10,'rose','normal'];
window.sent=[];window.verified=[];window.tapTimes=[];window.delay=1600;window.fail=false;
function App(){
 const [offer,setOffer]=useState(null),[busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[hidden,setHidden]=useState(false),[large,setLarge]=useState(false);
 const anchor=useRef(null),ref=useRef(null),lock=useRef(false),generation=useRef(0);
 const arm=(q=1)=>{const o=makeRepeatGift(gift,q,false,context,Date.now());ref.current=o;setOffer(o);window.verified.push(Date.now());};
 const expire=useCallback(o=>{if(!lock.current&&ref.current===o){ref.current=null;setOffer(null);}},[]);
 const dismiss=()=>{generation.current++;ref.current=null;setOffer(null);setHidden(true)};
 async function onRepeat(o,confirmed){
  if(lock.current||ref.current!==o||!repeatMatchesContext(o,key)||repeatNeedsConfirmation(o)&&!confirmed)return;
  lock.current=true;setBusy(true);window.tapTimes.push(Date.now());const g=generation.current;
  const stillValid=()=>g===generation.current&&ref.current===o&&repeatContextUnchanged(o,key);
  try{
   const plan=await preflightRepeatGift(o,{stillValid,readRoom:async()=>({...input.state,supportBalance:99999}),readCatalog:async()=>({gifts:[gift]}),contextInput:()=>input,baseGifts:[]});
   if(!stillValid()||plan.stale||plan.cancelled)return;
   window.sent.push({quantity:o.quantity,total:o.total});
   await new Promise(r=>setTimeout(r,window.delay));
   if(!stillValid())return;
   if(window.fail){setIssue('Failed');return}
   const nonce='fixture';if(giftReceiptMatches({nonce,recipient:'host',diamonds:o.total,gift:'Rose'},{nonce,recipientId:'host',cost:o.total,gift:'Rose',moral:false}))arm(o.quantity);
  }finally{lock.current=false;setBusy(false);if(ref.current===o&&!repeatMatchesContext(o,key))expire(o);}
 }
 return <div ref={anchor} style={{position:'relative',height:'100dvh',background:'#163637',overflow:'hidden'}}>
  <button id="arm" onClick={()=>{setHidden(false);arm()}}>Verified receipt</button><button id="large" onClick={()=>setLarge(true)}>Show effect</button><button id="leave" onClick={dismiss}>Leave</button><button id="high" onClick={()=>{setHidden(false);arm(16)}}>High value</button>
  <div style={{position:'absolute',bottom:0,height:100,width:'100%',background:'#171717'}} data-testid="room-dock">chat/mics</div>
  {large&&createPortal(<div className="clipi-entry-stage clipi-entry-fullscreen" style={{background:'#600',pointerEvents:'none'}}>Simulated full screen gift film</div>,document.body)}
  <RepeatGiftShortcut {...{offer,busy,hidden,issue,anchor}} bottom={108} translate={s=>({'إعادة إرسال الهدية':'Repeat gift','إعادة الإرسال':'Repeat','إغلاق':'Close','تأكيد إرسال الهدايا':'Confirm gifts','تأكيد الإرسال':'Confirm send','إلغاء':'Cancel'}[s]||s)} onRepeat={onRepeat} onExpire={expire}/>
 </div>;
}
createRoot(document.getElementById('app')).render(<App/>);
`;
const built=await build({absWorkingDir:root,stdin:{contents:fixture,resolveDir:root,loader:'jsx'},bundle:true,minify:true,write:false,outfile:'repeat.js',loader:{'.js':'jsx','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'dataurl','.mp3':'dataurl'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const files=new Map(built.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]));
const browser=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const path=new URL(r.request().url()).pathname;if(path==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><link rel="stylesheet" href="/repeat.css"><div id="app"></div><script src="/repeat.js"></script>'});if(files.has(path))return r.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(files.get(path))});return r.abort()});
 await page.goto('https://clipi.fixture/');
 const circle=page.locator('.clipi-repeat-circle');
 await page.locator('#large').click();
 await page.locator('#arm').click();await circle.waitFor();
 assert.equal(await circle.locator('.clipi-repeat-seconds').textContent(),'3');
 assert.equal(await page.getByRole('button',{name:'Close',exact:true}).count(),0);
 const ring=page.locator('.clipi-repeat-progress');
 const initial=Number((await ring.getAttribute('stroke-dasharray')).split(' ')[0]);assert.ok(initial>80);
 await page.waitForTimeout(650);
 const later=Number((await ring.getAttribute('stroke-dasharray')).split(' ')[0]);assert.ok(later<initial-10&&later>30);
 const bounds=await circle.boundingBox(),dock=await page.getByTestId('room-dock').boundingBox();assert.ok(bounds.y+bounds.height<dock.y);
 assert.equal(await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('.clipi-repeat-circle'),{x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}),true,'actual topmost hit target over full-screen portal');
 // Wait until just before expiry; one explicit tap's receipt can arrive late.
 await page.waitForTimeout(1700);
 await circle.tap();assert.equal(await circle.getAttribute('aria-busy'),'true');
 assert.deepEqual(await page.evaluate(()=>window.sent),[{quantity:1,total:10}]);
 assert.equal(await circle.isDisabled(),true);await page.waitForTimeout(600);assert.ok(await circle.isVisible());assert.equal(await circle.getAttribute('aria-busy'),'true');
 await page.waitForFunction(()=>window.verified.length===2);
 assert.ok(await circle.isVisible());assert.equal(await circle.locator('.clipi-repeat-seconds').textContent(),'3');
 assert.deepEqual(await page.evaluate(()=>window.sent),[{quantity:1,total:10}]);
 const elapsed=await page.evaluate(()=>window.verified[1]);await circle.waitFor({state:'hidden',timeout:4000});const gone=await page.evaluate(()=>Date.now());assert.ok(gone-elapsed>=2900&&gone-elapsed<=3400, 'actual duration '+(gone-elapsed));
 await page.locator('#high').click();await circle.tap();assert.ok(await page.getByRole('button',{name:'Confirm send'}).isVisible());assert.equal(await page.evaluate(()=>window.sent.length),1);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await circle.waitFor({state:'hidden',timeout:4000});
 await page.evaluate(()=>{window.fail=true;window.delay=4000});await page.locator('#arm').click();await circle.tap();await page.waitForTimeout(3200);assert.ok(await circle.isVisible());await circle.waitFor({state:'hidden',timeout:2000});assert.equal(await page.evaluate(()=>window.sent.length),2);
 await page.evaluate(()=>{window.fail=false});await page.locator('#arm').click();await page.locator('#leave').click();assert.equal(await circle.count(),0);assert.deepEqual(errors,[]);
 console.log('PASS real mobile repeat shortcut: 3s wall clock, shrinking circumference, no X, above full-screen film, one explicit send, pending remains visible after expiry, verified reset, high-value confirmation, failed/leave cleanup');
}finally{await browser.close()}

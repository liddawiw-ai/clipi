import {checkDirectMessages} from './check-direct-messages.mjs';
import {checkRoomGames} from './check-room-games.mjs';
import {checkPhotoSlideshow} from './check-photo-slideshow.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {checkProfilePlayback} from './check-profile-playback.mjs';
import {checkFirstFeed} from './check-first-feed.mjs';
import {checkNotifications} from './check-notifications.mjs';
import {checkGameTables} from './check-game-tables.mjs';
import {checkNavigation} from './check-navigation.mjs';
import {checkRoomCapture} from './check-room-capture.mjs';
import {checkRoomSpeaker} from './check-room-speaker.mjs';
import {checkPkPanel} from './check-pk-panel.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const entry=new URL('short-feed.jsx',import.meta.url).pathname;
const output=await build({entryPoints:[entry],bundle:true,write:false,minify:true,outfile:'feed.js',
  alias:{'react-native':'react-native-web'},loader:{'.js':'jsx','.png':'dataurl','.jpg':'dataurl','.gif':'dataurl','.mp3':'dataurl'},
  define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
const video=await readFile(new URL('fixtures/playback.mp4',import.meta.url));
const files=new Map(output.outputFiles.map(file=>['/'+file.path.split('/').pop(),file.contents]));
const server=createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(/^\/shorts\/media\/(fixture|one|two|three)$/.test(url.pathname)){
    const offset=Number(/^bytes=(\d+)-/.exec(req.headers.range||'')?.[1]||0);
    res.writeHead(req.headers.range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes',
      ...(req.headers.range?{'Content-Range':`bytes ${offset}-${video.length-1}/${video.length}`}:{})});
    res.end(video.subarray(offset));return;
  }
  if(files.has(url.pathname)){
    res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css':'application/javascript');
    res.end(files.get(url.pathname));return;
  }
  if(url.pathname!=='/'){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/feed.css"><style>html,body,#app{margin:0;height:100%;display:flex;flex-direction:column}</style><div id="app"></div><script src="/feed.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{channel:'chrome'})});
try{
  await checkFirstFeed(browser,{touchSwipe:true,reactions:true});
  await checkNotifications(browser);
  await checkProfilePlayback(browser, 'http://127.0.0.1:'+server.address().port);
  for(const locale of ['ar','en'])for(const role of ['host','admin','user']){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const en=locale==='en',errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.goto(`http://127.0.0.1:${server.address().port}/?lang=${locale}&role=${role}`);
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.1);
    const original=await page.locator('video').first().elementHandle();
    if(locale==='ar' && role==='user'){
      const point={position:{x:110,y:190}};
      const surface=page.getByTestId('short-video-gestures');
      const center=page.getByTestId('short-video-playback');
      const sound=page.locator('.clipi-audio').first();
      const opacity=()=>center.evaluate(e=>getComputedStyle(e).opacity);
      const hidden=()=>page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-testid="short-video-playback"]')).opacity==='0',null,{timeout:4200});
      assert.equal(await original.evaluate(v=>v.muted),true);
      assert.equal(await center.getAttribute('aria-label'),'إيقاف الفيديو مؤقتًا');
      const videoBox=await original.boundingBox(),controlBox=await center.boundingBox();
      assert.ok(controlBox.width>=44 && controlBox.height>=44);
      for(const [axis,length] of [['x','width'],['y','height']]){
        assert.ok(Math.abs(controlBox[axis]+controlBox[length]/2-videoBox[axis]-videoBox[length]/2)<2);
      }
      await hidden();
      assert.equal(await original.evaluate(v=>v.paused),false);
      await surface.click();
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-testid="short-video-playback"]')).opacity==='1');
      await page.waitForFunction(v=>v.paused,original);
      const frame=await original.evaluate(v=>v.currentTime);
      assert.equal(await center.getAttribute('aria-label'),'استئناف الفيديو');
      assert.ok((await center.textContent()).includes('▶'));
      for(const muted of [false,true]){
        await sound.click();
        assert.equal(await original.evaluate(v=>v.muted),muted);
        await page.waitForTimeout(350);
        assert.deepEqual(await original.evaluate(v=>[v.paused,v.currentTime]),[true,frame]);
      }
      await page.waitForTimeout(3100);
      assert.equal(await opacity(),'1');
      await center.click();
      await page.waitForFunction(({v,t})=>!v.paused&&v.currentTime>t,{v:original,t:frame});
      await page.waitForTimeout(2200);
      assert.equal(await opacity(),'1');
      await hidden();
      assert.equal(await original.evaluate(v=>v.paused),false);
      await surface.click(point);
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-testid="short-video-playback"]')).opacity==='1');
      await page.waitForFunction(v=>v.paused,original);
      await surface.click(point);
      await page.waitForFunction(v=>!v.paused,original);
      await surface.dblclick(point);
      await page.getByRole('button',{name:'إلغاء الإعجاب',exact:true}).first().waitFor();
      await page.waitForTimeout(350);
      assert.equal(await original.evaluate(v=>v.paused),false);
      console.log('PASS pause bars hide after three seconds, tap pauses and resumes, center resumes, play arrow stays visible, independent mute and double-tap like');
    }
    await button(en?'More':'المزيد').click();
    const sheet=page.locator('.clipi-video-settings .clipi-feed-sheet');
    await sheet.waitFor();
    assert.equal(await sheet.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
    const bounds=await sheet.boundingBox();
    assert.ok(bounds.y>422&&bounds.height>0&&bounds.height<=844*.48+1);
    assert.equal(await button(en?'Delete video':'حذف الفيديو').count(),Number(role==='host'));
    assert.equal(await button(en?'Copy video link':'نسخ رابط الفيديو').count(),1);
    const before=await original.evaluate(v=>[v.currentTime,v.totalVideoFrames||v.getVideoPlaybackQuality().totalVideoFrames]);
    await page.waitForFunction(({v,time,frames})=>v===document.querySelector('video')&&!v.paused&&v.currentTime!==time&&v.getVideoPlaybackQuality().totalVideoFrames>frames,
      {v:original,time:before[0],frames:before[1]});
    await button(en?'Close':'إغلاق').click();
    await button(en?'Comments':'التعليقات').first().click();
    await page.getByText('مشاركة',{exact:true}).first().waitFor();
    assert.ok(await page.getByText('حفظ',{exact:true}).count()>=1);
    assert.deepEqual(errors,[]);await page.close();console.log('PASS',locale,role,'partial white sheet, decoded video frames and unchanged user text');
  }
  for(const mode of ['empty','slow','reconnect']){
    const cold=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
    await cold.goto(`http://127.0.0.1:${server.address().port}/?lang=ar&role=user&${mode}`);
    if(mode==='reconnect'){
      await cold.getByRole('button',{name:'تعذّر تحميل المقاطع الجديدة · إعادة المحاولة',exact:true}).waitFor();
      await cold.evaluate(()=>{window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('online'));});
      await cold.waitForFunction(()=>document.querySelector('video')?.currentTime>0.1);
      assert.equal(await cold.evaluate(()=>window.catalogReads),2);
    }else if(mode==='slow'){
      await cold.waitForFunction(()=>typeof window.releaseCatalog==='function');
      assert.equal(await cold.locator('video').count(),0);
      await cold.evaluate(()=>window.releaseCatalog());
      await cold.waitForFunction(()=>{const v=document.querySelector('video');return v?.currentSrc.endsWith('/fixture')&&v.muted&&v.currentTime>0.1});
    }else{
      await cold.getByRole('status').filter({hasText:'لا توجد فيديوهات بعد'}).waitFor();
      assert.equal(await cold.locator('video').count(),0);
    }
    assert.equal(await cold.locator('video[src*="/shorts/starter/"]').count(),0);
    await cold.close();
  }
  console.log('PASS no demo clips during empty or delayed catalog; first real clip autoplays');
  const restricted=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await restricted.addInitScript(()=>{
    // Model a browser that blocks both declarative and scripted autoplay.
    Object.defineProperty(HTMLMediaElement.prototype,'autoplay',{get(){return false;},set(){}});
    // The application also sets the HTML autoplay attribute directly.
    // Block that path too; otherwise Chrome can play declaratively before the test taps.
    const attribute=Element.prototype.setAttribute;
    Element.prototype.setAttribute=function(name,value){
      if(this instanceof HTMLMediaElement&&String(name).toLowerCase()==='autoplay')return;
      return attribute.call(this,name,value);
    };
    let tapped=false;
    window.addEventListener('click',event=>{if(event.isTrusted)tapped=true},{capture:true});
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      return tapped && navigator.userActivation.isActive ? play.call(this)
        : Promise.reject(new DOMException('Gesture required','NotAllowedError'));
    };
  });
  await restricted.goto(`http://127.0.0.1:${server.address().port}/?lang=ar&role=user`);
  await restricted.waitForFunction(()=>{
    const v=document.querySelector('video');
    return v && v.getAttribute('src') && v.paused && v.currentTime===0;
  });
  await restricted.getByRole('button',{name:'استئناف الفيديو',exact:true}).tap();
  await restricted.waitForFunction(()=>{
    const v=document.querySelector('video');
    return v && !v.paused && v.muted && v.currentTime>0.1;
  });
  await restricted.close();
  console.log('PASS white center play button starts video when autoplay is blocked without touching sound');
  const swipe=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  let streamRequests=0;
  await swipe.route('**/shorts/stream/two.m3u8',route=>{streamRequests++;return route.fulfill({status:503,body:''});});
  await swipe.addInitScript(()=>{
    Object.defineProperty(HTMLMediaElement.prototype,'autoplay',{get(){return false;},set(){}});
    const setAttribute=Element.prototype.setAttribute;
    Element.prototype.setAttribute=function(name,value){
      if(this instanceof HTMLMediaElement&&name==='autoplay')return;
      return setAttribute.call(this,name,value);
    };
    const supported=HTMLMediaElement.prototype.canPlayType;
    HTMLMediaElement.prototype.canPlayType=function(type){
      return type==='application/vnd.apple.mpegurl'?'maybe':supported.call(this,type);
    };
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this.src.endsWith('/two')&&!this.muted)return Promise.reject(new DOMException('Sound requires a tap','NotAllowedError'));
      return play.call(this);
    };
  });
  await swipe.goto(`http://127.0.0.1:${server.address().port}/?lang=ar&role=user&swipe`);
  const nextVideo=swipe.locator('video[src$="/shorts/media/two"]');
  await nextVideo.waitFor({state:'attached'});
  assert.ok(streamRequests>=1);
  assert.equal(await nextVideo.evaluate(v=>v.preload),'auto');
  await swipe.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
  await swipe.locator('.clipi-audio').first().tap();
  assert.equal(await swipe.locator('video').first().evaluate(v=>v.muted),false);
  const finger=await swipe.context().newCDPSession(swipe);
  await finger.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:125,y:630}]});
  for(let step=1;step<=9;step++){
    await finger.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:125,y:630-49*step}]});
    await new Promise(resolve=>setTimeout(resolve,30));
  }
  await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await swipe.waitForFunction(()=>{
    const current=document.querySelector('video[src$="/shorts/media/two"]');
    return current?.muted&&!current.paused&&current.currentTime>.1;
  });
  assert.equal(await swipe.locator('video[src$="/shorts/media/three"]').evaluate(v=>v.preload),'auto');
  assert.equal(await swipe.locator('video[src$="/shorts/media/fixture"]').evaluate(v=>v.paused),true);
  await swipe.close();
  console.log('PASS next clip warms before switching, falls back from Stream, starts muted if sound is denied and leaves only one clip playing');
  for(const [path,action] of [['','ردّ المتابعة'],['&account','إضافة صديق']]){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.goto(`http://127.0.0.1:${server.address().port}/?lang=ar&role=user&mutual${path}`);
    await page.getByRole('button',{name:action,exact:true}).click();
    await page.getByText('أصدقاء',{exact:true}).first().waitFor();
    if(path)await page.getByRole('button',{name:'أصدقاء 1',exact:true}).waitFor();
    await page.close();
  }
  console.log('PASS following back from a clip and adding an existing follower from the account show friendship');
  await checkDirectMessages(browser);
  await checkPhotoSlideshow(browser);
  await checkRoomCapture(browser);
  await checkRoomSpeaker(browser);
  await checkRoomGames(browser);
  await checkPkPanel(browser);
  await checkNavigation(browser);
  await checkGameTables(browser);
}finally{await browser.close();server.close();}

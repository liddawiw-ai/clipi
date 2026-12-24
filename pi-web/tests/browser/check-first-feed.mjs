import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';

// Enter the actual app with its existing signed-in fixture, and route only
// the test catalog and real repository movie. No demo media or live requests.
export async function checkFirstFeed(browser,{touchSwipe=false,reactions=false}={}){
  const root=new URL('../../',import.meta.url);
  const out=await build({
    absWorkingDir:root.pathname,entryPoints:[new URL('main.jsx',root).pathname],bundle:true,minify:true,write:false,outfile:'clipi-app.js',
    loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl'},
    alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    plugins:[{name:'test-session',setup:b=>b.onResolve({filter:/^\.\/services$/},()=>({path:new URL('session-fixture.js',import.meta.url).pathname}))}]
  });
  const files=new Map(out.outputFiles.map(file=>['/'+file.path.split('/').pop(),file.contents]));
  const movie=readFileSync(new URL('fixtures/playback.mp4',import.meta.url));
  const photo=readFileSync(new URL('assets/arena/ludo.jpg',root));
  const clips=['feed-0','feed-1','feed-2','feed-photo','feed-4','feed-5','feed-6'].map((id,i)=>({id,owner:'creator',title:id,...(i===3?{photoCount:1}:{}),...(i===1?{streamReady:true}:{})}));
  if(reactions)clips[0].owner='pi:layout-fixture';
  let ownReaction=null,identityReads=0;
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
  const media=new Set(),errors=[];page.on('pageerror',e=>errors.push(e.message));let releaseCatalog,markCatalogStarted,streamRequests=0;
  const catalogStarted=new Promise(resolve=>{markCatalogStarted=resolve});
  const catalog=new Promise(resolve=>{releaseCatalog=resolve});
  try{
    await page.addInitScript(()=>{localStorage.setItem('clipi.language.v2','en')});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());const path=url.pathname;
      if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(url.hostname))return route.abort();
      if(path==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('index.html',root))});
      if(files.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(files.get(path))});
      if(path==='/shorts/stream/feed-1.m3u8'){streamRequests++;return route.fulfill({status:503,body:''});}
      if(path.startsWith('/shorts/media/')){
        const id=path.split('/').at(-1);media.add(id);
        if(id==='feed-photo')return route.fulfill({contentType:'image/jpeg',body:photo});
        const requested=/^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range||'');
        const start=requested?Number(requested[1]):0,end=requested&&requested[2]?Math.min(movie.length-1,Number(requested[2])):movie.length-1;
        return route.fulfill({status:requested?206:200,headers:{'Content-Type':'video/mp4','Content-Length':String(end-start+1),'Accept-Ranges':'bytes',...(requested?{'Content-Range':`bytes ${start}-${end}/${movie.length}`}:{})},body:movie.subarray(start,end+1)});
      }
      const input=route.request().postDataJSON();
      if(input?.op==='shortList'){markCatalogStarted();await catalog;return route.fulfill({json:{clips}});}
      if(reactions&&input?.op==='shortReactions'){assert.equal(input.clip,'feed-0');identityReads++;return route.fulfill({json:{items:[{uid:'phone-person',name:'Phone friend',reaction:'love',number:'7654321'}],nextCursor:null}});}
      if(reactions&&input?.op==='shortReaction'){ownReaction=input.reaction;return route.fulfill({json:{reaction:ownReaction,liked:ownReaction!==null,reactions:Number(ownReaction!==null)+1,likes:Number(ownReaction!==null)+1,reactionCounts:{love:1+Number(ownReaction==='love'),wow:Number(ownReaction==='wow')}}});}
      const fixtures={shortState:{social:true,likes:reactions?1:0,commentCount:0,...(reactions?{reaction:null,reactions:1,reactionCounts:{love:1}}:{})},shortProfileList:{clips:[],nextCursor:null},roomInviteInbox:{invites:[]},read:{number:'1234567'},wallet:{diamonds:0,history:[]},profilePhotoRead:{avatar:null},dmInbox:{threads:[],next:null}};
      return route.fulfill({json:path==='/active-rooms'?{rooms:[]}:fixtures[input?.op]??{}});
    });
    await page.goto('https://clipi.local/room');
    await page.waitForFunction(()=>!!document.querySelector('.clipi-feed-scroll'));
    await catalogStarted;
    assert.equal(await page.locator('.clipi-feed-scroll video').count(),0);
    releaseCatalog();
    async function moving(id){
      await page.waitForFunction(id=>{
        const active=document.querySelector('.clipi-feed-page[data-active="true"]');
        const v=active?.querySelector('video'),bounds=v?.getBoundingClientRect();
        return bounds?.height>innerHeight*.6&&bounds.top<innerHeight/2&&bounds.bottom>innerHeight/2&&v?.currentSrc.endsWith('/'+id)&&!v.paused&&v.readyState>=2&&v.currentTime>.1&&document.querySelectorAll('.clipi-feed-scroll video').length<=4&&[...document.querySelectorAll('.clipi-feed-scroll video')].filter(video=>!video.paused).length===1;
      },id,{timeout:15000});
    }
    async function jump(index){
      const scroll=page.locator('.clipi-feed-scroll');
      await scroll.evaluate((list,i)=>list.scrollTo({top:list.clientHeight*i,behavior:'auto'}),index);
    }
    await moving('feed-0');
    assert.equal(await page.locator('.clipi-feed-page[data-active="true"] video').evaluate(v=>v.muted),true);
    if(reactions){
      await page.getByRole('button',{name:'Reactions',exact:true}).click();
      const sheet=page.getByRole('dialog',{name:'Reactions',exact:true});
      await sheet.getByText('Phone friend',{exact:false}).waitFor();
      assert.equal(identityReads,1);if(process.env.CLIPI_REACTION_QA_SCREENSHOT)await page.screenshot({path:'/tmp/clipi-short-reactions-preview.png',animations:'disabled'});
      await sheet.getByRole('button',{name:'Love',exact:true}).click();
      await page.waitForFunction(()=>!document.querySelector('.clipi-reaction-sheet'));
      assert.equal(ownReaction,'love');
      await page.getByRole('button',{name:'Reactions',exact:true}).click();
      await sheet.getByRole('button',{name:'Love',exact:true,pressed:true}).waitFor();
      await sheet.getByRole('button',{name:'Close',exact:true}).click();
      await moving('feed-0');
    }
    await page.waitForFunction(()=>document.querySelector('video[src$="/feed-1"]')?.preload==='auto');
    assert.ok(streamRequests>=1);
    assert.ok(!media.has('feed-4')&&!media.has('feed-5')&&!media.has('feed-6'),'first page does not request distant movies');
    if(touchSwipe){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:120,y:620}]});
      for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:120,y:620-64*i}]});await new Promise(resolve=>setTimeout(resolve,20));}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      // Playwright WPE WebKit lacks CDP native touchMove. Use its actual
      // browser scroll event/snap path instead of invoking app handlers.
      await jump(1);
    }
    await moving('feed-1');
    if(reactions){
      const before=identityReads;
      await page.getByRole('button',{name:'Reactions',exact:true}).click();
      const sheet=page.getByRole('dialog',{name:'Reactions',exact:true});
      await sheet.waitFor();
      assert.equal(await sheet.getByText('Phone friend',{exact:false}).count(),0);
      assert.equal(identityReads,before);
      await sheet.getByRole('button',{name:'Wow',exact:true}).click();
      await page.waitForFunction(()=>!document.querySelector('.clipi-reaction-sheet'));
      assert.equal(ownReaction,'wow');
      await moving('feed-1');
    }
    await page.waitForFunction(()=>{const list=document.querySelector('.clipi-feed-scroll');return Math.abs(list.scrollTop-list.clientHeight)<3});
    await jump(4);await moving('feed-4');
    await jump(3);
    await page.locator('.clipi-feed-page[data-active="true"] .clipi-feed-album img').waitFor();
    await page.waitForFunction(()=>[...document.querySelectorAll('.clipi-feed-scroll video')].every(v=>v.paused));
    await jump(2);await moving('feed-2');
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>[...document.querySelectorAll('.clipi-feed-scroll video')].every(v=>v.paused));
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await moving('feed-2');
    assert.deepEqual(errors,[]);
    console.log('PASS actual cold Pi feed autoplays real muted clip immediately; bounded warm neighbors, stream fallback, native paging, fast jump/reverse, photo pause and visibility resume');
  }finally{releaseCatalog();await page.close();}
}

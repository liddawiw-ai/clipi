import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';

// Enter the actual app with its existing signed-in fixture, and route only
// the test catalog and real repository movie. No demo media or live requests.
export async function checkFirstFeed(browser,{touchSwipe=false,reactions=false}={}){
  const root=new URL('../../',import.meta.url);
  const out=await build({
    absWorkingDir:root.pathname,entryPoints:[new URL('main.jsx',root).pathname],bundle:true,minify:true,write:false,outfile:'clipi-app.js',
    loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.gif':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl'},
    alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    plugins:[{name:'test-session',setup:b=>b.onResolve({filter:/^\.\/services$/},()=>({path:new URL('session-fixture.js',import.meta.url).pathname}))}]
  });
  const files=new Map(out.outputFiles.map(file=>['/'+file.path.split('/').pop(),file.contents]));
  const movie=readFileSync(new URL('fixtures/playback.mp4',import.meta.url));
  const photo=readFileSync(new URL('assets/arena/ludo.jpg',root));
  const clips=['feed-0','feed-1','feed-2','feed-photo','feed-4','feed-5','feed-6'].map((id,i)=>({id,owner:'creator',title:id,...(i===3?{photoCount:1}:{}),...(i===1?{streamReady:true}:{})}));
  if(reactions)clips[0].owner='pi:layout-fixture';
  const ownReactions=new Map();let identityReads=0,reactionWrites=0,preference=null,prompts=0,followWrites=0;
  const replyFor=clip=>{const reaction=ownReactions.get(clip)??null,counts={love:1,like:0,wow:0,laugh:0,sad:0,angry:0};if(reaction)counts[reaction]++;
    return {reaction,liked:reaction!==null,reactions:1+Number(reaction!==null),likes:1+Number(reaction!==null),reactionCounts:counts,reactionPreference:preference};};
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
  const media=new Set(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async dialog=>{prompts++;await dialog.accept();});let releaseCatalog,markCatalogStarted,streamRequests=0;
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
      if(reactions&&input?.op==='shortReactions'){identityReads++;return route.fulfill({json:{items:[{uid:'phone-person',name:'Phone friend',reaction:input.kind,canFollow:true,following:followWrites>0,publicReaction:true}],nextCursor:null,ownPublic:preference===true}});}
      if(reactions&&input?.op==='shortProfileFollow'){assert.equal(input.owner,'phone-person');followWrites++;return route.fulfill({json:{following:input.following}});}
      if(reactions&&['shortReaction','shortLike'].includes(input?.op)){reactionWrites++;if(typeof input.publicPreference==='boolean')preference=input.publicPreference;ownReactions.set(input.clip,input.op==='shortLike'?(input.liked?'like':null):input.reaction);return route.fulfill({json:replyFor(input.clip)});}
      if(reactions&&input?.op==='shortComments')return route.fulfill({json:{comments:[{id:'fixture-comment',uid:'commenter',name:'Fixture commenter',body:'Fixture comment'}],count:1,social:true}});

      const fixtures={shortState:{social:true,likes:reactions?1:0,commentCount:0,...(reactions?replyFor(input?.clip):{})},shortProfileList:{clips:[],nextCursor:null},roomInviteInbox:{invites:[]},read:{number:'1234567'},wallet:{diamonds:0,history:[]},profilePhotoRead:{avatar:null},dmInbox:{threads:[],next:null}};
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
      assert.equal(await page.locator('.clipi-reaction-trigger').count(),0);
      const like=page.getByRole('button',{name:'Like',exact:true});
      await like.tap();await page.getByRole('button',{name:'Unlike',exact:true}).waitFor();
      assert.equal(ownReactions.get('feed-0'),'like');assert.equal(prompts,1);assert.equal(preference,true);
      await page.getByRole('button',{name:'Unlike',exact:true}).tap();await like.waitFor();
      assert.equal(ownReactions.get('feed-0'),null);
      assert.equal(identityReads,0);
      await page.getByRole('button',{name:'Comments',exact:true}).tap();
      const sheet=page.getByTestId('short-comments-sheet');
      const field=sheet.getByLabel('Write a comment',{exact:true});
      await sheet.getByText('Fixture comment',{exact:true}).waitFor();
      assert.equal(identityReads,0);
      await field.fill('Unsent draft');
      const strip=sheet.locator('.clipi-comment-own-reactions');
      await strip.getByRole('button',{name:'Like',exact:true}).tap();
      await strip.getByRole('button',{name:'Like',exact:true,pressed:true}).waitFor();
      assert.equal(ownReactions.get('feed-0'),'like');
      assert.equal(await field.inputValue(),'Unsent draft');
      const writesBefore=reactionWrites;
      await sheet.getByRole('tab',{name:/Love/}).tap();
      await sheet.getByText('Phone friend',{exact:false}).waitFor();
      assert.equal(identityReads,1);assert.equal(reactionWrites,writesBefore);
      if(process.env.CLIPI_REACTION_QA_SCREENSHOT)await page.screenshot({path:'/tmp/clipi-short-reactions-preview.png',animations:'disabled'});
      await sheet.getByRole('button',{name:'Love',exact:true}).tap();
      await sheet.getByRole('button',{name:'Love',exact:true,pressed:true}).waitFor();
      assert.equal(ownReactions.get('feed-0'),'love');
      await sheet.getByRole('tab',{name:/Comments/}).tap();
      assert.equal(await field.inputValue(),'Unsent draft');
      await sheet.getByRole('button',{name:'Close comments',exact:true}).tap();
      await moving('feed-0');
    }
    await page.waitForFunction(()=>[...document.querySelectorAll('.clipi-feed-scroll video')].some(v=>v.preload==='metadata'));
    await page.waitForFunction(()=>[...document.querySelectorAll('.clipi-feed-scroll video')].filter(v=>v.preload==='auto').length===1);
    for(let i=0;i<30&&!streamRequests;i++) await page.waitForTimeout(100);
    assert.ok(streamRequests>=1,'warm neighbor requests adaptive manifest without autoplay');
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
      await page.getByRole('button',{name:'Comments',exact:true}).tap();
      const sheet=page.getByTestId('short-comments-sheet');
      await sheet.getByRole('tab',{name:/Wow/}).tap();
      await sheet.getByText('Phone friend',{exact:false}).waitFor();
      assert.equal(identityReads,before+1);
      const followBefore=reactionWrites;await sheet.getByRole('button',{name:'Follow',exact:true}).tap();
      await sheet.getByRole('button',{name:'Following',exact:true}).waitFor();assert.equal(followWrites,1);assert.equal(reactionWrites,followBefore);
      await sheet.getByRole('button',{name:'Wow',exact:true}).tap();
      await sheet.getByRole('button',{name:'Wow',exact:true,pressed:true}).waitFor();
      assert.equal(ownReactions.get('feed-1'),'wow');
      assert.equal(prompts,1,'account preference persists across clips');
      assert.ok(identityReads>=before+1);
      await sheet.getByRole('button',{name:'Close comments',exact:true}).tap();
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

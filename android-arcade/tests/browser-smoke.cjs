// Local bundled page + emulated native bridge only, no production network.
const {chromium}=require(process.env.ARCADE_PLAYWRIGHT||'/opt/codex/cua_node/lib/node_modules/playwright-core');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'../../modules/clipi-video-export/android/src/main/assets/clipi-arcade');
const server=createServer(async(req,res)=>{
 try{const file=path.join(base,new URL(req.url,'http://localhost').pathname);if(!file.startsWith(base+'/'))throw Error('invalid');
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime});res.end(await readFile(file));}catch{res.writeHead(404);res.end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.ARCADE_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await ctx.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   let uid='native-fixture-one';const session='fixture-session01',generation='fixture-generation01';
   window.calls=[];window.closed=false;
   window.ClipiArcadeBridge={identity:()=>JSON.stringify({uid,name:'Fixture',language:'en',roomId:location.search.includes('room=1')?'room-fixture':null,isHost:true}),sessionId:()=>session,generation:()=>generation,roomState:()=>JSON.stringify({arenaEnabled:true,arena:null}),close:()=>{window.closed=true},
     request:(id,op,raw)=>{const data=JSON.parse(raw);window.calls.push({op,data});let value={nextStage:op==='androidArcadeProgress'&&data.kind==='guardian'?6:data.kind==='rally'?2:1};
     if(op==='androidArenaPublicProfile'||op==='androidArenaProfile')value={selection:{},stats:{},achievements:[],history:[]};
     if(op==='androidArenaPublicQueue')value={status:data.action==='cancel'?'idle':'waiting'};
     setTimeout(()=>window.__clipiArcadeReceive({sessionId:session,id,ok:true,value}),5);return true;}};
  });
  await page.goto(url+'/index.html?game=guardian');await page.locator('.clipi-sky-game').waitFor();
  await page.waitForFunction(()=>calls.some(c=>c.op==='androidArcadeProgress'));
  await page.waitForFunction(()=>document.body.innerText.includes('6'));
  assert.equal(await page.evaluate(()=>calls[0].data.kind),'guardian');
  await page.goto(url+'/index.html?game=rally');await page.locator('.moon-rally').waitFor();await page.waitForFunction(()=>calls.some(c=>c.op==='androidArcadeProgress'&&c.data.kind==='rally'));
  await page.goto(url+'/index.html?game=arena');await page.getByTestId('arena-public-lobby').waitFor();await page.getByTestId('arena-public-search').tap();
  await page.getByTestId('arena-public-waiting').waitFor();await page.getByTestId('arena-public-cancel').tap();
  await page.waitForFunction(()=>calls.some(c=>c.op==='androidArenaPublicQueue'&&c.data.action==='cancel'));
  assert.equal(await page.evaluate(()=>calls.some(c=>Object.hasOwn(c.data,'accountUid'))),false);
  await page.goto(url+'/index.html?game=arena&room=1');await page.getByTestId('clipi-arena').waitFor();await page.getByTestId('arena-create').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS bundled Guardian resume 6; Rally resume request; standalone Arena search/cancel and host room entry; no credentials or external network');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});

// Local packaged Android WebView smoke. Only the native bridge and encounter
// fast-forward are fixtures; the actual bundled React/canvas/audio and
// collision/clear/request code runs. No production network or wallet.
const {chromium}=require(process.env.ARCADE_PLAYWRIGHT||'/opt/codex/cua_node/lib/node_modules/playwright-core');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'../../modules/clipi-video-export/android/src/main/assets/clipi-arcade');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
   const file=path.join(base,new URL(req.url,'http://localhost').pathname);
   if(!file.startsWith(base+'/'))throw Error('invalid');
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
   res.end(await readFile(file));
 }catch{res.writeHead(404);res.end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.ARCADE_CHROMIUM||'/tmp/chromium',
   args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
   const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
   await ctx.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{
     const uid=location.search.includes('other=1')?'guardian-other':'guardian-high';
     const key='fixture-progress-'+uid;
     const initial=uid==='guardian-high'?200:1;
     if(!localStorage.getItem(key))localStorage.setItem(key,String(initial));
     const current=()=>Number(localStorage.getItem(key));
     const session='fixture-session-high',generation='fixture-generation-high';
     window.fixtureCalls=[];window.fixtureSounds=[];
     const start=AudioBufferSourceNode.prototype.start;
     AudioBufferSourceNode.prototype.start=function(...args){window.fixtureSounds.push({duration:this.buffer?.duration||0,loop:this.loop});return start.apply(this,args)};
     window.ClipiArcadeBridge={
       identity:()=>JSON.stringify({uid,name:'Fixture Guardian',language:'en',roomId:null,isHost:false}),
       sessionId:()=>session,generation:()=>generation,roomState:()=>JSON.stringify({arenaEnabled:false,arena:null}),close:()=>{},
       request:(id,op,raw)=>{
         const data=JSON.parse(raw);window.fixtureCalls.push({op,data});
         if(op==='androidArcadeStageClear'&&data.kind==='guardian'&&data.completedStage===current())localStorage.setItem(key,String(current()+1));
         setTimeout(()=>window.__clipiArcadeReceive({sessionId:session,id,ok:true,value:{nextStage:current()}}),1);return true;
       }
     };
     window.fixtureGuardianState=()=>{
       const node=document.querySelector('.clipi-sky-game');
       if(!node)return null;
       let fiber=node[Object.keys(node).find(k=>k.startsWith('__reactFiber$'))];
       while(fiber){
         for(let hook=fiber.memoizedState;hook;hook=hook.next){
           const state=hook.memoizedState?.current;
           if(state?.rules&&state.player&&Array.isArray(state.enemies)&&Array.isArray(state.shots))return state;
         }
         fiber=fiber.return;
       }
       return null;
     };
   });
   await page.goto(url+'/index.html?game=guardian');
   await page.locator('.clipi-sky-primary').filter({hasText:'200'}).waitFor();
   await page.locator('.clipi-sky-primary').tap();
   await page.waitForFunction(()=>{const s=window.fixtureGuardianState();if(!s||s.enemies.length<3)return false;window.fixtureHigh={stage:s.stage,weapon:s.weapon,power:s.power,speed:s.fireSpeed,squad:s.enemies.length,bossHealth:s.rules.bossHealth};return true;},{},{timeout:15000});
   const high=await page.evaluate(()=>window.fixtureHigh);console.log('HIGH_STAGE',JSON.stringify(high));
   assert.equal(high.stage,200);assert.ok(high.weapon>=3&&high.weapon<=4);assert.ok(high.power>=2&&high.power<=3);assert.ok(high.speed>=2&&high.speed<=4);assert.ok(high.squad>=3&&high.bossHealth>2000);
   // Fast-forward only the synthetic encounter, then let actual game tick
   // instantiate the boss, process a hit, play effects and save checkpoint.
   await page.evaluate(()=>{
     const s=fixtureGuardianState();s.elapsed=s.rules.waveDuration*3+.1;s.wave=3;s.waveAidGiven=true;
     s.enemies=[];s.rocks=[];s.hostile=[];s.shots=[];s.invulnerable=10;
   });
   await page.locator('.clipi-sky-boss-health').waitFor({timeout:15000});
   const max=await page.evaluate(()=>fixtureGuardianState().boss.max);assert.ok(max>2000);
   await page.evaluate(()=>{
     const s=fixtureGuardianState(),boss=s.boss;boss.hp=1;boss.shieldFor=0;
     s.rocks=[];s.hostile=[];s.shots=[{x:boss.x,y:boss.y,vx:0,vy:-10,damage:20,length:10,hitRadius:3}];
   });
   await page.waitForFunction(()=>{const s=fixtureGuardianState();return s?.bossDefeated&&s?.bossWreck&&s.blasts.length>0},{},{timeout:15000});
   await page.waitForFunction(()=>fixtureCalls.some(v=>v.op==='androidArcadeStageClear'&&v.data.completedStage===200),{},{timeout:15000});
   await page.waitForFunction(()=>fixtureSounds.some(v=>v.duration>2.5&&v.duration<2.8&&!v.loop),{},{timeout:15000});
   const saved=await page.evaluate(()=>Number(localStorage.getItem('fixture-progress-guardian-high')));assert.equal(saved,201);
   await page.locator('.clipi-sky-primary').waitFor({timeout:30000});
   assert.ok((await page.locator('.clipi-sky-dialog').innerText()).includes('200'));
   await page.reload();
   await page.locator('.clipi-sky-primary').filter({hasText:'201'}).waitFor({timeout:15000});
   await page.goto(url+'/index.html?game=guardian&other=1');
   await page.locator('.clipi-sky-primary').waitFor();
   await page.waitForFunction(()=>fixtureCalls.some(c=>c.op==='androidArcadeProgress'));
   assert.equal(await page.evaluate(()=>Number(localStorage.getItem('fixture-progress-guardian-other'))),1);
   assert.equal(await page.evaluate(()=>fixtureCalls.some(c=>Object.hasOwn(c.data,'accountUid'))),false);
   assert.deepEqual(errors,[]);
   console.log('PASS actual Android packaged Guardian stage200 loadout/squad, boss HUD/wreck and synthesized sound, actual stage-clear bridge saves 201 and reopens; other account starts 1');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});

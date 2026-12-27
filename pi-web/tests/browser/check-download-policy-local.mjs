// Synthetic local Pi entry point; neither production media nor customer accounts.
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {roomStore} from '../../../worker/room-controls.mjs';
import {shortAccount,serveShort} from '../../../worker/short-videos.mjs';
import {buildAppFixture} from './check-navigation.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const sql=new DatabaseSync(':memory:');
const db={prepare(query){return {bind(...args){return {run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)}},query}},batch(stmts){return Promise.resolve(stmts.map(s=>s.all?s.all():sql.exec(s.query)))}};
const q=await roomStore(db),clip=crypto.randomUUID(),owner='pi:creator-fixture',viewer='pi:viewer-fixture';
const key='shorts/local-fixture.mp4';
await q('INSERT INTO short_clip VALUES(?,?,?,?)',clip,owner,'Protected series episode',key).run();
const bundle=await buildAppFixture(),html=readFileSync(new URL('../../index.html',import.meta.url));
const bytes=readFileSync(new URL('../../../worker/fixtures/short-180s.mp4',import.meta.url));
const bucket={head:async()=>({size:bytes.length}),get:async(_key,{range}={})=>({body:range?bytes.subarray(range.offset,range.offset+range.length):bytes})};
const json=(value,status=200)=>Response.json(value,{status});
const browser=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const writes=[],downloads=[];
async function open(user){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({user})=>{
    localStorage.setItem('clipi.language.v2','en');
    sessionStorage.setItem('fixturePlayer',user.slice(3));
    sessionStorage.setItem('clipi.welcome.user',user);
    // Browser download-manager requests are outside Playwright's request route.
    // Intercept only the final anchor activation and test its URL through the
    // same synthetic Worker route, without writing files on the host.
    const original=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){if(this.download){window.fixtureDownload=this.href;return;}return original.call(this);};
  },{user});
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname;
    if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(url.hostname))return route.abort();
    if(path==='/room')return route.fulfill({contentType:'text/html',body:html});
    if(bundle.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(bundle.get(path))});
    if(path.startsWith('/shorts/media/')){
      const official=url.searchParams.get('download')==='1';
      const response=await serveShort(new Request(req.url(),{method:req.method(),headers:req.headers()}),bucket,q,clip,json);
      if(official)downloads.push(response.status);
      return route.fulfill({status:response.status,headers:{...Object.fromEntries(response.headers),'access-control-allow-origin':'*'},body:Buffer.from(await response.arrayBuffer())});
    }
    let input;try{input=req.postDataJSON()}catch{}
    const op=input?.op;
    if(['shortList','shortLookup','shortState','shortProfileList','shortDownloadPolicy'].includes(op)){
      assert.equal(req.headers().authorization,'Bearer fixture');
      if(op==='shortDownloadPolicy')writes.push(input);
      const response=await shortAccount(q,user,input,json,true,false,true);
      return route.fulfill({status:response.status,json:await response.json()});
    }
    return route.fulfill({json:path==='/active-rooms'?{rooms:[]}:({read:{number:'1234567'},wallet:{diamonds:0,history:[]},profilePhotoRead:{avatar:null},dmInbox:{threads:[],next:null},roomInviteInbox:{invites:[]}}[op]||{})});
  });
  await page.goto('https://clipi.local/room');
  await page.getByText('Protected series episode',{exact:true}).waitFor({timeout:12000});
  return {page,errors};
}
const button=(page,name)=>page.getByRole('button',{name,exact:true});
try{
  const {page,errors}=await open(owner);
  await button(page,'Download video').waitFor();
  await button(page,'Download video').tap();
  const staleURL=await page.evaluate(()=>window.fixtureDownload);
  assert.ok(staleURL);
  await button(page,'More').tap();
  await button(page,'Disable video downloads').tap();
  await button(page,'Download video').waitFor({state:'detached'});
  assert.equal(writes.at(-1).allowDownload,false);
  const staleStatus=await page.evaluate(async url=>(await fetch(url)).status,staleURL);
  assert.equal(staleStatus,403);
  assert.equal((await q('SELECT allow_download FROM short_download_policy WHERE clip=?',clip).first()).allow_download,0);
  await button(page,'Share video').waitFor();
  assert.equal(await page.locator('video').count()>0,true);
  const {page:guest,errors:guestErrors}=await open(viewer);
  assert.equal(await button(guest,'Download video').count(),0);
  await button(guest,'More').tap();
  assert.equal(await button(guest,'Allow video downloads').count(),0);
  assert.equal(await button(guest,'Disable video downloads').count(),0);
  await guest.close();
  await button(page,'More').tap();
  await button(page,'Allow video downloads').tap();
  await button(page,'Download video').waitFor();
  assert.equal(writes.at(-1).allowDownload,true);
  // The actual action must use the formal download route, not the playback URL.
  await button(page,'Download video').tap();
  const url=await page.evaluate(()=>window.fixtureDownload);
  assert.ok(url);
  assert.equal(new URL(url).searchParams.get('download'),'1');
  assert.equal(new URL(url).pathname,'/shorts/media/'+clip);
  const status=await page.evaluate(async url=>(await fetch(url)).status,url);
  assert.equal(status,200);
  assert.deepEqual(downloads,[403,200]);
  assert.deepEqual(errors,[]);assert.deepEqual(guestErrors,[]);
  await page.close();
  console.log('PASS actual Pi mobile UI: owner disables, viewer has no action, playback remains, re-enables, formal attachment GET');
} finally {await browser.close();sql.close();}

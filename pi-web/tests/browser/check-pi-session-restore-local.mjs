// Real Clipi entry point with Firebase/Pi SDK fixture only. No external traffic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildAppFixture} from './check-navigation.mjs';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const bundle=await buildAppFixture(true),browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
async function pageFor(context,query=''){
 const page=await context.newPage();
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname!=='clipi.local')return route.fulfill({contentType:'application/json',body:'{}'});
  if(url.pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
  if(bundle.has(url.pathname))return route.fulfill({contentType:url.pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(url.pathname))});
  return route.fulfill({contentType:'application/json',body:'{}'});
 });
 await page.goto('https://clipi.local/room?authRestoreFixture=1'+query);
 return page;
}
async function newContext(){const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,userAgent:'Mozilla/5.0 PiBrowser'});await context.addInitScript(()=>localStorage.setItem('clipi.language.v2','ar'));return context}
try{
 const context=await newContext(),first=await pageFor(context);
 await first.locator('.clipi-pearl-login').waitFor();
 // Simulate the SDK's durable session recorded by a completed Pi sign-in,
 // not an application UID cache or a bypass of the production observer.
 await first.evaluate(()=>{localStorage.setItem('fixture.sdkSession','opaque-fixture-only');localStorage.setItem('clipi.welcome.user','pi:layout-fixture')});
 await first.close();
 const resumed=await pageFor(context,'&offline=1');
 await resumed.getByText('تعذر الاتصال',{exact:true}).waitFor();
 assert.equal(await resumed.locator('.clipi-pearl-login').count(),0);
 assert.ok(await resumed.evaluate(()=>!!localStorage.getItem('fixture.sdkSession')));
 await resumed.evaluate(()=>window.fixtureGoOnline());
 await resumed.getByText('حسابي',{exact:true}).waitFor();
 assert.equal(await resumed.locator('.clipi-pearl-login').count(),0);
 await resumed.close();
 const fresh=await pageFor(context);
 await fresh.getByText('حسابي',{exact:true}).waitFor();
 await fresh.close();
 const revoked=await pageFor(context,'&revoked=1');
 await revoked.locator('.clipi-pearl-login').waitFor();
 assert.equal(await revoked.evaluate(()=>localStorage.getItem('fixture.sdkSession')),null);
 await context.close();
 const other=await newContext(),guest=await pageFor(other);await guest.locator('.clipi-pearl-login').waitFor();await other.close();
 console.log('PASS actual mobile entry: new device login, same-origin close/reopen restored, offline startup preserves SDK session and retries without login, revoked token logs out');
}finally{await browser.close()}

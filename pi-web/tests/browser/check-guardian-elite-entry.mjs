// Offline integration: actual Pi App, Games folder, lazy Guardian component,
// official SDK callback path with a fake wallet and real SQLite server logic.
// No network requests reach live services; no real account or funds.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {buildAppFixture} from './check-navigation.mjs';
import {premiumSchema,premiumAccount} from '../../../worker/premium.mjs';
import {appOwnerSchema} from '../../../worker/app-owners.mjs';
import {arcadeProgressSchema} from '../../../worker/arcade-progress.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const bundle=await buildAppFixture(true);
const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[],ops=[],liveFetch=globalThis.fetch;
const receiver='G'+'A'.repeat(55),sku='hub-prism-10',txid='d'.repeat(64),receipt='elite-browser-receipt';
try {
 for(const lang of ['en','ar']){
  const db=new DatabaseSync(':memory:');
  for(const sql of [...premiumSchema,appOwnerSchema,arcadeProgressSchema])db.exec(sql);
  const uid='pi:layout-fixture',price=20000000;
  const q=(sql,...args)=>{assert.ok(args.length<=100);const stmt=db.prepare(sql);return{first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}};
  db.exec("INSERT INTO premium_order(id,uid,sku,network,price,created,granted,closed) VALUES('legacy','pi:layout-fixture','guardian-gold','Pi Network',3000000,unixepoch(),unixepoch(),0)");
  db.exec("INSERT INTO premium_look(uid,slot,sku) VALUES('pi:layout-fixture','guardian_aircraft','guardian-gold')");
  const env={PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture',CLIPI_GUARDIAN_PURCHASES:'1',CLIPI_GUARDIAN_ELITE_PURCHASES:'1',CLIPI_GUARDIAN_ELITE_RECEIVER:receiver};
  let dto;
  globalThis.fetch=async url=>{
    assert.ok(url.startsWith('https://api.minepi.com/v2/'));
    if(url.endsWith('/me'))return Response.json({uid:'layout-fixture'});
    if(url.endsWith('/approve'))dto.status.developer_approved=true;
    if(url.endsWith('/complete')){dto.status.developer_completed=true;dto.status.transaction_verified=true;dto.transaction={txid,verified:true};}
    return Response.json(dto);
  };
  const nextStage=()=>db.prepare("SELECT next_stage FROM arcade_progress WHERE uid=? AND kind='guardian'").get(uid)?.next_stage||1;
  const level=n=>db.prepare("INSERT INTO arcade_progress(uid,kind,next_stage) VALUES(?,'guardian',?) ON CONFLICT(uid,kind) DO UPDATE SET next_stage=excluded.next_stage").run(uid,n);
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(lang=>{localStorage.setItem('clipi.language.v2',lang);sessionStorage.setItem('clipi.welcome.user','pi:layout-fixture');},lang);
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(u.hostname))return route.abort();
   const p=u.pathname;
   if(p==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
   if(bundle.has(p))return route.fulfill({contentType:p.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(p))});
   if(p==='/game-art/sky-guardian.svg')return route.fulfill({contentType:'image/svg+xml',body:readFileSync(new URL('../../assets/arena/sky-guardian.svg',import.meta.url))});
   let data;try{data=route.request().postDataJSON()}catch{}
   if(data?.op)ops.push(data.op);
   if(data?.op?.startsWith('premium')){
     const response=await premiumAccount(q,uid,data,env,(body,status=200)=>({body,status}),true,false);
     return route.fulfill({status:response.status,json:response.body});
   }
   const fixtures={arcadeProgress:{nextStage:nextStage()},profilePhotoRead:{avatar:null},read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]},roomInviteInbox:{invites:[]}};
   return route.fulfill({json:p==='/active-rooms'?{rooms:[]}:(fixtures[data?.op]??{})});
  });
  const openGame=async()=>{
    await page.goto('https://clipi.local/room?open=games&elitePaymentFixture=1');
    await page.getByText(lang==='ar'?'حارس سماء كليبي':'Clipi Sky Guardian',{exact:true}).last().tap();
    await page.locator('.clipi-sky-game').waitFor();
  };
  await openGame();
  const game=page.locator('.clipi-sky-game');
  await game.locator('.clipi-sky-secondary').filter({hasText:lang==='ar'?'حظيرة الطائرات':'Aircraft hangar'}).tap();
  await page.locator('.clipi-hangar-card.selected').waitFor();
  assert.equal(await page.locator('.clipi-hangar-card').count(),4);
  assert.match(await page.locator('.clipi-hangar-card.selected').innerText(),lang==='ar'?/الجناح الذهبي/:/Golden Wing/i);
  assert.equal(await page.locator('.clipi-hangar-card button:enabled').count(),3,'Original purchase and equip remain available');
  await page.locator('.clipi-hangar .clipi-sky-primary').tap();
  const openElite=async()=>{
    await game.locator('.clipi-sky-secondary').filter({hasText:lang==='ar'?'حظيرة النخبة':'Elite Hangar'}).tap();
    await page.locator('.hub-plane-hangar').waitFor();
  };
  await openElite();
  const elite=page.locator('.hub-plane-hangar');
  assert.equal(await elite.getAttribute('data-plane-total'),'120');assert.equal(await elite.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
  const seen=new Set(),prices=new Set();
  for(let tier=1;tier<=10;tier++){
    await elite.locator('select').selectOption(String(tier));assert.equal(await elite.locator('[data-plane-id]').count(),12);
    for(const card of await elite.locator('[data-plane-id]').all()){
      seen.add(await card.getAttribute('data-plane-id'));prices.add(await card.locator('.hub-plane-price').innerText());
    }
  }
  assert.equal(seen.size,120);assert.equal(prices.size,20);
  const card=elite.locator('[data-plane-id="'+sku+'"]');
  await card.scrollIntoViewIfNeeded();
  assert.equal(await card.locator('.hub-plane-star-badge').count(),1);
  assert.equal(await elite.locator('[data-plane-id="hub-aurora-10"] .hub-plane-star-badge').count(),0);
  assert.equal(await card.locator('button').isDisabled(),true);
  assert.match(await card.locator('button').innerText(),lang==='ar'?/المستوى 10/:/level 10/i);
  assert.equal(await card.locator('.hub-plane-price').innerText(),'20 Pi');
  assert.equal(await page.evaluate(()=>!!window.fixturePiPayment),false);

  // Advance the trusted mock server checkpoint, not the client cache.
  level(10);await openGame();await openElite();
  await elite.locator('select').selectOption('10');
  await card.scrollIntoViewIfNeeded();
  await card.locator('button:enabled').waitFor();
  if(lang==='ar')await page.screenshot({path:'../../clipi-paid-elite-mobile-ar.png'});
  await card.locator('button').tap();
  await page.waitForFunction(()=>!!window.fixturePiPayment);
  const payment=await page.evaluate(()=>window.fixturePiPayment.data);
  assert.equal(payment.amount,20);assert.equal(payment.metadata.sku,sku);
  const orderId=payment.metadata.order;
  dto={identifier:receipt,direction:'user_to_app',network:'Pi Network',user_uid:'layout-fixture',to_address:receiver,
       amount:payment.amount,metadata:payment.metadata,status:{developer_approved:false,developer_completed:false,transaction_verified:false},transaction:null};
  assert.equal(db.prepare('SELECT granted FROM premium_order WHERE id=?').get(orderId).granted,null);
  assert.equal(await card.locator('.hub-plane-subscription').count(),0);
  await page.evaluate(id=>window.fixturePiPayment.callbacks.onReadyForServerApproval(id),receipt);
  assert.equal(dto.status.developer_approved,true);assert.equal(db.prepare('SELECT granted FROM premium_order WHERE id=?').get(orderId).granted,null);
  assert.equal(await card.locator('.hub-plane-subscription').count(),0);
  await page.evaluate(({id,tx})=>window.fixturePiPayment.callbacks.onReadyForServerCompletion(id,tx),{id:receipt,tx:txid});
  await card.locator('.hub-plane-subscription').waitFor();
  assert.match(await card.locator('.hub-plane-subscription').innerText(),lang==='ar'?/مملوكة/:/Owned/);
  const expiry=db.prepare('SELECT expires FROM premium_order_expiry WHERE order_id=?').get(orderId).expires;
  const granted=db.prepare('SELECT granted FROM premium_order WHERE id=?').get(orderId).granted;
  assert.equal(expiry-granted,7*86400);
  await card.getByRole('button',{name:lang==='ar'?'استخدام':'Equip'}).tap();
  await card.locator('.clipi-hangar-selected').waitFor();
  assert.equal(db.prepare("SELECT sku FROM premium_look WHERE uid=? AND slot='guardian_aircraft'").get(uid).sku,sku);
  await elite.locator('.clipi-sky-primary').tap();
  const before=ops.filter(op=>op==='premiumGuardianState').length;
  await game.locator('.clipi-sky-primary').tap();
  await game.locator('.hub-plane-trial-label').waitFor();
  await game.locator('.clipi-star-pulse-hud').waitFor();
  assert.equal(await game.locator('.clipi-star-pulse-hud button').isDisabled(),true);
  assert.match(await game.locator('.clipi-sky-score span').first().innerText(),/10/);
  assert.ok(ops.filter(op=>op==='premiumGuardianState').length>before,'fresh server ownership before gameplay');
  await game.locator('.clipi-sky-exit').tap();
  // Expire on server while the game is closed: locked entitlement becomes
  // available to buy again and cannot be selected on subsequent start.
  db.prepare('UPDATE premium_order_expiry SET expires=unixepoch()-1 WHERE order_id=?').run(orderId);
  await openGame();await openElite();await elite.locator('select').selectOption('10');
  await card.locator('button:enabled').waitFor();
  assert.equal(await card.locator('.hub-plane-subscription').count(),0);
  assert.match(await card.locator('button').innerText(),lang==='ar'?/شراء أسبوع/:/7 days/);
  await elite.locator('.clipi-sky-primary').tap();await game.locator('.clipi-sky-primary').tap();
  await page.waitForTimeout(200);
  assert.equal(await game.locator('.hub-plane-trial-label').count(),0);
  assert.equal(await game.locator('.clipi-star-pulse-hud').count(),0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM premium_order WHERE sku=?').get(sku).n,1,'no automatic renewal');
  await page.close();db.close();
 }
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS actual mobile Pi App AR/EN: 120 priced Elite cards, stage locks, legacy ownership, Pi SDK mock request for 20 Pi, no ownership until approved+completed, 7-day entitlement, equip/start fresh server verification, expiry returns to purchase, no auto renewal.');
}finally{globalThis.fetch=liveFetch;await browser.close()}

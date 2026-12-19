import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {ownerAdmin,ownerManagedGiftCost,ownerManagedGifts,ownerPublicContent,queueOwnerNotices} from './owner-admin.mjs';
import {customGiftEventSql,customGiftTile} from './custom-gifts.mjs';
import {roomStore} from './room-controls.mjs';
import {deliverSocialPush} from './social-push.mjs';

const owner='pi:owner';
const json=(body,status=200)=>({body,status});
async function fixture(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  const db={prepare(query){return {query,bind(...args){const stmt=sql.prepare(query);return {
    first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})
  };}};},batch(items){return items.map(s=>s.all?s.all():sql.exec(s.query));}};
  const q=await roomStore(db);
  const act=(input,actor=owner,deps)=>ownerAdmin(q,actor,owner,input,json,deps);
  return {q,act};
}
const selection=(section,fields,extra={})=>({section,id:crypto.randomUUID(),revision:0,position:1,enabled:true,platform:'both',fields,...extra});

test('owner-only changes publish to the chosen platform, keep revisions and retain deleted gifts in old receipts',async t=>{
  const {q,act}=await fixture(t);
  const assetId=crypto.randomUUID(),image='/owner-media/'+assetId;
  q('INSERT INTO owner_admin_asset VALUES(?,?,?,?,?)',assetId,'image','image/png',owner,Date.now()).run();
  const gift=selection('gifts',{nameAr:'نجمة',nameEn:'Star',diamonds:35,category:'small',image,seconds:5,size:'medium'},{platform:'phone'});
  const save=(params,actor)=>act({op:'ownerAdminSave',...params},actor);
  assert.equal((await save(gift,'pi:staff')).status,403);
  assert.equal((await act({op:'ownerAdminAudit'},'pi:viewer')).status,403);
  assert.equal((await save({...gift,fields:{...gift.fields,image:'/owner-media/'+crypto.randomUUID()}})).status,422);
  assert.equal((await save(gift)).status,201);
  assert.equal((await save(gift)).status,409);
  assert.equal((await ownerManagedGifts(q,false)).length,0);
  const [tile]=await ownerManagedGifts(q,true);
  assert.equal(tile[7].nameEn,'Star');
  assert.equal(await ownerManagedGiftCost(q,tile[1],true),35);
  assert.equal(await ownerManagedGiftCost(q,tile[1],false),undefined);
  assert.equal((await save({...gift,revision:1,fields:{...gift.fields,diamonds:40,nameEn:'New Star'}})).status,200);
  assert.equal((await save({...gift,revision:2,remove:true})).status,200);
  assert.equal(await ownerManagedGiftCost(q,tile[1],true),undefined);
  const previous=q('SELECT '+customGiftEventSql('gift',true)+' FROM (SELECT ? AS gift)',tile[1]).first();
  assert.equal(customGiftTile(JSON.parse(previous.customGift))[1],tile[1]);
  const history=(await act({op:'ownerAdminAudit'})).body.history;
  assert.deepEqual(history.map(row=>row.operation),['حذف','تعديل','إضافة']);
  assert.ok(history.every(row=>row.actor===owner&&row.changedAt>0));
});

test('wallet adjustments record the written reason, enforce scope and available funds, and deduplicate retries',async t=>{
  const {q,act}=await fixture(t);
  q('INSERT INTO public_numbers(number,uid,cost) VALUES(?,?,0)','12345','phone-user').run();
  q('INSERT INTO public_numbers(number,uid,cost) VALUES(?,?,0)','21234','pi:buyer').run();
  q('INSERT INTO short_profile(uid,name,avatar) VALUES(?,?,?)','phone-user','Walid','👤').run();
  const hits=await act({op:'ownerAdminUsers',query:'wal'});
  assert.deepEqual(hits.body.users.map(row=>row.uid),['phone-user']);
  const modify=(overrides={})=>act({op:'ownerAdminUserChange',target:'phone-user',action:'credit',amount:30,
    reason:'تصحيح الرصيد',nonce:crypto.randomUUID(),...overrides});
  assert.equal((await modify({reason:''})).status,400);
  assert.equal((await modify({action:'debit'})).status,409);
  const nonce=crypto.randomUUID();
  assert.equal((await modify({nonce})).body.balance,30);
  assert.equal((await modify({nonce})).body.balance,30);
  assert.equal((await modify({action:'debit',amount:5})).body.balance,25);
  assert.equal((await modify({action:'verify',revision:0})).status,200);
  const phone=(await act({op:'ownerAdminUser',target:'phone-user'})).body.user;
  assert.equal(phone.verified,true);
  assert.equal(phone.adjustments.length,2);
  assert.equal(phone.adjustments[0].reason,'تصحيح الرصيد');
  assert.equal((await modify({target:'pi:buyer',amount:10})).body.balance,10);
});

test('scheduled notices isolate recipients and enqueue each device at most once',async t=>{
  const {q,act}=await fixture(t);
  const now=Date.now();
  const notice=selection('notifications',{nameAr:'اختبار',nameEn:'Test',bodyAr:'رسالة',bodyEn:'Message',
    recipient:'one',sendAt:now-1000});
  const response=await act({op:'ownerAdminSave',...notice});
  assert.equal(response.status,201);
  assert.equal((await ownerPublicContent(q,'pi','two',now)).notices.length,0);
  assert.equal((await ownerPublicContent(q,'phone','one',now)).notices.length,1);
  assert.equal((await act({op:'ownerAdminSave',...notice,revision:1})).status,409);
  q('INSERT INTO social_push_device VALUES(?,?,?,unixepoch())','ExpoPushToken[test_one]','one','en').run();
  q('INSERT INTO social_push_device VALUES(?,?,?,unixepoch())','ExpoPushToken[test_two]','two','ar').run();
  await queueOwnerNotices(q);
  await queueOwnerNotices(q);
  const all=q('SELECT recipient FROM social_push_delivery').all().results;
  assert.deepEqual(all.map(row=>row.recipient),['one']);
  await deliverSocialPush(q,{},async(url,request)=>{
    assert.ok(url.endsWith('/send'));
    const [delivery]=JSON.parse(request.body);
    assert.equal(delivery.title,'Test');
    assert.equal(delivery.body,'Message');
    return Response.json({data:[{status:'ok',id:'receipt'}]});
  });
});

test('frame and entrance purchases use the selected wallet, honor the quoted price, and expire without deleting receipts',async t=>{
  const {q,act}=await fixture(t);
  const {ownerCosmetics,ownerCosmeticLooks}=await import('./owner-admin.mjs');
  const asset=crypto.randomUUID();
  q('INSERT INTO owner_admin_asset VALUES(?,?,?,?,?)',asset,'image','image/png',owner,Date.now()).run();
  const frame=selection('frames',{nameAr:'الإطار',nameEn:'Frame',image:'/owner-media/'+asset,diamonds:30,term:'week',level:1});
  assert.equal((await act({op:'ownerAdminSave',...frame})).status,201);
  const buy=(mobile,price=30,nonce=crypto.randomUUID())=>ownerCosmetics(q,'viewer',{op:'managedCosmeticBuy',id:frame.id,section:'frames',price,nonce},mobile,json);
  q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)','store:first','viewer',32,'first').run();
  assert.equal((await buy(false)).status,409);
  assert.equal((await buy(true,25)).status,409);
  const nonce=crypto.randomUUID(),receipt=await buy(true,30,nonce);
  assert.equal(receipt.status,200);
  assert.equal((await buy(true,30,nonce)).body.expires,receipt.body.expires);
  assert.equal((await buy(true)).status,409);
  const equip=(mobile)=>ownerCosmetics(q,'viewer',{op:'managedCosmeticEquip',id:frame.id,section:'frames'},mobile,json);
  assert.equal((await equip(false)).status,409);
  assert.equal((await equip(true)).status,200);
  assert.equal((await ownerCosmeticLooks(q,['viewer'],'phone')).get('viewer').managedFrame.nameEn,'Frame');
  q('UPDATE owner_cosmetic_order SET expires=unixepoch()-1').run();
  assert.equal((await ownerCosmeticLooks(q,['viewer'],'phone')).size,0);
  assert.equal(q('SELECT count(*) AS n FROM owner_cosmetic_order').first().n,1);
});

test('owner can remove an agent without losing stock or movement history and archived cases keep their evidence',async t=>{
  const {q,act}=await fixture(t);
  q('INSERT INTO public_numbers(number,uid,cost) VALUES(?,?,0)','12345','agent').run();
  q('INSERT INTO recharge_agent_stock(uid,diamonds) VALUES(?,?)','agent',50).run();
  const agent={op:'ownerAdminAgentSave',id:'agent',revision:0,name:'وكيل',commission:5,position:1,enabled:true};
  assert.equal((await act(agent,'staff')).status,403);
  assert.equal((await act(agent)).status,200);
  assert.equal((await act({op:'ownerAdminAgents'})).body.agents[0].stock,50);
  assert.equal((await act({...agent,revision:1,remove:true})).status,200);
  assert.equal((await act({op:'ownerAdminAgents'})).body.agents[0].enabled,0);
  assert.equal(q('SELECT diamonds FROM recharge_agent_stock WHERE uid=?','agent').first().diamonds,50);
  const id=crypto.randomUUID();
  q("INSERT INTO support_case(id,uid,kind,subject,detail,created) VALUES(?,?,'room',?,?,unixepoch())",id,'viewer','subject','details').run();
  q('INSERT INTO case_evidence(case_id,target) VALUES(?,?)',id,'account').run();
  const decide=(revision,action)=>act({op:'ownerAdminCaseDecision',id,revision,action});
  assert.equal((await decide(0,'archive')).status,409);
  assert.equal((await decide(0,'accept')).status,200);
  assert.equal((await decide(1,'archive')).status,200);
  assert.equal((await act({op:'ownerAdminCaseList'})).body.cases.length,0);
  assert.equal(q('SELECT target FROM case_evidence WHERE case_id=?',id).first().target,'account');
});

test('Pi pack revisions cannot change an approved amount or accept a stale offer for a new approval',async t=>{
  const {q,act}=await fixture(t);
  const {matchesManagedPiPack,ownerPiPacks}=await import('./owner-admin.mjs');
  const pack=selection('packs',{nameAr:'باقة',nameEn:'Pack',diamonds:1000,bonus:100,piMicros:1000000},{platform:'pi'});
  assert.equal((await act({op:'ownerAdminSave',...pack})).status,201);
  const meta={packId:pack.id,packRevision:1,diamonds:1100};
  assert.equal((await ownerPiPacks(q))[0].bonus,100);
  assert.equal(await matchesManagedPiPack(q,meta,1,false),true);
  assert.equal(await matchesManagedPiPack(q,{...meta,diamonds:1200},1,false),false);
  assert.equal(await matchesManagedPiPack(q,meta,1.01,false),false);
  await act({op:'ownerAdminSave',...pack,revision:1,enabled:false});
  assert.equal((await ownerPiPacks(q)).length,0);
  assert.equal(await matchesManagedPiPack(q,meta,1,false),false);
  assert.equal(await matchesManagedPiPack(q,meta,1,true),true);
  const phone={...pack,id:crypto.randomUUID(),platform:'phone',fields:{...pack.fields,usdCents:99}};
  assert.equal((await act({op:'ownerAdminSave',...phone})).status,422);
});

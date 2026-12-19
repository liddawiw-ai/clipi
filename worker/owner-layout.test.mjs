import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {appOwnerSchema} from './app-owners.mjs';
import {customGiftSchema,customGiftVisibilitySchema,upgradeCustomGifts} from './custom-gifts.mjs';
import {editLayout,ownerLayoutSchema,readLayout} from './owner-layout.mjs';
import {arrange,arrangeGifts,profileGroups} from '../owner-layout.mjs';
import {roomVideoGifts} from '../room-video-gifts.mjs';

test('owner publishes independent profile and gift ordering and can restore defaults',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const sql of [appOwnerSchema,customGiftSchema,...customGiftVisibilitySchema,...ownerLayoutSchema])db.exec(sql);
  const q=(sql,...args)=>({
    all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args),
    run:()=>({meta:db.prepare(sql).run(...args)}),
  });
  await upgradeCustomGifts({prepare:sql=>sql,batch:async statements=>{
    for(const statement of statements)db.exec(statement);
  }},q);
  const save=(params,uid='owner')=>editLayout(q,uid,'owner',{
    op:'ownerLayoutSave',platform:'pi',kind:'profile',section:'shortcuts',revision:0,order:[],hidden:[],...params,
  },(body,status=200)=>({body,status}));
  const draft={order:['inventory','vipBenefits'],hidden:['store']};
  assert.equal((await save(draft,'viewer')).status,403);
  assert.equal((await save({order:['ownerConsole']})).status,409);
  assert.equal((await save({section:'settings',hidden:['profilePrivacy']})).status,409);
  assert.equal((await save(draft)).status,200);
  assert.equal((await save({order:['store']})).status,409);
  const pi=(await readLayout(q,'pi','profile')).shortcuts;
  const initial=profileGroups('pi').shortcuts;
  assert.deepEqual(arrange(initial,pi).map(row=>row[0]).slice(0,2),draft.order);
  assert.equal(arrange(initial,pi).some(row=>row[0]==='store'),false);
  assert.deepEqual(await readLayout(q,'phone','profile'),{});
  assert.equal((await save({revision:pi.revision})).status,200);
  assert.deepEqual(arrange(initial,(await readLayout(q,'pi','profile')).shortcuts),initial);
  const giftOrder={kind:'gifts',section:'small',platform:'phone',order:['gift-gold-star','gift-love-rose']};
  assert.equal((await save({...giftOrder,order:['dream-wedding']})).status,409);
  assert.equal((await save(giftOrder)).status,200);
  const gifts=arrangeGifts(roomVideoGifts,await readLayout(q,'phone','gifts'));
  assert.deepEqual(gifts.filter(gift=>gift[4]==='هدايا صغيرة').slice(0,2).map(gift=>gift[3]),giftOrder.order);
  assert.deepEqual(gifts.map(gift=>gift[4]),roomVideoGifts.map(gift=>gift[4]));
  assert.equal(gifts.find(gift=>gift[3]==='gift-love-rose'),roomVideoGifts.find(gift=>gift[3]==='gift-love-rose'));
  assert.deepEqual(await readLayout(q,'pi','gifts'),{});
});

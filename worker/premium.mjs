import {isRetiredCarEntrance} from '../pi-web/entranceStyles.mjs';
import {diamondBalance,shopOrderSchema} from './diamond-wallet.mjs';
import {formerShopBundleId,isRetiredShopFrame,shopItems,shopNewPremium,shopBundle,shopBundleIncludes,vipShopFrame} from '../pi-web/shop-catalog.mjs';
import {recordedEntrances} from './android-entrance-catalog.mjs';
import {serviceCatalog,premiumItems as sharedPremiumItems,premiumItemDays,limitedOffer,formerLimitedOfferId} from '../pi-web/premium-catalog.mjs';
import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {parseManagedCosmeticSku} from '../pi-web/owner-admin-catalog.mjs';
import {linkedPi,linkStore} from './pi-account-link.mjs';
import {profileByPublicNumber} from './pi-number-store.mjs';
import {commerceAircraft,commercePaidAircraft,eliteAircraft,aircraftById,isPaidAircraft,isEliteAircraft,defaultAircraft,activeAircraft} from '../pi-web/sky-guardian-catalog.mjs';

const premiumItems={...sharedPremiumItems,...recordedEntrances,...shopNewPremium};
const vip=serviceCatalog.find(p=>p.id==='vip');
const week=vip.days*86400;
const eliteRentalSeconds=7*86400;
const eliteRentalSkus=eliteAircraft.map(item=>"'"+item.id+"'").join(',');
const rentalSkus=[formerLimitedOfferId,...Object.keys(premiumItems)]
  .filter(sku=>premiumItemDays(sku)).map(sku=>"'"+sku+"'").join(',');
const defaultPrices=Object.fromEntries(Object.entries(premiumItems)
  .filter(([,item])=>item.price!=null).map(([sku,item])=>[sku,item.price]));
const ownerCosmeticsSql=uid=>`(${appOwnerSql(uid)} AND (
  (?=1 AND ${uid} GLOB 'pi:*') OR EXISTS(SELECT 1 FROM premium_owner_access a WHERE a.uid=${uid})
))`;
const ownerAccessSql=`SELECT 1 FROM (SELECT ? AS uid) account WHERE ${ownerCosmeticsSql('account.uid')}`;
export const premiumSchema=[
  shopOrderSchema,
  `CREATE TABLE IF NOT EXISTS premium_order(
    id TEXT PRIMARY KEY, uid TEXT NOT NULL, sku TEXT NOT NULL, network TEXT NOT NULL,
    price INTEGER NOT NULL CHECK(price>0), created INTEGER NOT NULL, payment TEXT UNIQUE,
    txid TEXT UNIQUE, granted INTEGER, closed INTEGER NOT NULL DEFAULT 0)`,
  'CREATE UNIQUE INDEX IF NOT EXISTS premium_open ON premium_order(uid,sku,network) WHERE granted IS NULL AND closed=0',
  'CREATE INDEX IF NOT EXISTS premium_inventory ON premium_order(uid,sku,granted)',
  'CREATE TABLE IF NOT EXISTS premium_guardian_elite_recipient(order_id TEXT PRIMARY KEY,receiver TEXT NOT NULL)',
  `CREATE TRIGGER IF NOT EXISTS premium_guardian_elite_receiver_cleanup AFTER DELETE ON premium_order
    BEGIN DELETE FROM premium_guardian_elite_recipient WHERE order_id=OLD.id; END`,
  'CREATE TABLE IF NOT EXISTS premium_order_expiry(order_id TEXT PRIMARY KEY, expires INTEGER NOT NULL)',
  `CREATE TRIGGER IF NOT EXISTS premium_guardian_elite_expiry AFTER UPDATE OF granted ON premium_order
    WHEN OLD.granted IS NULL AND NEW.granted IS NOT NULL AND NEW.sku IN (${eliteRentalSkus})
    BEGIN INSERT OR IGNORE INTO premium_order_expiry(order_id,expires) VALUES(NEW.id,NEW.granted+${eliteRentalSeconds}); END`,
  `CREATE TRIGGER IF NOT EXISTS premium_set_expiry AFTER UPDATE OF granted ON premium_order
    WHEN OLD.granted IS NULL AND NEW.granted IS NOT NULL AND NEW.sku IN (${rentalSkus})
    BEGIN INSERT OR IGNORE INTO premium_order_expiry(order_id,expires) VALUES(NEW.id,NEW.granted+${week}); END`,
  `CREATE TRIGGER IF NOT EXISTS premium_new_limited_expiry AFTER UPDATE OF granted ON premium_order
    WHEN OLD.granted IS NULL AND NEW.granted IS NOT NULL AND NEW.sku='${limitedOffer.id}'
    BEGIN INSERT OR IGNORE INTO premium_order_expiry(order_id,expires) VALUES(NEW.id,NEW.granted+${week}); END`,
  'CREATE TABLE IF NOT EXISTS premium_gift(id TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL, sku TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER)',
  'CREATE INDEX IF NOT EXISTS premium_gift_recipient ON premium_gift(recipient)',
  'CREATE TABLE IF NOT EXISTS premium_owner_access(uid TEXT PRIMARY KEY NOT NULL)',
  'CREATE TABLE IF NOT EXISTS premium_price(sku TEXT PRIMARY KEY,price INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS premium_look(uid TEXT NOT NULL,slot TEXT NOT NULL,sku TEXT NOT NULL,PRIMARY KEY(uid,slot))'
];
const activeSql=`granted IS NOT NULL AND (sku<>'vip' OR granted+${week}>unixepoch())
  AND NOT EXISTS(SELECT 1 FROM premium_order_expiry e WHERE e.order_id=premium_order.id AND e.expires<=unixepoch())`;
function validSku(sku){return sku==='vip'||sku===limitedOffer.id||sku===shopBundle.id||sku===formerShopBundleId||sku===formerLimitedOfferId||Object.hasOwn(premiumItems,sku)||isPaidAircraft(sku)||!!parseManagedCosmeticSku(sku)}
function canUse(sku,access,ownerAccess){
  if(isRetiredCarEntrance(premiumItems[sku]?.ride))return false;
  return ownerAccess||access.has(sku)||shopBundleIncludes(shopBundle.id,sku)&&access.has(shopBundle.id)||
    shopBundleIncludes(formerShopBundleId,sku)&&access.has(formerShopBundleId)||
    (access.has(limitedOffer.id)&&limitedOffer.items.includes(sku))||
    (access.has(formerLimitedOfferId)&&['naval-crown','royal-ocean-liner'].includes(sku))||
    (access.has('vip')&&premiumItems[sku]?.includedInVip);
}
async function activeBenefits(q,uid){
  const [orders,gifts,phone]=await Promise.all([
    q(`SELECT sku,payment,MAX(granted) AS granted,
      CASE WHEN sku='vip' THEN granted+${week} ELSE (SELECT expires FROM premium_order_expiry WHERE order_id=premium_order.id) END AS expires
      FROM premium_order WHERE uid=? AND ${activeSql} GROUP BY sku`,uid).all(),
    q('SELECT sku,CASE WHEN COUNT(*)>COUNT(expires) THEN NULL ELSE MAX(expires) END AS expires FROM premium_gift WHERE recipient=? AND (expires IS NULL OR expires>unixepoch()) GROUP BY sku',uid).all(),
    q('SELECT sku,purchased FROM premium_phone_purchase WHERE uid=?',uid).all()
  ]);
  const owned=orders.results.map(row=>({sku:row.sku,receipt:row.payment,expires:row.expires??null}));
  for(const row of phone.results)if(!owned.some(item=>item.sku===row.sku))
    owned.push({sku:row.sku,receipt:null,expires:null});
  const gifted=gifts.results;
  return {owned,gifted,access:new Set([...owned,...gifted].map(row=>row.sku))};
}
function network(env){return env.PI_GIFTS_NETWORK==='mainnet'?'Pi Network':env.PI_GIFTS_TESTNET==='1'?'Pi Testnet':null}
function isCancelled(payment){return payment.status?.cancelled===true||payment.status?.user_cancelled===true}
function hasNoTransaction(payment){
  return payment.transaction===null&&payment.status?.transaction_verified===false&&payment.status?.developer_completed===false;
}

function appearanceFor(looks,access,ownerAccess){
  const vip=ownerAccess||access.has('vip')||access.has(limitedOffer.id)||access.has(formerLimitedOfferId);
  function selected(slot,fallback){
    const item=looks.find(look=>look.slot===slot)?.sku;
    return item===''?'':item&&canUse(item,access,ownerAccess)?item:vip?fallback:'';
  }
  const ribbon=selected('ribbon','');
  return {vip,frame:selected('frame',vipShopFrame),entrance:selected('entrance','ember-dragon'),...(ribbon?{ribbon}:{})};
}
export async function premiumAppearance(q,uid,configuredOwnerUid,piOwnerAccess=false){
  const [{access},looks,ownerAccess]=await Promise.all([
    activeBenefits(q,uid),q('SELECT slot,sku FROM premium_look WHERE uid=?',uid).all(),
    q(ownerAccessSql,uid,configuredOwnerUid??null,Number(piOwnerAccess)).first()
  ]);
  return appearanceFor(looks.results,access,!!ownerAccess);
}

export async function premiumMicFrames(q,room,ownerUid,cutoff,configuredOwnerUid,piOwnerAccess=false){
  const {results}=await q(`WITH seated AS (
    SELECT uid FROM room_member WHERE room=? AND banned=0 AND seen>=? AND (seat BETWEEN 1 AND 9 OR (uid=? AND seat=0))
  )
  SELECT premium_order.uid,premium_order.sku,'order' AS source FROM seated s JOIN premium_order ON premium_order.uid=s.uid
    WHERE ${activeSql}
  UNION ALL SELECT g.recipient,g.sku,'gift' FROM seated s JOIN premium_gift g ON g.recipient=s.uid
    WHERE g.expires IS NULL OR g.expires>unixepoch()
  UNION ALL SELECT p.uid,p.sku,'order' FROM seated s JOIN premium_phone_purchase p ON p.uid=s.uid
  UNION ALL SELECT l.uid,l.sku,'look' FROM seated s JOIN premium_look l ON l.uid=s.uid AND l.slot='frame'
  UNION ALL SELECT s.uid,'','owner' FROM seated s WHERE ${ownerCosmeticsSql('s.uid')}`,
    room,cutoff,ownerUid,configuredOwnerUid??null,Number(piOwnerAccess)).all();
  const states=new Map();
  for(const row of results){
    if(!states.has(row.uid))states.set(row.uid,{looks:[],access:new Set(),owner:false});
    const state=states.get(row.uid);
    if(row.source==='look')state.looks.push({slot:'frame',sku:row.sku});
    else if(row.source==='owner')state.owner=true;
    else state.access.add(row.sku);
  }
  return new Map([...states].map(([uid,state])=>[uid,appearanceFor(state.looks,state.access,state.owner).frame]));
}

export async function premiumAccount(q,uid,input,env,json,piNumbers=env.PI_GIFTS_NETWORK==='mainnet',mobile=false){
  const {op,sku}=input, net=network(env);
  const piOwnerAccess=piNumbers&&!mobile&&env.PI_GIFTS_NETWORK==='mainnet';
  // Private Pi-only hangar. Real checkout stays disabled until the operator
  // explicitly enables it after pricing approval. Existing receipts can still
  // finish/recover if sales are later paused.
  const guardianAccess=!mobile&&uid.startsWith('pi:')&&(piNumbers||net==='Pi Testnet');
  const guardianSales=guardianAccess&&env.CLIPI_GUARDIAN_PURCHASES==='1'&&!!env.PI_NETWORK_API_KEY;
  // Elite has an independent, fail-closed activation gate. Only the verified
  // public receiving address is configured; no outgoing wallet credentials.
  const eliteReceiver=typeof env.CLIPI_GUARDIAN_ELITE_RECEIVER==='string'&&/^G[A-Z2-7]{55}$/.test(env.CLIPI_GUARDIAN_ELITE_RECEIVER)?env.CLIPI_GUARDIAN_ELITE_RECEIVER:null;
  const eliteSales=guardianSales&&net==='Pi Network'&&env.CLIPI_GUARDIAN_ELITE_PURCHASES==='1'&&!!eliteReceiver;
  const saleEnabled=key=>isEliteAircraft(key)?eliteSales:guardianSales;
  // D1 supports a maximum of 100 bound variables. One JSON catalog bind
  // covers every trusted SKU without interpolating data into SQL.
  const aircraftList=JSON.stringify(commercePaidAircraft.map(item=>item.id));
  const aircraftSet='(SELECT value FROM json_each(?))';
  // The verified account's stored next stage, not a caller-supplied rank or
  // local cache, is used as the minimum purchase unlock level.
  async function guardianLevel(){
    const row=await q("SELECT next_stage FROM arcade_progress WHERE uid=? AND kind='guardian'",uid).first();
    return Number.isSafeInteger(row?.next_stage)&&row.next_stage>=1?row.next_stage:1;
  }
  async function guardianState(){
    const [receipts,look,pending,guardianStage]=await Promise.all([
      q(`SELECT sku,MAX((SELECT expires FROM premium_order_expiry WHERE order_id=premium_order.id)) AS expires
        FROM premium_order WHERE uid=? AND network=? AND sku IN ${aircraftSet} AND ${activeSql}
        GROUP BY sku`,uid,net,aircraftList).all(),
      q("SELECT sku FROM premium_look WHERE uid=? AND slot='guardian_aircraft'",uid).first(),
      q(`SELECT sku,payment FROM premium_order WHERE uid=? AND network=? AND sku IN ${aircraftSet} AND payment IS NOT NULL AND granted IS NULL AND closed=0`,uid,net,aircraftList).all(),
      guardianLevel()
    ]);
    const serverNow=Math.floor(Date.now()/1000);
    const active=receipts.results.filter(row=>!isEliteAircraft(row.sku)||Number.isSafeInteger(row.expires)&&row.expires>serverNow);
    const owned=[defaultAircraft,...active.map(row=>row.sku)];
    const expiries=Object.fromEntries(active.filter(row=>isEliteAircraft(row.sku)).map(row=>[row.sku,row.expires]));
    return {network:net,enabled:guardianSales,eliteEnabled:eliteSales,owned,selected:activeAircraft(look?.sku,owned),
      serverNow,expiries,guardianStage,prices:Object.fromEntries(commerceAircraft.map(item=>[item.id,item.price])),pending:pending.results};
  }
  if(op==='premiumGuardianState'||op==='premiumGuardianEquip'){
    if(!guardianAccess)return json({error:'غير مصرح'},403);
    if(op==='premiumGuardianState')return json(await guardianState());
    const item=aircraftById(sku);
    if(!item)return json({error:'طلب غير صالح'},400);
    const state=await guardianState();
    if(!state.owned.includes(sku))return json({error:'يتطلب امتلاك المقتنى'},403);
    await q("INSERT INTO premium_look(uid,slot,sku) VALUES(?,'guardian_aircraft',?) ON CONFLICT(uid,slot) DO UPDATE SET sku=excluded.sku",uid,sku).run();
    return json({...state,selected:sku});
  }
  if(!net)return json({error:'الدفع غير متاح حالياً.'},503);
  const allowedPrice=(key,price)=>!Object.hasOwn(shopItems,key)||(price>=5_000_000&&price<=30_000_000);
  const salePrices=Object.fromEntries(Object.values(shopItems).map(item=>[item.sku,item.pi]));
  const priceFor=async key=>{
    if(isPaidAircraft(key))return aircraftById(key).price;
    if(key===shopBundle.id)return shopBundle.price;
    if(key==='vip'||key===limitedOffer.id)return key==='vip'?vip.price:limitedOffer.price;
    const price=(await q('SELECT price FROM premium_price WHERE sku=?',key).first())?.price;
    return price&&allowedPrice(key,price)?price:salePrices[key]??premiumItems[key]?.price??null;
  };
  if(op==='premiumState'){
    const [benefits,looks,prices,owner,pending,ownerAccess]=await Promise.all([
      activeBenefits(q,uid),q('SELECT slot,sku FROM premium_look WHERE uid=?',uid).all(),
      q('SELECT sku,price FROM premium_price').all(),isAppOwner(q,uid,env.CLIPI_OWNER_UID),
      q('SELECT sku,payment FROM premium_order WHERE uid=? AND network=? AND payment IS NOT NULL AND granted IS NULL AND closed=0',uid,net).all(),
      q(ownerAccessSql,uid,env.CLIPI_OWNER_UID??null,Number(piOwnerAccess)).first()
    ]);
    return json({network:net,enabled:!!env.PI_NETWORK_API_KEY,owner,ownerAccess:!!ownerAccess,
      appearance:appearanceFor(looks.results,benefits.access,!!ownerAccess),pending:pending.results,
      prices:{...defaultPrices,...salePrices,...Object.fromEntries(prices.results.filter(p=>allowedPrice(p.sku,p.price)).map(p=>[p.sku,p.price])),vip:vip.price,[limitedOffer.id]:limitedOffer.price,[shopBundle.id]:shopBundle.price},
      owned:benefits.owned.filter(item=>!isPaidAircraft(item.sku)),gifted:benefits.gifted.filter(item=>!isPaidAircraft(item.sku))});
  }
  if(op==='premiumPhoneBuy'){
    if(!mobile)return json({error:'غير مصرح'},403);
    const item=Object.hasOwn(shopItems,sku)&&!isRetiredShopFrame(sku)?shopItems[sku]:null;
    if(!item||input.price!==item.diamonds)return json({error:'تغيّر السعر. حدّث العرض.'},409);
    // The purchase records both the entitlement and its debit in one statement.
    await q(`INSERT INTO premium_phone_purchase(uid,sku,cost,purchased)
      SELECT ?,?,?,unixepoch() WHERE (${diamondBalance(true)})>=?
      ON CONFLICT(uid,sku) DO NOTHING`,uid,sku,item.diamonds,uid,uid,item.diamonds).run();
    const order=await q('SELECT cost FROM premium_phone_purchase WHERE uid=? AND sku=?',uid,sku).first();
    if(!order)return json({error:'رصيد الألماس غير كافٍ'},409);
    const wallet=await q(`SELECT ${diamondBalance(true)} AS diamonds`,uid,uid).first();
    return json({purchased:true,diamonds:wallet.diamonds});
  }
  if(op==='premiumGiftPreview'||op==='premiumGift'){
    if(!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
    const {number,requestId,recipient}=input;
    if(typeof number!=='string'||!/^\d{1,15}$/.test(number))return json({error:'معرّف غير صالح'},400);
    if(op==='premiumGift'){
      if(!validSku(sku)||isPaidAircraft(sku)||isRetiredCarEntrance(premiumItems[sku]?.ride)||typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId)||typeof recipient!=='string')
        return json({error:'طلب غير صالح'},400);
      const prior=await q('SELECT sender,recipient,sku,expires FROM premium_gift WHERE id=?',requestId).first();
      if(prior)return prior.sender===uid&&prior.recipient===recipient&&prior.sku===sku?
        json({gifted:true,expires:prior.expires}):json({error:'طلب غير صالح'},409);
    }
    const target=await profileByPublicNumber(q,number,piNumbers);
    if(!target)return json({error:'لم يتم العثور على الحساب'},404);
    if(op==='premiumGiftPreview')return json({recipient:target.uid,name:target.name??'',avatar:target.avatar??'',number});
    if(target.uid!==recipient)return json({error:'تغيّر الحساب المستلم. تحقّق منه مجددًا.'},409);
    const days=premiumItemDays(sku);
    await q(`INSERT OR IGNORE INTO premium_gift(id,sender,recipient,sku,created,expires)
      VALUES(?,?,?,?,unixepoch(),CASE WHEN ? IS NULL THEN NULL ELSE unixepoch()+?*86400 END)`,requestId,uid,recipient,sku,days,days).run();
    const gift=await q('SELECT sender,recipient,sku,expires FROM premium_gift WHERE id=?',requestId).first();
    return gift?.sender===uid&&gift.recipient===recipient&&gift.sku===sku?json({gifted:true,expires:gift.expires}):json({error:'طلب غير صالح'},409);
  }
  if(op==='premiumEnableOwnerAccess'){
    if(!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
    await q('INSERT OR IGNORE INTO premium_owner_access(uid) VALUES(?)',uid).run();
    return json({enabled:true});
  }
  if(op==='premiumPrice'){
    if(!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
    if(!(Object.hasOwn(sharedPremiumItems,sku)||Object.hasOwn(shopItems,sku))||isRetiredCarEntrance(premiumItems[sku]?.ride)||premiumItems[sku].limitedOnly||!Number.isSafeInteger(input.price)||input.price<1||input.price>1000000000000||!allowedPrice(sku,input.price))
      return json({error:'سعر غير صالح'},400);
    await q('INSERT INTO premium_price(sku,price) VALUES(?,?) ON CONFLICT(sku) DO UPDATE SET price=excluded.price',sku,input.price).run();
    return json({saved:true});
  }
  if(op==='premiumEquip'){
    const slot=premiumItems[sku]?.slot;
    if(!Object.hasOwn(premiumItems,sku)||!slot)return json({error:'طلب غير صالح'},400);
    const [{access},ownerAccess]=await Promise.all([activeBenefits(q,uid),q(ownerAccessSql,uid,env.CLIPI_OWNER_UID??null,Number(piOwnerAccess)).first()]);
    if(input.remove!==true&&!canUse(sku,access,!!ownerAccess))return json({error:'يتطلب امتلاك المقتنى'},403);
    if(input.remove===true)await q("UPDATE premium_look SET sku='' WHERE uid=? AND slot=? AND sku=?",uid,slot,sku).run();
    else await q('INSERT INTO premium_look(uid,slot,sku) VALUES(?,?,?) ON CONFLICT(uid,slot) DO UPDATE SET sku=excluded.sku',uid,slot,sku).run();
    return json({saved:true});
  }
  if(!env.PI_NETWORK_API_KEY)return json({error:'الدفع غير متاح حالياً.'},503);
  if(op==='premiumQuote'){
    if(isPaidAircraft(sku)&&!saleEnabled(sku))return json({error:'الدفع غير متاح حالياً.'},403);
    if(mobile)return json({error:'غير مصرح'},403);
    if(!validSku(sku)||isRetiredShopFrame(sku)||sku===formerShopBundleId||sku===formerLimitedOfferId||isRetiredCarEntrance(premiumItems[sku]?.ride)||premiumItems[sku]?.limitedOnly)return json({error:'طلب غير صالح'},400);
    const managed=parseManagedCosmeticSku(sku);
    if(managed){
      if(!piOwnerAccess)return json({error:'غير مصرح'},403);
      if(await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'يمكن للمالك استخدام العنصر مباشرة'},409);
      const {section,id:item}=managed;
      const price=input.price;
      if(!Number.isSafeInteger(price)||price<1)return json({error:'أعد تحميل السعر'},422);
      await q(`UPDATE premium_order SET closed=1 WHERE uid=? AND sku=? AND network=? AND granted IS NULL
        AND payment IS NULL AND (price<>? OR created<unixepoch()-900)`,uid,sku,net,price).run();
      await q(`INSERT OR IGNORE INTO premium_order(id,uid,sku,network,price,created)
        SELECT ?,?,?,?,?,unixepoch() FROM owner_admin_current a
        WHERE a.section=? AND a.id=? AND a.platform IN ('pi','both') AND a.enabled=1 AND a.archived=0
          AND json_extract(a.document,'$.piMicros')=?
          AND NOT EXISTS(SELECT 1 FROM owner_cosmetic_entitlement o WHERE o.uid=? AND o.scope='pi'
            AND o.kind=a.section AND o.item=a.id AND (o.expires IS NULL OR o.expires>unixepoch()))`,
        crypto.randomUUID(),uid,sku,net,price,section,item,price,uid).run();
      const order=await q(`SELECT p.id,p.price,p.payment FROM premium_order p
        JOIN owner_admin_current a ON a.section=? AND a.id=?
        WHERE p.uid=? AND p.sku=? AND p.network=? AND p.granted IS NULL AND p.closed=0
          AND (p.payment IS NOT NULL OR (p.price=? AND a.enabled=1 AND a.archived=0
            AND a.platform IN ('pi','both') AND json_extract(a.document,'$.piMicros')=?))`,
        section,item,uid,sku,net,price,price).first();
      return order?json(order):json({error:'تغيّر السعر أو العنصر غير متاح. حدّث العرض.'},409);
    }
    const price=await priceFor(sku);
    if(!price||price!==input.price)return json({error:'تغيّر السعر. حدّث العرض.'},409);
    // Bind a receiving address to a paid Elite order *before* returning a
    // quote to the client. A later wallet change never rewrites an order that
    // has already been approved/linked to a Pi payment.
    if(isEliteAircraft(sku)){
      const requiredLevel=aircraftById(sku).level,level=await guardianLevel();
      if(level<requiredLevel)return json({error:'المستوى المطلوب لم يفتح بعد.',requiredLevel,currentLevel:level},403);
      const id=crypto.randomUUID();
      await q(`UPDATE premium_order SET closed=1 WHERE uid=? AND sku=? AND network=? AND granted IS NULL AND closed=0 AND payment IS NULL
        AND EXISTS(SELECT 1 FROM premium_guardian_elite_recipient r WHERE r.order_id=premium_order.id AND r.receiver<>?)`,
        uid,sku,net,eliteReceiver).run();
      await q(`INSERT OR IGNORE INTO premium_order(id,uid,sku,network,price,created)
        SELECT ?,?,?,?,?,unixepoch() WHERE NOT EXISTS(SELECT 1 FROM premium_order WHERE uid=? AND sku=? AND network=? AND ${activeSql})`,
        id,uid,sku,net,price,uid,sku,net).run();
      await q(`INSERT OR IGNORE INTO premium_guardian_elite_recipient(order_id,receiver)
        SELECT id,? FROM premium_order WHERE uid=? AND sku=? AND network=? AND closed=0 AND granted IS NULL AND payment IS NULL`,
        eliteReceiver,uid,sku,net).run();
      await q(`UPDATE premium_order SET created=unixepoch() WHERE uid=? AND sku=? AND network=? AND closed=0 AND granted IS NULL AND payment IS NULL
        AND price=? AND EXISTS(SELECT 1 FROM premium_guardian_elite_recipient r WHERE r.order_id=premium_order.id AND r.receiver=?)`,
        uid,sku,net,price,eliteReceiver).run();
      const order=await q(`SELECT p.id,p.price,p.payment FROM premium_order p JOIN premium_guardian_elite_recipient r ON r.order_id=p.id
        WHERE p.uid=? AND p.sku=? AND p.network=? AND p.price=? AND p.closed=0 AND p.granted IS NULL
        AND (p.payment IS NOT NULL OR r.receiver=?)`,uid,sku,net,price,eliteReceiver).first();
      return order?json(order):json({error:'مملوكة أو تغيّر السعر.'},409);
    }
    const id=crypto.randomUUID();
    await q(`INSERT OR IGNORE INTO premium_order(id,uid,sku,network,price,created)
      SELECT ?,?,?,?,?,unixepoch() WHERE NOT EXISTS(SELECT 1 FROM premium_order WHERE uid=? AND sku=? AND (?=0 OR network=?) AND ${activeSql})`,id,uid,sku,net,price,uid,sku,Number(isPaidAircraft(sku)),net).run();
    await q('UPDATE premium_order SET price=?,created=unixepoch() WHERE uid=? AND sku=? AND network=? AND closed=0 AND granted IS NULL AND payment IS NULL',price,uid,sku,net).run();
    const order=await q('SELECT id,price,payment FROM premium_order WHERE uid=? AND sku=? AND network=? AND granted IS NULL AND closed=0',uid,sku,net).first();
    return order?json(order):json({error:'مملوكة'},409);
  }
  if(!['premiumApprove','premiumComplete','premiumRestore','premiumRecordCancellation'].includes(op))return json({error:'طلب غير صالح'},400);
  const {paymentId,accessToken}=input;
  if(typeof paymentId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(paymentId)||typeof accessToken!=='string'||!accessToken||accessToken.length>8192)
    return json({error:'طلب غير صالح'},400);
  const paymentPath='/payments/'+paymentId;
  async function pi(path,token=null,body=null){
    const res=await fetch('https://api.minepi.com/v2'+path,{method:body?'POST':'GET',headers:{
      Authorization:token?'Bearer '+token:'Key '+env.PI_NETWORK_API_KEY,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(10000),body:body?JSON.stringify(body):undefined});
    if(!res.ok)throw Error('Pi upstream');
    return res.json();
  }
  try{
    const [me,initialPayment]=await Promise.all([pi('/me',accessToken),pi(paymentPath)]);
    let p=initialPayment;
    const piUid='pi:'+me.uid;
    if(!me.uid||p.user_uid!==me.uid||(uid!==piUid&&piUid!==await linkedPi(await linkStore(env),uid)))
      return json({error:'حساب Pi المفتوح مختلف عن حساب التطبيق.'},403);
    const m=p.metadata;
    if(p.identifier!==paymentId||p.direction!=='user_to_app'||p.network!==net||m?.kind!=='premium_service'||typeof m.order!=='string')
      return json({error:'الدفعة لا تطابق الطلب'},403);
    const order=await q('SELECT * FROM premium_order WHERE id=? AND uid=? AND network=?',m.order,uid,net).first();
    if(!order||order.sku!==m.sku||order.price/1000000!==p.amount||!validSku(order.sku)||!p.status)
      return json({error:'الدفعة لا تطابق الطلب'},403);
    let recipient=null;
    const elite=isEliteAircraft(order.sku);
    if(isPaidAircraft(order.sku)){
      if(!guardianAccess)return json({error:'غير مصرح'},403);
      if(op==='premiumApprove'&&!order.payment&&order.price!==aircraftById(order.sku).price)return json({error:'الدفعة لا تطابق الطلب'},403);
      if(op==='premiumApprove'&&!saleEnabled(order.sku)&&!(p.status.developer_approved===true&&order.payment===paymentId))
        return json({error:'الدفع غير متاح حالياً.'},403);
      if(elite){
        const bound=await q('SELECT receiver FROM premium_guardian_elite_recipient WHERE order_id=?',order.id).first();
        recipient=bound?.receiver;
        if(net!=='Pi Network'||!recipient||p.to_address!==recipient)return json({error:'الدفعة لا تطابق محفظة الاستقبال'},403);
        if(op==='premiumApprove'&&p.status.developer_approved!==true&&recipient!==eliteReceiver)return json({error:'تغيّرت محفظة الاستقبال. حدّث العرض.'},409);
        if(op==='premiumApprove'&&p.status.developer_approved!==true){
          const requiredLevel=aircraftById(order.sku).level,level=await guardianLevel();
          if(level<requiredLevel)return json({error:'المستوى المطلوب لم يفتح بعد.',requiredLevel,currentLevel:level},403);
        }
      }
    }
    // Pi server responses are authoritative, including completion responses
    // and retries after a network failure. Recheck the complete identity and
    // quoted amount for the new Elite flow on every response.
    const matchesElite=x=>!elite||x?.identifier===paymentId&&x.user_uid===me.uid&&x.direction==='user_to_app'&&x.network===net&&
      x.amount===order.price/1_000_000&&x.to_address===recipient&&x.metadata?.kind==='premium_service'&&
      x.metadata.order===order.id&&x.metadata.sku===order.sku;
    if(parseManagedCosmeticSku(order.sku)&&!piOwnerAccess)return json({error:'غير مصرح'},403);
    if(isCancelled(p)){
      if(!hasNoTransaction(p))return json({error:'الدفعة بانتظار التأكيد'},409);
      await q('UPDATE premium_order SET closed=1 WHERE id=? AND payment=? AND granted IS NULL',order.id,paymentId).run();
      return json({cancelled:true});
    }
    if(op==='premiumRecordCancellation')return json({error:'الدفعة بانتظار التأكيد'},409);
    if(order.closed||(order.payment&&order.payment!==paymentId))return json({error:'الدفعة لا تطابق الطلب'},409);
    if(op==='premiumApprove'){
      const held=await q(`UPDATE premium_order SET payment=? WHERE id=? AND closed=0 AND price=?
        AND (payment=? OR (payment IS NULL AND created>=unixepoch()-900))`,paymentId,order.id,order.price,paymentId).run();
      if(!held.meta.changes)return json({error:'تغيّر السعر. حدّث العرض.'},409);
      if(!p.status.developer_approved){
        const approved=await pi(paymentPath+'/approve',null,{});
        if(elite&&(!matchesElite(approved)||approved.status?.developer_approved!==true||isCancelled(approved)))
          return json({error:'الدفعة بانتظار التأكيد'},409);
      }
      return json({approved:true});
    }
    if(order.payment!==paymentId)return json({error:'الدفعة لا تطابق الطلب'},409);
    // Only an explicit check of the selected order can cancel an unsigned payment.
    if(op==='premiumRestore'&&input.closeUnpaid===true&&hasNoTransaction(p)){
      try{
        p=await pi(paymentPath+'/cancel',null,{});
      }catch{
        // The original transaction may have appeared while the cancellation was in progress.
        p=await pi(paymentPath);
      }
      if(p.identifier!==paymentId||!matchesElite(p))return json({error:'الدفعة لا تطابق الطلب'},409);
      if(isCancelled(p)&&hasNoTransaction(p)){
        await q('UPDATE premium_order SET closed=1 WHERE id=? AND payment=? AND granted IS NULL',order.id,paymentId).run();
        return json({cancelled:true});
      }
    }
    if(isCancelled(p)||!p.status?.developer_approved)return json({error:'الدفعة بانتظار التأكيد'},409);
    const txid=op==='premiumRestore'?p.transaction?.txid:input.txid;
    if(typeof txid!=='string'||!/^[a-f0-9]{64}$/i.test(txid))return json({error:'الدفعة بانتظار التأكيد'},409);
    let confirmed=p;
    if(!p.status.developer_completed){
      try{confirmed=await pi(paymentPath+'/complete',null,{txid})}catch{confirmed=await pi(paymentPath)}
    }
    if(confirmed.identifier!==paymentId||confirmed.transaction?.txid!==txid||!confirmed.status?.developer_completed||
      !confirmed.status?.transaction_verified||confirmed.status.cancelled||confirmed.status.user_cancelled||
      (elite&&(!matchesElite(confirmed)||confirmed.status.developer_approved!==true||confirmed.status.developer_completed!==true||confirmed.status.transaction_verified!==true||confirmed.transaction?.verified!==true)))
      return json({error:'الدفعة بانتظار التأكيد'},409);
    const row=await q('UPDATE premium_order SET granted=COALESCE(granted,unixepoch()),txid=? WHERE id=? AND payment=? AND closed=0 AND (txid IS NULL OR txid=?) RETURNING sku,granted',txid,order.id,paymentId,txid).first();
    return row?json({completed:true,sku:row.sku,receipt:paymentId}):json({error:'الدفعة بانتظار التأكيد'},409);
  }catch{return json({error:'تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'},502)}
}

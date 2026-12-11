import {piNumberSchema} from './pi-number-store.mjs';
import {androidNumberLeaseSchema} from './android-number-lease.mjs';
import {isAppOwner} from './app-owners.mjs';
export const diamondsPerPi=1000;
export const packs=[1000,2000,4000,8000,16000,32000,64000,100000];
export const packPrice=n=>n/diamondsPerPi;
export const rewardDiamonds=n=>n;
export function validPack(metadata,amount,allowLegacy){
  if(metadata.rate===diamondsPerPi)return packs.includes(metadata.diamonds)&&amount===packPrice(metadata.diamonds);
  return allowLegacy&&metadata.rate===undefined&&[10,100,500,1000].includes(metadata.diamonds)&&amount===metadata.diamonds/10;
}
export const shopOrderSchema=`CREATE TABLE IF NOT EXISTS premium_phone_purchase(
 uid TEXT NOT NULL,sku TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),purchased INTEGER NOT NULL,
 PRIMARY KEY(uid,sku))`;
export const walletSchema=[
  shopOrderSchema,
  ...androidNumberLeaseSchema,
  ...piNumberSchema,
  'CREATE TABLE IF NOT EXISTS pi_diamond_receipt(payment TEXT PRIMARY KEY, diamonds INTEGER NOT NULL, amount REAL NOT NULL, created INTEGER, cancelled INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS game_cosmetic_purchase(uid TEXT NOT NULL,item TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),PRIMARY KEY(uid,item))',
  'CREATE TABLE IF NOT EXISTS game_cosmetic_equipped(uid TEXT NOT NULL,kind TEXT NOT NULL,item TEXT NOT NULL,PRIMARY KEY(uid,kind))',
  'CREATE TABLE IF NOT EXISTS host_pi_wallet(uid TEXT PRIMARY KEY NOT NULL, address TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS host_pi_wallet_draft(uid TEXT PRIMARY KEY NOT NULL,address TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS diamond_checkout(payment TEXT PRIMARY KEY,uid TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS diamond_checkout_user ON diamond_checkout(uid)',
  'CREATE TABLE IF NOT EXISTS diamond_purchase(payment TEXT PRIMARY KEY,uid TEXT NOT NULL,diamonds INTEGER NOT NULL,txid TEXT UNIQUE NOT NULL)',
  'CREATE TABLE IF NOT EXISTS paid_room_gift(sender TEXT,nonce TEXT,room TEXT NOT NULL,host TEXT NOT NULL,gift TEXT NOT NULL,cost INTEGER NOT NULL,hostUnits INTEGER NOT NULL,PRIMARY KEY(sender,nonce))',
  'CREATE TABLE IF NOT EXISTS native_purchase_reversal(payment TEXT PRIMARY KEY,diamonds INTEGER NOT NULL CHECK(diamonds>=0))',
  `CREATE TABLE IF NOT EXISTS owner_diamond_deduction(
    actor TEXT NOT NULL, nonce TEXT PRIMARY KEY NOT NULL, uid TEXT NOT NULL, number TEXT NOT NULL,
    diamonds INTEGER NOT NULL CHECK(diamonds>0), created INTEGER NOT NULL DEFAULT(unixepoch()))`,
  'CREATE INDEX IF NOT EXISTS owner_diamond_deduction_uid ON owner_diamond_deduction(uid)',
  `CREATE TABLE IF NOT EXISTS phone_diamond_balance_reset(
    uid TEXT NOT NULL, reset_id TEXT NOT NULL,
    paid_delta INTEGER NOT NULL, store_delta INTEGER NOT NULL, trial_delta INTEGER NOT NULL,
    created INTEGER NOT NULL DEFAULT(unixepoch()), PRIMARY KEY(uid,reset_id))`,
  'CREATE INDEX IF NOT EXISTS diamond_purchase_user ON diamond_purchase(uid)',
  'CREATE INDEX IF NOT EXISTS paid_room_gift_host ON paid_room_gift(host)',
  `CREATE TRIGGER IF NOT EXISTS announce_paid_gift AFTER INSERT ON paid_room_gift BEGIN INSERT INTO room_chat(room,uid,name,text) VALUES(NEW.room,NEW.sender,(SELECT name FROM room_member WHERE room=NEW.room AND uid=NEW.sender),'🎁 '||NEW.gift||' · '||NEW.cost||' 💎 → '||(SELECT name FROM room_member WHERE room=NEW.room AND uid=NEW.host)); END`
];
export async function linkHostWallet(q, accountUid, piUid, accessToken, json, env, requestedAddress, replaceWallet=false) {
  if (!piUid || typeof accessToken !== 'string' || !/^\S{1,4096}$/.test(accessToken))
    return json({error:'ادخل بحساب PI نفسه'}, 403);
  let identity;
  try {
    const response = await fetch('https://api.minepi.com/v2/me', {
      headers: {Authorization:'Bearer ' + accessToken}, signal:AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const status = [401,403].includes(response.status) ? 401 : 502;
      return json({error:'تعذّر التحقق من حساب Pi'}, status);
    }
    identity = await response.json();
  } catch {
    return json({error:'تعذّر التحقق من حساب Pi'}, 502);
  }
  if (typeof identity?.uid !== 'string' || 'pi:' + identity.uid !== piUid)
    return json({error:'حساب Pi المفتوح مختلف عن حساب التطبيق.'}, 409);
  const hasRequestedAddress=typeof requestedAddress==='string'&&/^G[A-Z2-7]{55}$/.test(requestedAddress);
  if ((replaceWallet||requestedAddress!==undefined)&&!hasRequestedAddress) return json({error:'Invalid wallet address'},400);
  let address = identity.wallet_address;
  if (hasRequestedAddress && address !== requestedAddress) address = null;
  // When Pi does not expose the address in /me, verify an explicitly selected
  // address against an already settled, account-owned Mainnet purchase.
  if (!/^G[A-Z2-7]{55}$/.test(address || '') &&
      env?.PI_GIFTS_NETWORK === 'mainnet' && env.PI_NETWORK_API_KEY &&
      hasRequestedAddress) {
    const [packs,items] = await Promise.all([
      q("SELECT payment,txid FROM diamond_purchase WHERE uid=? AND payment NOT LIKE '%:%' ORDER BY rowid DESC LIMIT 5",accountUid).all(),
      q("SELECT payment,txid FROM premium_order WHERE uid=? AND network='Pi Network' AND granted IS NOT NULL AND closed=0 AND txid IS NOT NULL ORDER BY granted DESC LIMIT 5",accountUid).all()
    ]);
    const receipts = [...packs.results,...items.results];
    const matched = await Promise.all(receipts.map(async receipt=>{
      try {
        const response = await fetch('https://api.minepi.com/v2/payments/'+encodeURIComponent(receipt.payment),{
          headers:{Authorization:'Key '+env.PI_NETWORK_API_KEY},signal:AbortSignal.timeout(3000)
        });
        if (!response.ok) return false;
        const p=await response.json();
        return p.identifier===receipt.payment && p.user_uid===identity.uid &&
            p.direction==='user_to_app' && p.network==='Pi Network' &&
            p.status?.developer_completed===true && p.status?.transaction_verified===true &&
            !p.status.cancelled && !p.status.user_cancelled &&
            p.transaction?.txid===receipt.txid && p.from_address===requestedAddress;
      } catch { return false; }
    }));
    if (matched.includes(true)) address=requestedAddress;
  }
  if (typeof address !== 'string' || !/^G[A-Z2-7]{55}$/.test(address))
    return json({error:hasRequestedAddress?'تعذّر توثيق العنوان المحدد مع Pi. يمكنك حفظه للمراجعة.':'لم يشارك Pi عنوان محفظتك. افتح محفظتك ثم أعد المحاولة.'}, 422);
  await q('INSERT INTO host_pi_wallet(uid,address) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET address=excluded.address', accountUid, address).run();
  return json({walletAddress:address});
}

export async function unlinkHostWallet(db, uid, address, json) {
  if (typeof address !== 'string' || !/^G[A-Z2-7]{55}$/.test(address))
    return json({error:'Invalid wallet address'},400);
  // A confirmation in an old tab must not unlink a replacement wallet.
  const [, , current] = await db.batch([
    db.prepare('DELETE FROM host_pi_wallet WHERE uid=? AND address=?').bind(uid,address),
    db.prepare('DELETE FROM host_pi_wallet_draft WHERE uid=? AND NOT EXISTS (SELECT 1 FROM host_pi_wallet WHERE uid=?)').bind(uid,uid),
    db.prepare('SELECT address FROM host_pi_wallet WHERE uid=?').bind(uid)
  ]);
  if (current.results.length)
    return json({error:'تغيّر عنوان المحفظة المرتبطة. راجع العنوان وحاول مجددًا.'},409);
  return json({walletAddress:null,walletDraftAddress:null});
}
// Purchase IDs identify how credits entered the ledger, including existing recharges.
const purchaseScope = alias => `CASE WHEN ${alias}.payment GLOB 'store:*'
  OR ${alias}.payment GLOB 'native:*' OR ${alias}.payment GLOB 'phone-points:*'
  OR ${alias}.payment GLOB 'owner-recharge:*' OR ${alias}.payment GLOB 'agent-recharge:*'
  THEN 'phone' ELSE 'pi' END`;

const legacyScope = uid => `CASE WHEN ${uid} NOT GLOB 'pi:*'
  AND EXISTS(SELECT 1 FROM diamond_purchase p WHERE p.uid=${uid} AND (${purchaseScope('p')})='phone')
  AND NOT EXISTS(SELECT 1 FROM diamond_purchase p WHERE p.uid=${uid} AND (${purchaseScope('p')})='pi')
  THEN 'phone' ELSE 'pi' END`;
export const giftWalletScope = "COALESCE(g.wallet_scope,'pi')";
const cosmeticScope = "COALESCE(c.wallet_scope,'pi')";
const legacyGiftScope = `CASE WHEN EXISTS(SELECT 1 FROM phone_gift_earnings e WHERE e.sender=g.sender AND e.nonce=g.nonce)
  THEN 'phone' ELSE ${legacyScope('g.sender')} END`;

export const diamondSpendScopeMigrations = [
  ['paid_room_gift', `UPDATE paid_room_gift AS g SET wallet_scope=${legacyGiftScope} WHERE wallet_scope IS NULL`],
  ['game_cosmetic_purchase', `UPDATE game_cosmetic_purchase AS c SET wallet_scope=${legacyScope('c.uid')} WHERE wallet_scope IS NULL`],
  ['audio_perk_order'],
  ['public_numbers']
];

export const walletScope = mobile => mobile ? 'phone' : 'pi';
export function diamondBalance(mobile, storeOnly = false) {
  const scope=walletScope(mobile);
  const store=storeOnly?"AND (p.payment GLOB 'store:*' OR p.payment GLOB 'native:*')":'';
  return `(SELECT COALESCE(SUM(p.diamonds-COALESCE(r.diamonds,0)),0)
    FROM diamond_purchase p LEFT JOIN native_purchase_reversal r ON r.payment=p.payment
    WHERE p.uid=? AND (${purchaseScope('p')})='${scope}' ${store})
    - (SELECT
      (SELECT COALESCE(SUM(g.cost),0) FROM paid_room_gift g
        WHERE g.sender=account.uid AND (${giftWalletScope})='${scope}')
      + (SELECT COALESCE(SUM(c.cost),0) FROM game_cosmetic_purchase c
        WHERE c.uid=account.uid AND (${cosmeticScope})='${scope}')
      ${mobile?`+ (SELECT COALESCE(SUM(n.cost),0) FROM public_numbers n
        WHERE n.uid=account.uid AND n.wallet_scope='phone'
          AND NOT EXISTS(SELECT 1 FROM android_number_lease WHERE number=n.number))
      + (SELECT COALESCE(SUM(cost),0) FROM android_number_lease WHERE uid=account.uid)
      + (SELECT COALESCE(SUM(cost),0) FROM premium_phone_purchase WHERE uid=account.uid)
      + (SELECT COALESCE(SUM(diamonds),0) FROM owner_diamond_deduction WHERE uid=account.uid)
      + (SELECT COALESCE(SUM(${storeOnly?'store_delta':'paid_delta'}),0)
        FROM phone_diamond_balance_reset WHERE uid=account.uid)`
      :'+ (SELECT COALESCE(SUM(cost),0) FROM pi_number_lease WHERE uid=account.uid)'}
      FROM (SELECT ? AS uid) account)`;
}
export const paidBalance=diamondBalance(false);
export const nativeGameBalance=diamondBalance(true,true);

export async function readPiPurchaseHistory(q,uid,page){
  const pageSize=30;
  const {results}=await q(`SELECT * FROM (
    SELECT 'diamonds' AS kind,p.payment,p.diamonds,NULL AS sku,r.amount,r.created,
      'completed' AS status,p.rowid AS sortId
    FROM diamond_purchase p LEFT JOIN pi_diamond_receipt r ON r.payment=p.payment
    WHERE p.uid=? AND instr(p.payment,':')=0
    UNION ALL
    SELECT 'diamonds',c.payment,r.diamonds,NULL,r.amount,r.created,
      CASE WHEN r.cancelled=1 THEN 'cancelled' ELSE 'pending' END,c.rowid
    FROM diamond_checkout c LEFT JOIN pi_diamond_receipt r ON r.payment=c.payment
    WHERE c.uid=? AND NOT EXISTS (SELECT 1 FROM diamond_purchase p WHERE p.payment=c.payment)
    UNION ALL
    SELECT 'premium',payment,NULL,sku,price/1000000.0,created,
      CASE WHEN granted IS NOT NULL THEN 'completed' WHEN closed=1 THEN 'cancelled' ELSE 'pending' END,rowid
    FROM premium_order WHERE uid=? AND network='Pi Network' AND payment IS NOT NULL
  ) ORDER BY created DESC,sortId DESC,kind,payment LIMIT ? OFFSET ?`,uid,uid,uid,pageSize+1,page*pageSize).all();
  return {rows:results.slice(0,pageSize).map(({sortId,...row})=>row),hasMore:results.length>pageSize};
}

export async function readWallet(q,uid,ownerUid,mobile=false){
  const scope=walletScope(mobile);
  const totals=await q(`SELECT ${diamondBalance(mobile)} AS diamonds,
    COALESCE(SUM(CAST(ROUND(g.hostUnits*100) AS INTEGER)),0)/100.0 AS earningsUnits,
    COALESCE(SUM(CASE WHEN g.hostUnits=0 THEN g.cost END),0) AS collected,
    COALESCE(SUM(g.cost),0) AS receivedDiamonds
    FROM paid_room_gift g WHERE g.host=? AND (${giftWalletScope})=?`,uid,uid,uid,scope).first();
  const history=await q(`SELECT g.nonce AS receipt,g.gift,g.cost,g.hostUnits AS units,g.host,g.sender,g.room
    FROM paid_room_gift g WHERE (g.sender=? OR g.host=?) AND (${giftWalletScope})=? ORDER BY g.rowid DESC LIMIT 25`,uid,uid,scope).all();
  const purchases=await q(`SELECT p.payment,p.diamonds,COALESCE(r.diamonds,0) AS reversed
    FROM diamond_purchase p LEFT JOIN native_purchase_reversal r ON r.payment=p.payment
    WHERE p.uid=? AND (${purchaseScope('p')})=? AND p.payment NOT GLOB 'phone-points:*'
    ORDER BY p.rowid DESC LIMIT 30`,uid,scope).all();
  const pending=mobile?{results:[]}:await q('SELECT c.payment FROM diamond_checkout c LEFT JOIN diamond_purchase p ON p.payment=c.payment LEFT JOIN pi_diamond_receipt r ON r.payment=c.payment WHERE c.uid=? AND p.payment IS NULL AND COALESCE(r.cancelled,0)=0 ORDER BY c.rowid DESC LIMIT 30',uid).all();
  const owner=await isAppOwner(q,uid,ownerUid);
  const ownerBox=owner?await q(`SELECT
    (SELECT COALESCE(SUM(p.diamonds),0) FROM diamond_purchase p WHERE (${purchaseScope('p')})=?
      AND p.payment NOT GLOB 'phone-points:*' AND p.payment NOT GLOB 'owner-recharge:*' AND p.payment NOT GLOB 'agent-recharge:*') AS sold,
    (SELECT COALESCE(SUM(g.cost),0) FROM paid_room_gift g WHERE (${giftWalletScope})=?) AS gifted`,scope,scope).first():null;
  const linkedWallet=mobile?null:await q('SELECT address FROM host_pi_wallet WHERE uid=?',uid).first();
  return {...totals,walletAddress:linkedWallet?.address??null,...(ownerBox?{ownerBox}:{}),rewardPi:mobile?0:5*Math.floor(totals.collected/10000),progress:mobile?0:totals.collected%10000,history:history.results,purchases:purchases.results,pending:pending.results};
}

// Android-only prospective accounting: no cash, payment or exchange grant.
export const androidFinancePolicy='android-2026-12-v2';
export const androidFinanceEnabled=env=>env.PI_GIFTS_NETWORK==='mainnet'&&env.CLIPI_ANDROID_FINANCE_V2==='1';
export const androidPlayV2Skus=Object.freeze([1000,5000,10000,30000,60000,100000]);
export const androidPlayCatalogVersion=env=>env.CLIPI_ANDROID_PLAY_1000_V2==='1'?'1000-v2':null;
export const androidPaidGiftSchema=[
 `CREATE TABLE IF NOT EXISTS android_paid_spend_cursor(uid TEXT PRIMARY KEY,spent INTEGER NOT NULL CHECK(spent>=0))`,
 `CREATE TABLE IF NOT EXISTS android_paid_lot(payment TEXT PRIMARY KEY,uid TEXT NOT NULL,used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0),
 FOREIGN KEY(payment) REFERENCES diamond_purchase(payment) DEFERRABLE INITIALLY DEFERRED)`,
 'CREATE INDEX IF NOT EXISTS android_paid_lot_uid ON android_paid_lot(uid)',
 `CREATE TABLE IF NOT EXISTS android_paid_gift_receipt(
 sender TEXT NOT NULL,nonce TEXT NOT NULL,room TEXT NOT NULL,recipient TEXT NOT NULL,
 gross INTEGER NOT NULL CHECK(gross>0),stamp INTEGER NOT NULL,agent TEXT,agent_rate INTEGER NOT NULL CHECK(agent_rate IN(0,14)),
 sealed INTEGER NOT NULL DEFAULT 0 CHECK(sealed IN(0,1)),PRIMARY KEY(sender,nonce),
 FOREIGN KEY(sender,nonce) REFERENCES paid_room_gift(sender,nonce) DEFERRABLE INITIALLY DEFERRED)`,
 `CREATE TABLE IF NOT EXISTS android_paid_gift_source(
 sender TEXT NOT NULL,nonce TEXT NOT NULL,payment TEXT NOT NULL,lot_offset INTEGER NOT NULL CHECK(lot_offset>=0),
 amount INTEGER NOT NULL CHECK(amount>0),PRIMARY KEY(sender,nonce,payment),
 FOREIGN KEY(sender,nonce) REFERENCES android_paid_gift_receipt(sender,nonce),
 FOREIGN KEY(payment) REFERENCES diamond_purchase(payment))`,
 'CREATE INDEX IF NOT EXISTS android_paid_gift_source_payment ON android_paid_gift_source(payment)',
 'CREATE INDEX IF NOT EXISTS android_paid_gift_recipient_stamp ON android_paid_gift_receipt(recipient,stamp)',
 'CREATE INDEX IF NOT EXISTS android_paid_gift_agent_stamp ON android_paid_gift_receipt(agent,stamp)',
 `CREATE VIEW IF NOT EXISTS android_verified_room_gift AS
 SELECT h.sender,h.nonce,h.room,h.recipient,SUM(MAX(0,MIN(s.amount,p.diamonds-COALESCE(r.diamonds,0)-s.lot_offset))) AS cost,h.stamp
 FROM android_paid_gift_receipt h JOIN android_paid_gift_source s ON s.sender=h.sender AND s.nonce=h.nonce
 JOIN diamond_purchase p ON p.payment=s.payment AND p.uid=h.sender AND p.payment GLOB 'store:PLAY_STORE:*'
 LEFT JOIN native_purchase_reversal r ON r.payment=p.payment
 WHERE h.sealed=1 AND h.sender<>h.recipient AND h.room NOT LIKE 'short/%' AND h.room NOT LIKE 'dm/%'
 GROUP BY h.sender,h.nonce,h.room,h.recipient,h.stamp HAVING cost>0`,
 `CREATE VIEW IF NOT EXISTS android_verified_gift_earnings AS
 SELECT g.sender,g.nonce,g.room,g.recipient AS host,h.agent,g.cost AS diamonds,g.stamp,
 g.cost*70 AS host_units,g.cost*h.agent_rate AS agent_units,g.cost*(30-h.agent_rate) AS platform_units
 FROM android_verified_room_gift g JOIN android_paid_gift_receipt h ON h.sender=g.sender AND h.nonce=g.nonce`,
 `CREATE VIEW IF NOT EXISTS android_room_real_support AS SELECT sender,room,host AS recipient,cost FROM paid_room_gift
 WHERE COALESCE(wallet_scope,'pi')='pi' AND host<>'' AND room NOT LIKE 'short/%' AND room NOT LIKE 'dm/%' AND cost>0
 UNION ALL SELECT sender,room,recipient,cost FROM android_verified_room_gift`
];
// Track prospective verified Play receipts only. Unknown historic balances
// remain intact in legacy accounting, without retrospective v2 attribution.
const priorSpending=uid=>`
 COALESCE((SELECT SUM(cost) FROM paid_room_gift WHERE sender=${uid} AND wallet_scope='phone'),0)
 + COALESCE((SELECT SUM(cost) FROM game_cosmetic_purchase WHERE uid=${uid} AND wallet_scope='phone'),0)
 + COALESCE((SELECT SUM(cost) FROM public_numbers WHERE uid=${uid} AND wallet_scope='phone' AND NOT EXISTS(SELECT 1 FROM android_number_lease l WHERE l.number=public_numbers.number)),0)
 + COALESCE((SELECT SUM(cost) FROM android_number_lease WHERE uid=${uid}),0)
 + COALESCE((SELECT SUM(cost) FROM premium_phone_purchase WHERE uid=${uid}),0)
 + COALESCE((SELECT SUM(diamonds) FROM owner_diamond_deduction WHERE uid=${uid}),0)
 + COALESCE((SELECT SUM(MAX(0,store_delta)) FROM phone_diamond_balance_reset WHERE uid=${uid}),0)`;
export function reconcileAndroidPaidSpends(q,uid){
 const init=q(`INSERT OR IGNORE INTO android_paid_spend_cursor(uid,spent)
 SELECT ?,MAX(0,(${priorSpending('account.uid')})) FROM (SELECT ? AS uid) account`,uid,uid);
 const consume=q(`WITH available AS (
  SELECT l.payment,l.rowid AS lot_order,l.used,MAX(0,p.diamonds-COALESCE(r.diamonds,0)-l.used) AS remaining,
  MAX(0,(${priorSpending('l.uid')})-c.spent) AS delta
  FROM android_paid_lot l JOIN diamond_purchase p ON p.payment=l.payment AND p.uid=l.uid
  JOIN android_paid_spend_cursor c ON c.uid=l.uid LEFT JOIN native_purchase_reversal r ON r.payment=l.payment
  WHERE l.uid=?
 ), ordered AS (
  SELECT *,COALESCE(SUM(remaining) OVER(ORDER BY lot_order ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS preceding
  FROM available)
 UPDATE android_paid_lot SET used=used+(SELECT MAX(0,MIN(remaining,delta-preceding)) FROM ordered WHERE ordered.payment=android_paid_lot.payment)
 WHERE payment IN (SELECT payment FROM ordered)`,uid);
 const cursor=q(`UPDATE android_paid_spend_cursor SET spent=MAX(spent,(${priorSpending('android_paid_spend_cursor.uid')})) WHERE uid=?`,uid);
 return [init,consume,cursor];
}
// Replay of a pre-policy receipt cannot convert historical credits.
export function reserveAndroidPaidLot(q,{payment,uid}){
 return q('INSERT OR IGNORE INTO android_paid_lot(payment,uid) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM diamond_purchase WHERE payment=?)',payment,uid,payment);
}
export function reserveAndroidPaidGift(q,{sender,nonce,room,host,cost},eligible,args){
 return q(`INSERT INTO android_paid_gift_receipt(sender,nonce,room,recipient,gross,stamp,agent,agent_rate)
 SELECT ?,?,?,?,?,unixepoch(),a.agent,CASE WHEN a.agent IS NULL THEN 0 ELSE 14 END
 FROM (SELECT 1) LEFT JOIN clipi_agency_member m ON m.uid=? LEFT JOIN clipi_agency a ON a.id=m.agency AND a.agent NOT GLOB 'pi:*' AND a.agent<>?
 WHERE NOT EXISTS(SELECT 1 FROM paid_room_gift WHERE sender=? AND nonce=?) AND ${eligible}
 ON CONFLICT(sender,nonce) DO NOTHING`,sender,nonce,room,host,cost,host,host,sender,nonce,...args);
}
export function allocateAndroidPaidGift(q,{sender,nonce}){
 const insert=q(`INSERT INTO android_paid_gift_source(sender,nonce,payment,lot_offset,amount)
 SELECT sender,nonce,payment,used,MAX(0,MIN(remaining,gross-preceding))
 FROM (
 WITH pending AS (
  SELECT h.* FROM android_paid_gift_receipt h JOIN paid_room_gift g ON g.sender=h.sender AND g.nonce=h.nonce
  WHERE h.sender=? AND h.nonce=? AND h.sealed=0 AND g.wallet_scope='phone' AND h.sender NOT GLOB 'pi:*'
  AND h.recipient NOT GLOB 'pi:*' AND h.sender<>h.recipient AND g.cost=h.gross
 ), lots AS (
  SELECT h.sender,h.nonce,h.gross,l.payment,l.rowid AS lot_order,l.used,MAX(0,p.diamonds-COALESCE(r.diamonds,0)-l.used) AS remaining
  FROM pending h JOIN android_paid_lot l ON l.uid=h.sender
  JOIN diamond_purchase p ON p.payment=l.payment AND p.uid=h.sender AND p.payment GLOB 'store:PLAY_STORE:*'
  LEFT JOIN native_purchase_reversal r ON r.payment=p.payment)
 SELECT *,COALESCE(SUM(remaining) OVER(ORDER BY lot_order ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS preceding FROM lots)
 WHERE MIN(remaining,gross-preceding)>0 ON CONFLICT(sender,nonce,payment) DO NOTHING`,sender,nonce);
 return [insert,...reconcileAndroidPaidSpends(q,sender),q('DELETE FROM clipi_agency_statement WHERE sender=? AND nonce=? AND EXISTS(SELECT 1 FROM android_paid_gift_receipt WHERE sender=? AND nonce=? AND sealed=0)',sender,nonce,sender,nonce),q('UPDATE android_paid_gift_receipt SET sealed=1 WHERE sender=? AND nonce=? AND sealed=0',sender,nonce)];
}
export async function readAndroidEligibleEarnings(q,uid,owner=false){
 const row=await q(`SELECT COALESCE(SUM(CASE WHEN host=? THEN host_units ELSE 0 END),0) AS hostUnits,
 COALESCE(SUM(CASE WHEN agent=? THEN agent_units ELSE 0 END),0) AS agentUnits
 FROM android_verified_gift_earnings WHERE host=? OR agent=?`,uid,uid,uid,uid).first();
 const platform=owner?await q('SELECT COALESCE(SUM(platform_units),0) AS platformUnits FROM android_verified_gift_earnings').first():null;
 return {policyVersion:androidFinancePolicy,pointsPerUsd:1000,minimumWithdrawalPoints:10000,
 hostUnits:row.hostUnits,agentUnits:row.agentUnits,withdrawablePoints:null,exchangeAvailableUnits:null,settlement:'unfunded-estimate',welcomeAllocation:'pending-policy',
 ...(platform||{})};
}

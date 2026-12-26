// Prospective receipt capture and spend reconciliation. No earnings or payout changes.
export const androidPlayV2Skus=Object.freeze([1000,5000,10000,30000,60000,100000]);
export const androidPlayCatalogVersion=env=>env.CLIPI_ANDROID_PLAY_1000_V2==='1'?'1000-v2':null;
export const androidPaidPurchaseSchema=[
 `CREATE TABLE IF NOT EXISTS android_paid_spend_cursor(uid TEXT PRIMARY KEY,spent INTEGER NOT NULL CHECK(spent>=0))`,
 `CREATE TABLE IF NOT EXISTS android_paid_lot(payment TEXT PRIMARY KEY,uid TEXT NOT NULL,used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0),
 FOREIGN KEY(payment) REFERENCES diamond_purchase(payment) DEFERRABLE INITIALLY DEFERRED)`,
 'CREATE INDEX IF NOT EXISTS android_paid_lot_uid ON android_paid_lot(uid)',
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

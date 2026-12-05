const hostRate = 70;
const agentRate = 14;
const pointsPerUsd = 1000;
const exchangeDiamonds = 1000;
const unexchangedUnits = `(SELECT COALESCE(SUM(host_units),0) FROM phone_gift_earnings WHERE host=?)
  + (SELECT COALESCE(SUM(agent_units),0) FROM phone_gift_earnings WHERE agent=?)
  - (SELECT COALESCE(SUM(units),0) FROM phone_point_exchange WHERE uid=?)`;

// Integer hundredths preserve each gift's exact share until the wallet totals it.
export const phoneGiftEarningsSchema = [
  `CREATE TABLE IF NOT EXISTS phone_gift_earnings(
    sender TEXT NOT NULL, nonce TEXT NOT NULL, host TEXT NOT NULL, agent TEXT,
    diamonds INTEGER NOT NULL CHECK(diamonds>0),
    host_units INTEGER NOT NULL, agent_units INTEGER NOT NULL, platform_units INTEGER NOT NULL,
    PRIMARY KEY(sender,nonce),
    CHECK(host_units+agent_units+platform_units=diamonds*100),
    FOREIGN KEY(sender,nonce) REFERENCES paid_room_gift(sender,nonce) DEFERRABLE INITIALLY DEFERRED
   )`,
  'CREATE INDEX IF NOT EXISTS phone_gift_earnings_host ON phone_gift_earnings(host)',
  'CREATE INDEX IF NOT EXISTS phone_gift_earnings_agent ON phone_gift_earnings(agent)',
  `CREATE TABLE IF NOT EXISTS phone_point_exchange(
    uid TEXT NOT NULL, nonce TEXT NOT NULL, units INTEGER NOT NULL CHECK(units>0 AND units%100=0),
    PRIMARY KEY(uid,nonce)
   )`,
  `CREATE TRIGGER IF NOT EXISTS phone_point_exchange_credit AFTER INSERT ON phone_point_exchange
    BEGIN
      INSERT INTO diamond_purchase(payment,uid,diamonds,txid)
      VALUES('phone-points:' || NEW.uid || ':' || NEW.nonce,NEW.uid,NEW.units/100,
        'phone-points:' || NEW.uid || ':' || NEW.nonce);
    END`
];

export function phoneGiftEarning(q, {sender, nonce, host, cost}, eligible, eligibilityArgs) {
  return q(`INSERT INTO phone_gift_earnings
    SELECT ?,?,?,a.agent,?,? * ${hostRate},
      CASE WHEN a.agent IS NULL THEN 0 ELSE ? * ${agentRate} END,
      CASE WHEN a.agent IS NULL THEN ? * ${100-hostRate} ELSE ? * ${100-hostRate-agentRate} END
    FROM (SELECT 1) LEFT JOIN clipi_agency_member m ON m.uid=?
    LEFT JOIN clipi_agency a ON a.id=m.agency
    WHERE NOT EXISTS(SELECT 1 FROM paid_room_gift WHERE sender=? AND nonce=?)
      AND ${eligible}`,
    sender,nonce,host,cost,cost,cost,cost,cost,host,sender,nonce,...eligibilityArgs);
}

export async function readPhoneGiftEarnings(q, uid, owner) {
  const row = await q(`SELECT
    (SELECT COALESCE(SUM(host_units),0) FROM phone_gift_earnings WHERE host=?) AS hostUnits,
    (SELECT COALESCE(SUM(agent_units),0) FROM phone_gift_earnings WHERE agent=?) AS agentUnits,
    ${unexchangedUnits} AS exchangeAvailableUnits,
    EXISTS(SELECT 1 FROM clipi_agency WHERE agent=?) AS manages,
    EXISTS(SELECT 1 FROM clipi_agency_member m JOIN clipi_agency a ON a.id=m.agency WHERE m.uid=?) AS affiliated`,
    uid,uid,uid,uid,uid,uid,uid).first();
  const giftEarnings={hostRate,agentRate,pointsPerUsd,hostUnits:row.hostUnits,agentUnits:row.agentUnits,
    exchangeAvailableUnits:row.exchangeAvailableUnits,exchangeDiamonds,exchangeSupportsMultiples:true,
    manages:Boolean(row.manages),affiliated:Boolean(row.affiliated)};
  if(owner) {
    const total=await q('SELECT COALESCE(SUM(platform_units),0) AS units FROM phone_gift_earnings').first();
    giftEarnings.platformUnits=total.units;
  }
  return giftEarnings;
}


export async function exchangePhoneGiftPoints(q, uid, nonce, json, points = exchangeDiamonds) {
  if (typeof nonce !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nonce))
    return json({error:'طلب تبديل النقاط غير صالح.'},400);
  if (!Number.isSafeInteger(points) || points < exchangeDiamonds || points % exchangeDiamonds !== 0 ||
      !Number.isSafeInteger(points * 100))
    return json({error:'أدخل عدد نقاط من مضاعفات ١٠٠٠.'},400);
  const units=points*100;
  nonce=nonce.toLowerCase();
  // The conditional insert and credit trigger commit as one statement in D1.
  await q(`INSERT INTO phone_point_exchange(uid,nonce,units)
    SELECT ?,?,? WHERE (${unexchangedUnits})>=?
    ON CONFLICT(uid,nonce) DO NOTHING`,
    uid,nonce,units,uid,uid,uid,units).run();
  const receipt=await q('SELECT units FROM phone_point_exchange WHERE uid=? AND nonce=?',uid,nonce).first();
  if(!receipt)return json({error:'رصيد نقاط الهدايا غير كافٍ لهذا التبديل.'},409);
  if(receipt.units!==units)return json({error:'رقم العملية مستخدم لعدد نقاط مختلف.'},409);
  return json({points:receipt.units/100,diamonds:receipt.units/100,nonce});
}

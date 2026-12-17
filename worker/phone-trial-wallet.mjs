import {isAppOwner} from './app-owners.mjs';

export const phoneTrialGrantOperations=['phoneTrialGrant','phoneTrialGrantHistory'];
export const phoneTrialSchema=[
  `CREATE TABLE IF NOT EXISTS phone_trial_grant(actor TEXT NOT NULL,nonce TEXT NOT NULL,uid TEXT NOT NULL,
    number TEXT NOT NULL,diamonds INTEGER NOT NULL CHECK(diamonds>0),created INTEGER NOT NULL DEFAULT(unixepoch()),
    PRIMARY KEY(actor,nonce))`,
  'CREATE INDEX IF NOT EXISTS phone_trial_grant_uid ON phone_trial_grant(uid)',
  `CREATE TABLE IF NOT EXISTS phone_trial_gift(sender TEXT NOT NULL,nonce TEXT NOT NULL,room TEXT NOT NULL,
    recipient TEXT NOT NULL,gift TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),PRIMARY KEY(sender,nonce))`,
  'CREATE INDEX IF NOT EXISTS phone_trial_gift_room ON phone_trial_gift(room)',
  `CREATE TABLE IF NOT EXISTS phone_wheel_round(round INTEGER PRIMARY KEY,winner INTEGER NOT NULL,
    multiplier INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS phone_wheel_bet(uid TEXT NOT NULL,nonce TEXT NOT NULL,round INTEGER NOT NULL,
    sector INTEGER NOT NULL,stake INTEGER NOT NULL CHECK(stake>0),PRIMARY KEY(uid,nonce))`,
  'CREATE INDEX IF NOT EXISTS phone_wheel_bet_uid_round ON phone_wheel_bet(uid,round,sector)',
  'CREATE INDEX IF NOT EXISTS phone_wheel_bet_round ON phone_wheel_bet(round)',
  `CREATE TABLE IF NOT EXISTS phone_trial_dice(uid TEXT NOT NULL, nonce TEXT NOT NULL, choice TEXT NOT NULL,
    stake INTEGER NOT NULL CHECK(stake>0), die1 INTEGER NOT NULL, die2 INTEGER NOT NULL,
    payout INTEGER NOT NULL CHECK(payout>=0), created INTEGER NOT NULL DEFAULT(unixepoch()),
    PRIMARY KEY(uid,nonce))`
];

export const phoneTrialBalance=`(SELECT COALESCE(SUM(diamonds),0) FROM phone_trial_grant WHERE uid=?)
  - (SELECT COALESCE(SUM(cost),0) FROM (
    SELECT sender,cost FROM phone_trial_gift
    UNION ALL SELECT uid,trial_delta FROM phone_diamond_balance_reset
  ) WHERE sender=?)
  + (SELECT COALESCE(SUM(delta),0) FROM (
      SELECT b.uid, CASE WHEN b.sector=r.winner THEN b.stake*r.multiplier ELSE 0 END-b.stake AS delta
      FROM phone_wheel_bet b LEFT JOIN phone_wheel_round r ON r.round=b.round
      UNION ALL SELECT uid,payout-stake FROM phone_trial_dice
    ) WHERE uid=?)`;

export async function phoneTrialGrant(q,actor,owner,input,json){
  if(!await isAppOwner(q,actor,owner))return json({error:'غير مصرح'},403);
  if(input.op==='phoneTrialGrantHistory'){
    const {results}=await q(`SELECT g.nonce,g.number,g.diamonds,g.created,p.name
      FROM phone_trial_grant g LEFT JOIN short_profile p ON p.uid=g.uid
      WHERE g.actor=? ORDER BY g.rowid DESC LIMIT 20`,actor).all();
    return json({recharges:results});
  }
  const {uid,number,diamonds}=input;
  const nonce=typeof input.nonce==='string'?input.nonce.toLowerCase():'';
  if(typeof uid!=='string'||!uid||typeof number!=='string'||!/^\d{3,15}$/.test(number)||
    !Number.isSafeInteger(diamonds)||diamonds<1||!Number.isSafeInteger(diamonds*100)||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(nonce))
    return json({error:'أدخل كمية ألماس صحيحة.'},400);
  await q(`INSERT INTO phone_trial_grant(actor,nonce,uid,number,diamonds)
    SELECT ?,?,n.uid,n.number,? FROM public_numbers n WHERE n.uid=? AND n.number=?
      AND n.uid NOT GLOB 'pi:*' AND (?=? OR EXISTS(SELECT 1 FROM clipi_app_owner WHERE uid=?))
    ON CONFLICT(actor,nonce) DO NOTHING`,actor,nonce,diamonds,uid,number,actor,owner??null,actor).run();
  const receipt=await q('SELECT uid,number,diamonds,nonce,created FROM phone_trial_grant WHERE actor=? AND nonce=?',actor,nonce).first();
  if(receipt?.uid!==uid||receipt.number!==number||receipt.diamonds!==diamonds)
    return json({error:'تعذّر مطابقة عملية الشحن. راجع السجل.'},409);
  return json({receipt});
}

export async function phoneTrialGift(q,{user,nonce,room,recipient,gift,cost,ownerUid,cutoff,allowPkSelf=false,allowHostSelf=false}){
  const self=recipient===user;
  if(self&&((!allowPkSelf&&!allowHostSelf)||user!==ownerUid))return null;
  const requiresPk=self&&!allowHostSelf;
  const activePk=requiresPk?`AND EXISTS(SELECT 1 FROM pk_challenge WHERE state='active' AND started IS NOT NULL AND expires>unixepoch()
    AND ((fromRoom=? AND fromUid=?) OR (toRoom=? AND toUid=?)))`:'';
  const pkArgs=requiresPk?[room,user,room,user]:[];
  await q(`INSERT INTO phone_trial_gift(sender,nonce,room,recipient,gift,cost) SELECT ?,?,?,?,?,?
    WHERE (${phoneTrialBalance})>=?
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?)
      AND (? IS NULL OR EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?))
    ${activePk}
    ON CONFLICT(sender,nonce) DO NOTHING`,
    user,nonce,room,recipient,gift,cost,user,user,user,cost,room,recipient,cutoff,ownerUid,room,ownerUid,cutoff,...pkArgs).run();
  const sent=await q(`SELECT room,recipient,gift,cost,${phoneTrialBalance} AS diamonds
    FROM phone_trial_gift WHERE sender=? AND nonce=?`,user,user,user,user,nonce).first();
  return sent?.room===room&&sent.recipient===recipient&&sent.gift===gift&&sent.cost===cost?sent:null;
}

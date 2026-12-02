import {isAppOwner} from './app-owners.mjs';

const ownerNumber='9056366';
const grantSize=1_000_000_000;
const balanceSql='(SELECT COALESCE(SUM(delta),0) FROM moral_support_activity WHERE uid=?)';

export const moralSupportSchema=[
  `CREATE TABLE IF NOT EXISTS moral_support_activity(
    uid TEXT NOT NULL,nonce TEXT NOT NULL,delta INTEGER NOT NULL,room TEXT,recipient TEXT,gift TEXT,
    PRIMARY KEY(uid,nonce),
    CHECK ((room IS NULL AND delta>0 AND recipient IS NULL AND gift IS NULL)
      OR (room IS NOT NULL AND delta<0 AND recipient IS NOT NULL AND gift IS NOT NULL))
  )`,
  'CREATE INDEX IF NOT EXISTS moral_support_room ON moral_support_activity(room)',
];

export async function moralSupportBalance(q,uid,configuredOwnerUid){
  if(!await isAppOwner(q,uid,configuredOwnerUid))return null;
  const account=await q('SELECT 1 FROM public_numbers WHERE uid=? AND number=? AND cost=0',uid,ownerNumber).first();
  if(!account)return null;
  const existing=await q('SELECT SUM(delta) AS balance FROM moral_support_activity WHERE uid=?',uid).first();
  if(existing.balance!==null)return existing.balance;
  await q("INSERT OR IGNORE INTO moral_support_activity(uid,nonce,delta) VALUES(?,'owner-grant-v1',?)",uid,grantSize).run();
  return (await q(`SELECT ${balanceSql} AS balance`,uid).first()).balance;
}

export async function sendMoralGift(q,{uid,nonce,room,recipient,gift,cost,host,cutoff}){
  await q(`INSERT INTO moral_support_activity(uid,nonce,delta,room,recipient,gift)
    SELECT ?,?,?,?,?,?
    WHERE ${balanceSql}>=?
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?)
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?)
    ON CONFLICT(uid,nonce) DO NOTHING`,
    uid,nonce,-cost,room,recipient,gift,uid,cost,room,recipient,cutoff,room,host,cutoff).run();
  const receipt=await q(`SELECT room,recipient,gift,-delta AS diamonds,${balanceSql} AS balance
    FROM moral_support_activity WHERE uid=? AND nonce=?`,uid,uid,nonce).first();
  return receipt?.room===room&&receipt.recipient===recipient&&receipt.gift===gift&&receipt.diamonds===cost?receipt:null;
}

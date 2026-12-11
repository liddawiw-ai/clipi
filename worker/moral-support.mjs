import {isAppOwner} from './app-owners.mjs';

const ownerNumber='9056366';
const grantSize=1_000_000_000;
const balanceSql='(SELECT COALESCE(SUM(delta),0) FROM moral_support_activity WHERE uid=?)';
export const loginRewardAmounts=Object.freeze([10,15,20,25,30,35,40]);
const rewardDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'});

function rewardDates(now){
  const parts=Object.fromEntries(rewardDate.formatToParts(now).map(({type,value})=>[type,value]));
  const today=parts.year+'-'+parts.month+'-'+parts.day;
  const yesterday=new Date(Date.parse(today+'T00:00:00Z')-86400000).toISOString().slice(0,10);
  return {today,yesterday};
}

export async function dailyLoginReward(q,uid,claimDay=null,now=Date.now()){
  const {today,yesterday}=rewardDates(now);
  const nonce='login-reward:'+today, previous='login-reward:'+yesterday;
  const [first,second]=loginRewardAmounts, last=loginRewardAmounts.at(-1);
  if(claimDay===today){
    await q(`INSERT INTO moral_support_activity(uid,nonce,delta)
      SELECT ?,?,COALESCE((SELECT CASE WHEN delta<? THEN delta+? ELSE ? END
        FROM moral_support_activity WHERE uid=? AND nonce=?),?)
      ON CONFLICT(uid,nonce) DO NOTHING`,
      uid,nonce,last,second-first,first,uid,previous,first).run();
  }
  const {claimed,prior}=await q(`SELECT
    MAX(CASE WHEN nonce=? THEN delta END) AS claimed,
    MAX(CASE WHEN nonce=? THEN delta END) AS prior
    FROM moral_support_activity WHERE uid=? AND nonce IN (?,?)`,nonce,previous,uid,nonce,previous).first();
  const day=claimed===null?(prior===null?0:(loginRewardAmounts.indexOf(prior)+1)%loginRewardAmounts.length):loginRewardAmounts.indexOf(claimed);
  return {date:today,day,claimed:claimed!==null,amount:loginRewardAmounts[day],amounts:loginRewardAmounts};
}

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
  const existing=await q("SELECT SUM(delta) AS balance,MAX(nonce='owner-grant-v1') AS ownerGrant FROM moral_support_activity WHERE uid=?",uid).first();
  if(existing.ownerGrant||!await isAppOwner(q,uid,configuredOwnerUid))return existing.balance;
  if(!await q('SELECT 1 FROM public_numbers WHERE uid=? AND number=? AND cost=0',uid,ownerNumber).first())return existing.balance;
  await q("INSERT OR IGNORE INTO moral_support_activity(uid,nonce,delta) VALUES(?,'owner-grant-v1',?)",uid,grantSize).run();
  return interactiveBalance(q,uid);
}

export async function interactiveBalance(q,uid){
  return (await q('SELECT SUM(delta) AS balance FROM moral_support_activity WHERE uid=?',uid).first()).balance;
}

export async function sendMoralGift(q,{uid,nonce,room,recipient,gift,cost,host,cutoff}){
  await q(`INSERT INTO moral_support_activity(uid,nonce,delta,room,recipient,gift)
    SELECT ?,?,?,?,?,?
    WHERE ${balanceSql}>=?
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?)
      AND (? IS NULL OR EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?))
    ON CONFLICT(uid,nonce) DO NOTHING`,
    uid,nonce,-cost,room,recipient,gift,uid,cost,room,recipient,cutoff,host,room,host,cutoff).run();
  const receipt=await q(`SELECT room,recipient,gift,-delta AS diamonds,${balanceSql} AS balance
    FROM moral_support_activity WHERE uid=? AND nonce=?`,uid,uid,nonce).first();
  return receipt?.room===room&&receipt.recipient===recipient&&receipt.gift===gift&&receipt.diamonds===cost?receipt:null;
}

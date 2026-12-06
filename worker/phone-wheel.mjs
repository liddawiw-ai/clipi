import {phoneTrialBalance} from './phone-trial-wallet.mjs';

const roundMs=40000;
const openMs=30000;
const allowedStakes=new Set([10,100,500,1000,10000]);
const multipliers=[5,10,5,15,5,25,5,45];
const totalWeight=4500;
// Every sector pays an expected 80% of its stake over many draws.
const weights=multipliers.map(multiplier=>3600/multiplier);
export const phoneWheelOperations=['phoneWheelState','phoneWheelBet'];

function drawWinner(){
  const sample=new Uint32Array(1);
  const limit=2**32-(2**32%totalWeight);
  do crypto.getRandomValues(sample); while(sample[0]>=limit);
  let value=sample[0]%totalWeight;
  for(const [index,weight] of weights.entries()){
    if(value<weight)return index;
    value-=weight;
  }
  return -1;
}

export async function settlePhoneWheel(q,now=Date.now(),includeRound=null){
  const {results}=await q(`SELECT DISTINCT b.round FROM phone_wheel_bet b
    LEFT JOIN phone_wheel_round r ON r.round=b.round
    WHERE r.round IS NULL AND b.round<=? ORDER BY b.round DESC LIMIT 30`,Math.floor((now-openMs)/roundMs)).all();
  const rounds=new Set(results.map(row=>row.round));
  if(includeRound!==null)rounds.add(includeRound);
  for(const round of rounds){
    const existing=await q('SELECT round FROM phone_wheel_round WHERE round=?',round).first();
    if(existing)continue;
    const winner=drawWinner();
    await q(`INSERT INTO phone_wheel_round(round,winner,multiplier)
      SELECT ?,?,? WHERE ?*40+30<=unixepoch() ON CONFLICT(round) DO NOTHING`,
      round,winner,multipliers[winner]??0,round).run();
  }
}

export async function phoneWheelAccount(q,uid,input,json,now=Date.now()){
  const round=Math.floor(now/roundMs);
  const revealed=now-round*roundMs>=openMs;
  await settlePhoneWheel(q,now,revealed?round:round-1);
  let receipt=null, rejected=false;
  if(input.op==='phoneWheelBet'){
    const {round:chosenRound,sector,stake,nonce}=input;
    if(!Number.isSafeInteger(chosenRound)||chosenRound<1||!Number.isInteger(sector)||sector<0||sector>=multipliers.length||
       !allowedStakes.has(stake)||typeof nonce!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(nonce))
      return json({error:'اختيار الرهنة غير صالح.'},400);
    await q(`INSERT INTO phone_wheel_bet(uid,nonce,round,sector,stake)
      SELECT ?,?,?,?,? WHERE ?*40<=unixepoch() AND unixepoch()<?*40+30
      AND NOT EXISTS(SELECT 1 FROM phone_wheel_round WHERE round=?)
      AND (${phoneTrialBalance})>=?
      AND (SELECT COUNT(DISTINCT sector) FROM phone_wheel_bet
        WHERE uid=? AND round=? AND sector<>?)<6
      ON CONFLICT(uid,nonce) DO NOTHING`,
      uid,nonce,chosenRound,sector,stake,chosenRound,chosenRound,chosenRound,uid,uid,uid,stake,uid,chosenRound,sector).run();
    const prior=await q('SELECT round,sector,stake FROM phone_wheel_bet WHERE uid=? AND nonce=?',uid,nonce).first();
    if(prior&&(prior.round!==chosenRound||prior.sector!==sector||prior.stake!==stake))
      return json({error:'تعذّر مطابقة الرهنة السابقة.'},409);
    receipt=prior?{...prior,nonce}:null;
    rejected=!receipt;
  }
  const [balance, bets, outcomes, recentPlays]=await Promise.all([
    q('SELECT '+phoneTrialBalance+' AS diamonds',uid,uid,uid).first(),
    q(`SELECT round,sector,SUM(stake) AS stake FROM phone_wheel_bet WHERE uid=? AND round BETWEEN ? AND ?
      GROUP BY round,sector`,uid,round-1,round).all(),
    q('SELECT round,winner FROM phone_wheel_round WHERE round BETWEEN ? AND ? ORDER BY round DESC',round-1,round).all(),
    q(`WITH recent AS (SELECT DISTINCT round FROM phone_wheel_bet WHERE uid=? ORDER BY round DESC LIMIT 6)
      SELECT b.round,SUM(b.stake) AS stake,o.winner,
        CASE WHEN o.winner IS NOT NULL THEN SUM(CASE WHEN b.sector=o.winner THEN b.stake*o.multiplier ELSE 0 END) END AS payout
      FROM recent r JOIN phone_wheel_bet b ON b.uid=? AND b.round=r.round
      LEFT JOIN phone_wheel_round o ON o.round=r.round
      GROUP BY b.round,o.winner ORDER BY b.round DESC`,uid,uid).all()
  ]);
  return json({now,round,diamonds:Math.max(0,balance.diamonds),bets:bets.results,outcomes:outcomes.results,recentPlays:recentPlays.results,receipt,
    ...(rejected?{error:'تعذّر تسجيل الرهنة. تحقق من الرصيد ووقت الجولة وحدّ الخانات.'}:{})},rejected?409:200);
}

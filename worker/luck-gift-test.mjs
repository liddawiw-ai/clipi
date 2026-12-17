import {luckGiftOdds,roomLuckGifts} from '../room-video-gifts.mjs';

const initialBalance=10000,initialPrizeFund=20000;
const byName=new Map(roomLuckGifts.map(gift=>[gift[1],gift]));
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const luckGiftTestSchema=`CREATE TABLE IF NOT EXISTS luck_gift_test(
  scope TEXT NOT NULL,uid TEXT NOT NULL,nonce TEXT NOT NULL,room TEXT NOT NULL,
  gift TEXT NOT NULL,cost INTEGER NOT NULL,award INTEGER NOT NULL,
  PRIMARY KEY(scope,uid,nonce))`;

export function luckMultiplier(roll){
  let threshold=0;
  return luckGiftOdds.find(({chance})=>(threshold+=chance)>roll)?.multiplier;
}

function rollPercent(){
  const byte=new Uint8Array(1);
  do{crypto.getRandomValues(byte);}while(byte[0]>=200);
  return byte[0]%100;
}

const totals=`SELECT COALESCE(SUM(cost),0) AS spent,COALESCE(SUM(award),0) AS awards
  FROM luck_gift_test WHERE scope=? AND uid=?`;

export async function readLuckGiftTest(q,uid,scope){
  const {spent,awards}=await q(totals,scope,uid).first();
  return {balance:initialBalance-spent+awards,fund:initialPrizeFund-awards};
}

export async function sendLuckGiftTest({q,uid,scope,room,input,json,roll=rollPercent}){
  const {gift,nonce,cost}=input;
  if(!uuid.test(nonce||'')||byName.get(gift)?.[2]!==cost||!Number.isSafeInteger(cost))
    return json({error:'هدية حظ تجريبية غير صالحة'},400);
  const award=cost*luckMultiplier(roll());
  const maxAward=cost*luckGiftOdds.at(-1).multiplier;
  await q(`WITH totals AS (${totals})
    INSERT INTO luck_gift_test(scope,uid,nonce,room,gift,cost,award)
      SELECT ?,?,?,?,?,?,? FROM totals WHERE ?-spent+awards>=? AND ?-awards>=?
      ON CONFLICT(scope,uid,nonce) DO NOTHING`,
    scope,uid,scope,uid,nonce,room,gift,cost,award,initialBalance,cost,initialPrizeFund,maxAward).run();
  const receipt=await q('SELECT room,gift,cost,award FROM luck_gift_test WHERE scope=? AND uid=? AND nonce=?',scope,uid,nonce).first();
  if(receipt&&(receipt.gift!==gift||receipt.cost!==cost||receipt.room!==room))return json({error:'مرجع العملية مستخدم'},409);
  const wallet=await readLuckGiftTest(q,uid,scope);
  if(!receipt)return json({error:wallet.balance<cost?'رصيد تجربة الحظ غير كافٍ':'صندوق التجربة لا يغطي أعلى جائزة'},409);
  const hostShare=receipt.cost/5;
  return json({luckTest:wallet,receipt:{nonce,gift,cost,award:receipt.award,multiplier:receipt.award/receipt.cost,
    hostShare,agentShare:0,platformShare:receipt.cost-hostShare-receipt.award}});
}

import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {phoneTrialBalance} from './phone-trial-wallet.mjs';

export const phoneTrialDiceOperations=['phoneTrialDiceState','phoneTrialDicePlay'];
const choices=['small','seven','big'];
const stakes=[10,100,500,1000,10000];
const balance=`SELECT MAX(0,${phoneTrialBalance}) AS diamonds`;
const roundColumns='nonce,choice,stake,die1,die2,payout';

function rollDie(){
  const sample=new Uint8Array(1);
  do crypto.getRandomValues(sample); while(sample[0]>=252);
  return sample[0]%6+1;
}

export function settleTrialDice(choice,stake,die1,die2){
  const sum=die1+die2;
  const winner=sum===7?'seven':sum<7?'small':'big';
  // Two test stakes, one on small and one on big, belong to no user or wallet.
  const total=stake*3;
  const winningStakes=(winner===choice?stake:0)+(winner==='seven'?0:stake);
  const prizePool=winningStakes ? total*4/5 : 0;
  const payout=choice===winner?prizePool*stake/winningStakes:0;
  return {winner,total,prizePool,payout,trialPlatformShare:total-prizePool};
}

export async function phoneTrialDiceAccount(q,uid,owner,input,json,roll=rollDie){
  if(!await isAppOwner(q,uid,owner))return json({error:'غير مصرح'},403);
  if(input.op==='phoneTrialDicePlay'){
    const {nonce,choice,stake}=input;
    if(typeof nonce!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nonce)
      ||!choices.includes(choice)||!stakes.includes(stake))return json({error:'اختيار الرهنة غير صالح.'},400);
    const die1=roll(),die2=roll();
    const {payout}=settleTrialDice(choice,stake,die1,die2);
    await q(`INSERT INTO phone_trial_dice(uid,nonce,choice,stake,die1,die2,payout)
      SELECT ?,?,?,?,?,?,? WHERE (${phoneTrialBalance})>=? AND ${appOwnerSql('?')}
      ON CONFLICT(uid,nonce) DO NOTHING`,
      uid,nonce,choice,stake,die1,die2,payout,uid,uid,uid,stake,uid,owner??null,uid).run();
    const row=await q(`SELECT ${roundColumns} FROM phone_trial_dice WHERE uid=? AND nonce=?`,uid,nonce).first();
    if(!row)return json({error:'الرصيد التجريبي غير كافٍ.'},409);
    if(row.choice!==choice||row.stake!==stake)return json({error:'تعذّر مطابقة الرهنة السابقة.'},409);
    const {diamonds}=await q(balance,uid,uid,uid).first();
    return json({diamonds,round:withSettlement(row)});
  }
  const [{diamonds},last]=await Promise.all([
    q(balance,uid,uid,uid).first(),
    q(`SELECT ${roundColumns} FROM phone_trial_dice WHERE uid=? ORDER BY rowid DESC LIMIT 1`,uid).first(),
  ]);
  return json({diamonds,round:last?withSettlement(last):null,stakes});
}

function withSettlement(row){
  const {winner,total,prizePool,trialPlatformShare}=settleTrialDice(row.choice,row.stake,row.die1,row.die2);
  return {...row,winner,total,prizePool,trialPlatformShare};
}

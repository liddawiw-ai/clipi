import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {readWallet} from './diamond-wallet.mjs';
import {phoneWheelAccount,settlePhoneWheel} from './phone-wheel.mjs';
import {phoneTrialDiceAccount} from './phone-trial-dice.mjs';
import {phoneTrialBalance,phoneTrialGift,phoneTrialGrant} from './phone-trial-wallet.mjs';
import {roomStore} from './room-controls.mjs';
import {communityPath} from './community-path.mjs';

const json=(data,status=200)=>({data,status});
const nonce=index=>'00000000-0000-4000-8000-'+String(index).padStart(12,'0');

async function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const now={seconds:1800000001};
  db.function('unixepoch',()=>now.seconds);
  function stmt(sql,args=[]){
    return {bind:(...params)=>stmt(sql,params),all:()=>({results:db.prepare(sql).all(...args)}),
      first:()=>db.prepare(sql).get(...args),run:()=>({meta:db.prepare(sql).run(...args)})};
  }
  const q=await roomStore({prepare:stmt,batch:items=>items.map(item=>item.all())});
  return {q,now};
}

test('only owners can play dice, and settlement affects only the trial balance once',async t=>{
  const {q}=await fixture(t);
  await q("INSERT INTO diamond_purchase VALUES('store:PLAY_STORE:owner-paid','owner',500,'paid')").run();
  const call=(uid,input,total=7)=>{
    const rolls=[Math.floor(total/2),Math.ceil(total/2)];
    return phoneTrialDiceAccount(q,uid,'owner',input,json,()=>rolls.shift());
  };
  const seven={op:'phoneTrialDicePlay',nonce:nonce(901),choice:'seven',stake:100};
  assert.equal((await call('host',seven)).status,403);
  assert.equal((await call('host',{op:'phoneTrialDiceState'})).status,403);
  assert.equal((await call('owner',seven)).status,409);
  await q("INSERT INTO phone_trial_grant(actor,nonce,uid,number,diamonds) VALUES('owner','seed','owner','1234567',400)").run();
  const result=await call('owner',seven);
  assert.equal(result.data.diamonds,540);
  assert.deepEqual({...result.data.round},{nonce:seven.nonce,choice:'seven',stake:100,die1:3,die2:4,
    payout:240,winner:'seven',total:300,prizePool:240,trialPlatformShare:60});
  assert.deepEqual((await call('owner',seven,9)).data,result.data);
  assert.equal((await call('owner',{...seven,stake:10})).status,409);
  const noWinner=await call('owner',{...seven,nonce:nonce(902),choice:'small'});
  assert.equal(noWinner.data.diamonds,440);
  assert.equal(noWinner.data.round.prizePool,0);
  assert.equal(noWinner.data.round.trialPlatformShare,300);
  const small=await call('owner',{...seven,nonce:nonce(903),choice:'small'},4);
  assert.equal(small.data.round.payout,120);
  assert.equal(small.data.diamonds,460);
  assert.equal((await call('owner',{op:'phoneTrialDiceState'})).data.round.nonce,nonce(903));
  assert.equal((await readWallet(q,'owner','owner',true)).diamonds,500);
  assert.equal((await q('SELECT count(*) AS n FROM phone_gift_earnings').first()).n,0);
  assert.equal(communityPath('/account-number',seven),'/mobile-community/account-number');
});

test('only owner trial grants fund the wheel and gifts, independent of purchased balances',async t=>{
  const {q,now}=await fixture(t);
  const credit=(payment,diamonds)=>q('INSERT INTO diamond_purchase VALUES(?,?,?,?)',payment,'host',diamonds,payment).run();
  credit('owner-recharge:trial',50000);
  credit('agent-recharge:stock',10000);
  credit('store:PLAY_STORE:verified',5000);
  credit('pi-payment',9000);
  const round=Math.floor(now.seconds/40);
  const request=(fields={})=>phoneWheelAccount(q,'host',{op:'phoneWheelState',...fields},json,now.seconds*1000);
  const bet=(stake,sector,index)=>request({op:'phoneWheelBet',round,sector,stake,nonce:nonce(index)});
  await q("INSERT INTO public_numbers(uid,number,cost) VALUES('host','9525144',0)").run();
  const grant={op:'phoneTrialGrant',uid:'host',number:'9525144',diamonds:50000,nonce:nonce(800)};
  assert.equal((await phoneTrialGrant(q,'visitor','owner',grant,json)).status,403);
  assert.equal((await request()).data.diamonds,0);
  assert.equal((await phoneTrialGrant(q,'owner','owner',grant,json)).data.receipt.diamonds,50000);
  await phoneTrialGrant(q,'owner','owner',grant,json);
  assert.equal(communityPath('/account-number',{op:'phoneWheelBet'}),'/mobile-community/account-number');
  assert.equal(communityPath('/room-control',{op:'phoneTrialGift'}),'/mobile-community/room-control');
  assert.equal((await request()).data.diamonds,50000);
  assert.equal((await bet(1000,0,1)).data.diamonds,49000);
  assert.equal((await bet(1000,0,1)).data.diamonds,49000);
  assert.equal((await bet(500,0,1)).status,409);
  assert.equal((await bet(100,2,2)).data.diamonds,48900);
  for(const uid of ['host','receiver'])
    await q("INSERT INTO room_member(room,uid,visit,name,seen) VALUES('room',?,'visit',?,?)",uid,uid,now.seconds).run();
  const gift={user:'host',nonce:nonce(200),room:'room',recipient:'receiver',gift:'وردة حمراء',cost:10,ownerUid:'receiver',cutoff:now.seconds-90};
  assert.equal((await phoneTrialGift(q,gift)).diamonds,48890);
  assert.equal((await phoneTrialGift(q,gift)).diamonds,48890);
  assert.equal(await phoneTrialGift(q,{...gift,nonce:nonce(201),recipient:'host'}),null);
  assert.equal((await request()).data.diamonds,48890);
  assert.equal((await readWallet(q,'host','owner',true)).diamonds,65000);

  now.seconds=round*40+30;
  await q('INSERT INTO phone_wheel_round VALUES(?,?,?)',round,0,5).run();
  await settlePhoneWheel(q,now.seconds*1000,round);
  assert.equal((await request()).data.diamonds,53890);
  const receipt={round,stake:1100,winner:0,payout:5000};
  assert.deepEqual({...((await request()).data.recentPlays[0])},receipt);
  now.seconds=(round+3)*40+5;
  assert.deepEqual({...((await request()).data.recentPlays[0])},receipt);
  assert.equal((await phoneTrialGift(q,{...gift,nonce:nonce(202),cost:50000})).diamonds,3890);
  assert.equal((await bet(1000,0,1)).data.receipt.nonce,nonce(1));
  assert.equal((await bet(10,0,3)).status,409);
  assert.equal((await readWallet(q,'host','owner',true)).diamonds,65000);
  assert.equal((await readWallet(q,'host','owner',false)).diamonds,9000);
  assert.equal((await readWallet(q,'owner','owner',true)).ownerBox.sold,5000);
  assert.equal((await readWallet(q,'receiver','owner',true)).receivedDiamonds,0);
  assert.equal((await q('SELECT COUNT(*) AS count FROM phone_gift_earnings').first()).count,0);
  assert.equal((await request({op:'phoneWheelBet',round,sector:8,stake:10,nonce:nonce(9)})).status,400);
});

test('wallet-funded wheel enforces available balance and six sectors and settles once after players leave',async t=>{
  const {q,now}=await fixture(t);
  const round=Math.floor(now.seconds/40);
  await q("INSERT INTO phone_trial_grant(actor,nonce,uid,number,diamonds) VALUES('owner','seed','host','9525144',100)").run();
  const bet=(sector,index,stake=10)=>phoneWheelAccount(q,'host',
    {op:'phoneWheelBet',round,sector,stake,nonce:nonce(index)},json,now.seconds*1000);
  for(let i=0;i<6;i++)assert.equal((await bet(i,i)).status,200);
  assert.equal((await bet(6,6)).status,409);
  assert.equal((await bet(0,7,100)).status,409);
  assert.equal((await bet(0,7)).data.diamonds,30);
  now.seconds=round*40+60;
  await Promise.all([settlePhoneWheel(q,now.seconds*1000),settlePhoneWheel(q,now.seconds*1000)]);
  const outcome=await q('SELECT winner,multiplier FROM phone_wheel_round WHERE round=?',round).first();
  assert.ok(outcome.winner>=-1&&outcome.winner<8);
  const payout=outcome.winner===0?20*outcome.multiplier:
    outcome.winner>=1&&outcome.winner<=5?10*outcome.multiplier:0;
  assert.equal((await q('SELECT '+phoneTrialBalance+' AS diamonds','host','host','host').first()).diamonds,30+payout);
});

test('bulk Android reset preserves Pi, history and credits after the reset',async t=>{
  const {q,now}=await fixture(t);
  const {apply,preview}=await import('./phone-diamond-reset.mjs');
  const {nativeGameBalance}=await import('./diamond-wallet.mjs');
  await q("INSERT INTO diamond_purchase VALUES('owner-recharge:old','host',500,'old'),('store:PLAY_STORE:x','host',50,'store'),('pi-payment','host',300,'pi')").run();
  await q("INSERT INTO phone_trial_grant(actor,nonce,uid,number,diamonds) VALUES('owner','seed','host','9525144',100)").run();
  const round=Math.floor(now.seconds/40);
  const play={op:'phoneWheelBet',round,sector:0,stake:10,nonce:nonce(401)};
  await phoneWheelAccount(q,'host',play,json,now.seconds*1000);
  await q(apply).run();
  assert.equal((await q(preview).first()).reset_entries,0);

  now.seconds=round*40+30;
  await q('INSERT INTO phone_wheel_round VALUES(?,?,?)',round,0,5).run();
  await q(apply).run();
  const report=await q(preview).first();
  assert.equal(report.reset_entries,1);
  assert.equal(report.paid_accounts+report.store_accounts+report.trial_accounts,0);
  assert.equal((await readWallet(q,'host','owner',false)).diamonds,300);
  assert.equal((await readWallet(q,'host','owner',true)).purchases.length,2);
  assert.equal((await phoneWheelAccount(q,'host',play,json,now.seconds*1000)).data.receipt.nonce,play.nonce);

  await q("INSERT INTO diamond_purchase VALUES('store:PLAY_STORE:new','host',600,'new')").run();
  await q("INSERT INTO phone_trial_grant(actor,nonce,uid,number,diamonds) VALUES('owner','next','host','9525144',200)").run();
  await q(apply).run();
  assert.equal((await readWallet(q,'host','owner',true)).diamonds,600);
  assert.equal((await q(`SELECT ${nativeGameBalance} AS diamonds`,'host','host').first()).diamonds,600);
  assert.equal((await phoneWheelAccount(q,'host',{op:'phoneWheelState'},json,now.seconds*1000)).data.diamonds,200);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {androidHostFinance,welcomeProgress,HOST_FINANCE_VERSION} from '../android-host-finance.mjs';
const finance={policyVersion:HOST_FINANCE_VERSION,collectionEnabled:true,verified:true,pointsPerUsd:1000,minWithdrawalPoints:10000,grossDiamonds:1000,earnedPoints:700,withdrawablePoints:null};
test('legacy and unverified gift totals and balance never become new eligible points',()=>{
 for(const r of [{gifts:[{date:'2026-12-01',diamonds:1000}]},{eligibleFinance:{...finance,verified:false}},{eligibleFinance:{...finance,collectionEnabled:false}},{eligibleFinance:{...finance,pointsPerUsd:100}}]){
  assert.equal(androidHostFinance(r).grossDiamonds,null);assert.equal(androidHostFinance(r).withdrawablePoints,null);
 }
});
test('1000 paid diamonds and authoritative 700 points yield $0.70 estimate, not cash',()=>{
 assert.deepEqual(androidHostFinance({eligibleFinance:finance}),{verified:true,grossDiamonds:1000,earnedPoints:700,usdEstimate:.7,withdrawablePoints:null});
 assert.equal(androidHostFinance({eligibleFinance:{...finance,earnedPoints:null}}).usdEstimate,null);
});
test('daily view never uses monthly earned points and welcome is not extra funded reward',()=>{
 const r={eligibleFinance:finance,gifts:[{date:'2026-12-01',diamonds:100}]};
 assert.equal(androidHostFinance(r,'2026-12-01').earnedPoints,null);
 const w=welcomeProgress({status:'qualified',eligible:true,first:{grossDiamonds:10000},second:{grossDiamonds:25000}});
 assert.equal(w.first.targetDiamonds,10000);assert.equal(w.second.targetDiamonds,25000);assert.equal(w.payoutState,'notProcessed');
 assert.equal(w.first.targetAudioSeconds,18000);assert.equal(w.second.targetVideoSeconds,7200);
});

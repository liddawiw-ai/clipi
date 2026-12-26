// Rendering-only interpretation of the versioned Android Host Center report.
// Never convert legacy balances, infer withdrawable funding, or calculate
// commissions from unsourced gross gift totals on the client.
export const HOST_FINANCE_VERSION='android-2026-12-v2';
export const HOST_POINTS_PER_USD=1000;
export const HOST_MIN_WITHDRAWAL_POINTS=10000;
const amount=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER?v:null;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
export function androidHostFinance(report,today=null){
 const f=report?.eligibleFinance;
 const version=f?.policyVersion===HOST_FINANCE_VERSION;
 const verified=version&&f.collectionEnabled===true&&f.verified===true&&f.pointsPerUsd===HOST_POINTS_PER_USD&&f.minWithdrawalPoints===HOST_MIN_WITHDRAWAL_POINTS;
 const daily=Array.isArray(report?.gifts)?report.gifts.filter(g=>validDate(g?.date)&&count(g?.diamonds)!==null):[];
 if(!verified)return {verified:false,grossDiamonds:null,earnedPoints:null,usdEstimate:null,withdrawablePoints:null};
 const day=today&&daily.find(g=>g.date===today);
 const grossDiamonds=today?(day?.diamonds??0):count(f.grossDiamonds);
 // Only a server-confirmed earned point balance is an earning estimate.
 const earnedPoints=amount(today?day?.earnedPoints:f.earnedPoints);
 const withdrawablePoints=amount(f.withdrawablePoints);
 return {verified:true,grossDiamonds,earnedPoints,usdEstimate:earnedPoints===null?null:earnedPoints/HOST_POINTS_PER_USD,withdrawablePoints};
}
export function welcomeProgress(w){
 if(!w||!['notEnrolled','firstMonth','waitingSecond','secondMonth','qualified','failed','unavailable'].includes(w.status))return null;
 const row=(v,target)=>v?{
  grossDiamonds:count(v.grossDiamonds),audioSeconds:count(v.audioSeconds),audioDays:count(v.audioDays),videoSeconds:count(v.videoSeconds),videoDays:count(v.videoDays),
  targetDiamonds:target,targetAudioSeconds:18000,targetAudioDays:5,targetVideoSeconds:7200,targetVideoDays:2,
  met:v.met===true,
 }:null;
 return {status:w.status,month1:typeof w.month1==='string'?w.month1:null,month2:typeof w.month2==='string'?w.month2:null,first:row(w.first,10000),second:row(w.second,25000),
  eligible:w.eligible===true&&w.status==='qualified',payoutState:'notProcessed'};
}

import {arcadeStageLimit,validArcadeStage} from '../pi-web/arcade-progress.mjs';
export const arcadeProgressSchema=`CREATE TABLE IF NOT EXISTS arcade_progress(uid TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('guardian','rally')),next_stage INTEGER NOT NULL CHECK(next_stage>=1 AND next_stage<=1000000),PRIMARY KEY(uid,kind))`;
export const arcadeProgressDeletionSchema=`CREATE TRIGGER IF NOT EXISTS arcade_progress_delete_private AFTER INSERT ON pi_account_deletion BEGIN DELETE FROM arcade_progress WHERE uid=NEW.uid; END`;
const select='SELECT next_stage FROM arcade_progress WHERE uid=? AND kind=?';
export async function arcadeProgressAccount(q,uid,input,json,verifiedPi=false,mobile=false){
  if(mobile||!verifiedPi||typeof uid!=='string'||!uid.startsWith('pi:')||input.accountUid!==uid)
    return json({error:'غير مصرح'},403);
  if(!arcadeStageLimit(input.kind)||!['arcadeProgress','arcadeStageClear'].includes(input.op))
    return json({error:'طلب غير صالح'},400);
  if(await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',uid).first())return json({error:'غير مصرح'},403);
  const current=async()=>Number((await q(select,uid,input.kind).first())?.next_stage)||1;
  if(input.op==='arcadeProgress')return json({nextStage:await current()});
  const stage=input.completedStage;
  if(!validArcadeStage(input.kind,stage))return json({error:'طلب غير صالح'},400);
  // An atomic compare/increment permits replay and concurrent duplicate
  // completions, but never skips locked stages or overwrites later progress.
  await q(`INSERT INTO arcade_progress(uid,kind,next_stage)
    SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid=?)
      AND (?=1 OR EXISTS(SELECT 1 FROM arcade_progress WHERE uid=? AND kind=? AND next_stage=?))
    ON CONFLICT(uid,kind) DO UPDATE SET next_stage=excluded.next_stage
      WHERE arcade_progress.next_stage=?`,uid,input.kind,stage+1,uid,stage,uid,input.kind,stage,stage).run();
  if(await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',uid).first())return json({error:'غير مصرح'},403);
  const nextStage=await current();
  return stage>=nextStage?json({error:'طلب غير صالح',nextStage},409):json({nextStage});
}

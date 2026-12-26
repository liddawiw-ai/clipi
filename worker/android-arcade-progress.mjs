import {arcadeStageLimit,validArcadeStage} from '../pi-web/arcade-progress.mjs';
export const androidArcadeOps=['androidArcadeProgress','androidArcadeStageClear'];
export const androidArcadeProgressSchema="CREATE TABLE IF NOT EXISTS android_arcade_progress(uid TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('guardian','rally')),next_stage INTEGER NOT NULL CHECK(next_stage>=1 AND next_stage<=1000000),PRIMARY KEY(uid,kind))";
export const androidArcadeDeletionSchema="CREATE TRIGGER IF NOT EXISTS android_arcade_delete_private AFTER INSERT ON support_case WHEN NEW.kind='deletion' AND NEW.uid NOT LIKE 'pi:%' BEGIN DELETE FROM android_arcade_progress WHERE uid=NEW.uid; END";
// The bearer token is authenticated by Firebase before this helper runs.
export function validAndroidArcadeSession(token,identity,uid){
  try{
    const claims=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
    return identity?.localId===uid&&!identity.disabled&&Number.isSafeInteger(claims.auth_time)&&
      claims.sub===uid&&(!identity.validSince||claims.auth_time>=Number(identity.validSince));
  }catch{return false}
}
export const androidUid=uid=>typeof uid==='string'&&uid.length>0&&uid.length<=128&&!uid.startsWith('pi:')&&!/\s/.test(uid);
export const androidArcadeEligible=uid=>`(${uid} NOT LIKE 'pi:%' AND EXISTS(SELECT 1 FROM registration_access a WHERE a.uid=${uid}) AND NOT EXISTS(SELECT 1 FROM support_case c WHERE c.uid=${uid} AND c.kind='deletion') AND NOT EXISTS(SELECT 1 FROM case_action c WHERE c.target=${uid} AND c.action='suspend' AND c.lifted_by IS NULL) AND NOT EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=${uid} AND (f.expires IS NULL OR f.expires>unixepoch())))`;
const selected='SELECT next_stage FROM android_arcade_progress WHERE uid=? AND kind=?';
export async function androidArcadeProgress(q,uid,input,json,{verified=false,mobile=false,attested=false}={}){
  if(!verified||!mobile||!attested||!androidUid(uid)||input.accountUid!==uid)return json({error:'غير مصرح'},403);
  if(!androidArcadeOps.includes(input.op)||!arcadeStageLimit(input.kind))return json({error:'طلب غير صالح'},400);
  const eligible=async()=>!!await q(`SELECT 1 FROM registration_access r WHERE r.uid=? AND ${androidArcadeEligible('r.uid')}`,uid).first();
  if(!await eligible())return json({error:'غير مصرح'},403);
  const current=async()=>Number((await q(selected,uid,input.kind).first())?.next_stage)||1;
  if(input.op==='androidArcadeProgress')return json({nextStage:await current()});
  const stage=input.completedStage;
  if(!validArcadeStage(input.kind,stage))return json({error:'طلب غير صالح'},400);
  await q(`INSERT INTO android_arcade_progress(uid,kind,next_stage)
    SELECT ?,?,? FROM registration_access r WHERE r.uid=? AND ${androidArcadeEligible('r.uid')}
    AND (?=1 OR EXISTS(SELECT 1 FROM android_arcade_progress WHERE uid=? AND kind=? AND next_stage=?))
    ON CONFLICT(uid,kind) DO UPDATE SET next_stage=excluded.next_stage WHERE next_stage=?`,uid,input.kind,stage+1,uid,stage,uid,input.kind,stage,stage).run();
  if(!await eligible())return json({error:'غير مصرح'},403);
  const nextStage=await current();
  return stage>=nextStage?json({error:'طلب غير صالح',nextStage},409):json({nextStage});
}

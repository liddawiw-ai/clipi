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

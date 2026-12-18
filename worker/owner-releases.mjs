import {appOwnerSql,isAppOwner} from './app-owners.mjs';

const provider='https://api.github.com/repos/liddawiw-ai/clipi/actions';
const targets=['pi','apk','play'];
const workflow='clipi-owner-build.yml';

export const ownerReleaseSchema=[
  `CREATE TABLE IF NOT EXISTS owner_release_build (
    id TEXT PRIMARY KEY, target TEXT NOT NULL, owner TEXT NOT NULL, created_at INTEGER NOT NULL,
    run_id INTEGER, state TEXT NOT NULL, conclusion TEXT
  )`,
  'CREATE INDEX IF NOT EXISTS owner_release_build_target ON owner_release_build(target,created_at DESC)',
];

function releaseRefs(env){
  if(!env.CLIPI_RELEASE_ACTIONS_TOKEN||typeof env.CLIPI_RELEASE_REFS!=='string')return {};
  try{
    const config=JSON.parse(env.CLIPI_RELEASE_REFS);
    return Object.fromEntries(targets.flatMap(target=>{
      const ref=config?.[target];
      return typeof ref==='string'&&/^release\/owner-[a-z0-9-]+$/.test(ref)?[[target,ref]]:[];
    }));
  }catch{
    return {};
  }
}

function github(env,path,options={}){
  return fetch(provider+path,{
    ...options,
    signal:AbortSignal.timeout(8000),
    headers:{
      'Accept':'application/vnd.github+json',
      'Authorization':'Bearer '+env.CLIPI_RELEASE_ACTIONS_TOKEN,
      'Content-Type':'application/json',
      'User-Agent':'Clipi-Owner-Console',
      'X-GitHub-Api-Version':'2026-03-10',
    },
  });
}

async function releaseState(q,env,refs){
  const shape='SELECT id,target,created_at AS createdAt,run_id AS runId,state,conclusion FROM owner_release_build';
  const {results:builds}=await q(shape+' ORDER BY created_at DESC LIMIT 12').all();
  const active=builds.filter(build=>build.runId&&build.state!=='completed').slice(0,3);
  if(env.CLIPI_RELEASE_ACTIONS_TOKEN){
    await Promise.allSettled(active.map(async build=>{
      const response=await github(env,'/runs/'+build.runId);
      if(!response.ok)return;
      const run=await response.json();
      if(run.id!==build.runId||!['queued','in_progress','completed','waiting','pending','requested'].includes(run.status))return;
      const conclusion=run.status==='completed'&&typeof run.conclusion==='string'?run.conclusion:null;
      await q('UPDATE owner_release_build SET state=?,conclusion=? WHERE id=? AND state<>?',
        run.status,conclusion,build.id,'completed').run();
      build.state=run.status;
      build.conclusion=conclusion;
    }));
  }
  return {targets:targets.filter(target=>Boolean(refs[target])),builds};
}

export async function ownerRelease(q,uid,owner,input,env,json){
  if(!await isAppOwner(q,uid,owner))return json({error:'هذا الإجراء متاح لمالك التطبيق فقط'},403);
  const refs=releaseRefs(env);
  if(input.op==='ownerReleaseList')return json(await releaseState(q,env,refs));
  const {target}=input;
  if(!targets.includes(target))return json({error:'اختر منصة البناء'},400);
  if(!refs[target])return json({error:'بناء هذه المنصة غير مربوط بعد'},503);

  const id=crypto.randomUUID();
  const now=Date.now();
  const result=await q(`INSERT INTO owner_release_build(id,target,owner,created_at,state)
    SELECT ?,?,?,?,'dispatching' WHERE ${appOwnerSql('?')} AND NOT EXISTS(
      SELECT 1 FROM owner_release_build WHERE target=?
      AND (state IN ('queued','in_progress','waiting','pending','requested') OR
        (state='dispatching' AND created_at>=?))
    )`,id,target,uid,now,uid,owner??null,uid,target,now-60_000).run();
  if(result.meta.changes!==1)return json({error:'يوجد بناء جاري أو طلب جديد لنفس المنصة'},409);

  try{
    const response=await github(env,'/workflows/'+workflow+'/dispatches',{
      method:'POST',body:JSON.stringify({ref:refs[target],inputs:{target,request_id:id}}),
    });
    if(response.ok){
      const {workflow_run_id:runId}=await response.json();
      if(Number.isSafeInteger(runId)&&runId>0){
        await q('UPDATE owner_release_build SET run_id=?,state=? WHERE id=?',runId,'queued',id).run();
        return json({id,runId,state:'queued'},202);
      }
    }
    if(response.status>=400&&response.status<500&&response.status!==429){
      await q('UPDATE owner_release_build SET state=? WHERE id=?','rejected',id).run();
      return json({error:'مزود البناء رفض الطلب. تحقّق من الربط وصلاحيات البناء.'},502);
    }
  }catch{
    // A timed-out dispatch can still start a build. Surface the uncertain state.
  }
  await q('UPDATE owner_release_build SET state=? WHERE id=?','unknown',id).run();
  return json({error:'تعذر تأكيد بدء البناء. راجع حالة الطلب قبل إعادة المحاولة.'},502);
}

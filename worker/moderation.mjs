import {appOwnerSql,isAppOwner} from './app-owners.mjs';

export const piAccountDeletionSchema=`CREATE TABLE IF NOT EXISTS pi_account_deletion(uid TEXT PRIMARY KEY,actor TEXT NOT NULL,token TEXT NOT NULL,
    number TEXT NOT NULL,reason TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()),completed INTEGER,
    UNIQUE(actor,token))`;
export const moderationSchema=[
  piAccountDeletionSchema,
  'CREATE TABLE IF NOT EXISTS account_freeze(target TEXT PRIMARY KEY,expires INTEGER,event_id INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS case_evidence(case_id TEXT PRIMARY KEY, target TEXT NOT NULL, clip TEXT, nonce TEXT, excerpt TEXT, media TEXT)',
  `CREATE TABLE IF NOT EXISTS case_action(case_id TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, clip TEXT, nonce TEXT,
    actor TEXT NOT NULL, created INTEGER NOT NULL, lifted_by TEXT, sessions_synced INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(case_id,action))`,
  'CREATE INDEX IF NOT EXISTS active_account_action ON case_action(target) WHERE action=\'suspend\' AND lifted_by IS NULL',
  'CREATE INDEX IF NOT EXISTS active_content_action ON case_action(clip,nonce) WHERE action=\'hide\' AND lifted_by IS NULL'
];
export const suspendedMessage='حسابك موقوف بقرار من إدارة كليبي';
export const suspensionResponse=json=>json({code:'ACCOUNT_SUSPENDED',error:suspendedMessage},403);
export async function suspendedAccounts(q,owner,...uids){
  const placeholders=uids.map(()=>'?').join(',');
  const {results}=await q(`SELECT blocked.target FROM (
    SELECT target FROM case_action WHERE action='suspend' AND lifted_by IS NULL AND target IN (${placeholders})
    UNION SELECT target FROM account_freeze WHERE (expires IS NULL OR expires>unixepoch()) AND target IN (${placeholders})
    UNION SELECT uid AS target FROM pi_account_deletion WHERE uid IN (${placeholders})
  ) blocked WHERE NOT ${appOwnerSql('blocked.target')}`,...uids,...uids,...uids,owner??null).all();
  return results.map(row=>row.target);
}
export async function isSuspended(q,uid,owner){
  return (await suspendedAccounts(q,owner,uid)).length>0;
}

const roomKinds=new Set(['room','message','participant']);
export async function reportEvidence(q,kind,subject,readLegacy){
  if(kind==='video'){
    let clip=subject;
    if(!/^[\w-]+$/.test(clip)){
      try{clip=new URLSearchParams(new URL(subject).hash.slice(1)).get('short')}catch{return null}
    }
    if(!clip)return null;
    return q('SELECT owner AS target,id AS clip,title AS excerpt FROM short_clip WHERE id=? AND object_key IS NOT NULL',clip).first();
  }
  let parts;
  try{parts=JSON.parse(subject)}catch{return null}
  if(kind==='comment'){
    if(!parts||!Number.isSafeInteger(parts.id))return null;
    return q(`SELECT c.uid AS target,c.clip,c.nonce,c.body AS excerpt,m.media FROM short_comment c
      LEFT JOIN short_comment_meta m ON m.uid=c.uid AND m.nonce=c.nonce
      WHERE c.clip=? AND c.rowid=? AND c.uid=? AND c.body=?`,parts.clip,parts.id,parts.uid,parts.body).first();
  }
  if(!roomKinds.has(kind)||!Array.isArray(parts)||typeof parts[0]!=='string'||typeof parts[1]!=='string')return null;
  const [room,uid,id]=parts;
  if(kind==='room')return q('SELECT uid AS target,room AS excerpt FROM room_host WHERE room=? AND uid=?',room,uid).first();
  if(kind==='participant')return q('SELECT uid AS target,name AS excerpt FROM room_member WHERE room=? AND uid=?',room,uid).first();
  if(parts[3]!=='firestore'&&/^\d+$/.test(id||'')){
    const row=await q('SELECT uid AS target,text AS excerpt FROM room_chat WHERE room=? AND id=? AND uid=?',room,id,uid).first();
    if(row)return row;
  }
  return readLegacy?readLegacy(room,id,uid):null;
}

export async function attachEvidence(q,id,evidence){
  if(!evidence?.target)return;
  await q('INSERT OR IGNORE INTO case_evidence(case_id,target,clip,nonce,excerpt,media) VALUES(?,?,?,?,?,?)',
    id,evidence.target,evidence.clip??null,evidence.nonce??null,evidence.excerpt??null,evidence.media??null).run();
}

export async function moderationQueue(q){
  const unresolved=await q(`SELECT id,kind,subject FROM support_case WHERE state='open'
    AND kind IN ('video','comment','room','participant','message')
    AND NOT EXISTS(SELECT 1 FROM case_evidence WHERE case_id=support_case.id) ORDER BY created LIMIT 100`).all();
  for(const row of unresolved.results)await attachEvidence(q,row.id,await reportEvidence(q,row.kind,row.subject));
  return (await q(`SELECT case_id,action,target,clip,nonce,sessions_synced FROM case_action WHERE lifted_by IS NULL ORDER BY created DESC,case_id`).all()).results;
}

export async function decideCase(q,actor,owner,input,json){
  if(!await isAppOwner(q,actor,owner))return json({error:'غير مصرح'},403);
  if(!['hide','suspend'].includes(input.action)||typeof input.id!=='string')return json({error:'طلب غير صالح'},400);
  if(input.op==='caseLift'){
    const result=await q('UPDATE case_action SET lifted_by=COALESCE(lifted_by,?) WHERE case_id=? AND action=?',actor,input.id,input.action).run();
    return result.meta.changes?json({ok:true}):json({error:'الطلب غير متاح'},404);
  }
  const row=await q(`SELECT c.kind,c.state,e.target,e.clip,e.nonce FROM support_case c
    JOIN case_evidence e ON e.case_id=c.id WHERE c.id=?`,input.id).first();
  if(!row)return json({error:'تعذّر التحقق من صاحب البلاغ عليه'},409);
  if(input.action==='suspend'&&(row.target===actor||await isAppOwner(q,row.target,owner)))return json({error:'لا يمكن إيقاف حساب المالك'},403);
  if(input.action==='hide'&&(!row.clip||!['video','comment'].includes(row.kind)))return json({error:'طلب غير صالح'},400);
  const result=await q(`INSERT INTO case_action(case_id,action,target,clip,nonce,actor,created)
    SELECT c.id,?,e.target,e.clip,e.nonce,?,unixepoch() FROM support_case c JOIN case_evidence e ON e.case_id=c.id
    WHERE c.id=? AND c.state='open' ON CONFLICT(case_id,action) DO NOTHING`,input.action,actor,input.id).run();
  if(!result.meta.changes&&!await q('SELECT 1 FROM case_action WHERE case_id=? AND action=? AND lifted_by IS NULL',input.id,input.action).first())
    return json({error:'تمت المراجعة'},409);
  return json({ok:true});
}

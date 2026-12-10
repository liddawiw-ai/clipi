import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {piDisplayNumber} from './pi-number-store.mjs';

const abuseKinds="('video','comment','room','message','participant')";
const ownerGate='(?=coalesce(?,char(0)) OR EXISTS(SELECT 1 FROM clipi_app_owner WHERE uid=?))';
const roleGate='EXISTS(SELECT 1 FROM platform_supervisor WHERE uid=?)';
const safeTarget=`target<>actor AND NOT ${appOwnerSql('subject.target')}`;
const numberFor="coalesce((SELECT number FROM selected_number WHERE uid=s.uid),(SELECT number FROM public_numbers WHERE uid=s.uid AND cost=0))";
export const supervisorSchema=[
  'CREATE TABLE IF NOT EXISTS platform_supervisor(uid TEXT PRIMARY KEY, assigned_by TEXT NOT NULL, assigned_at INTEGER NOT NULL)',
  `CREATE TABLE IF NOT EXISTS supervisor_event(id INTEGER PRIMARY KEY,actor TEXT NOT NULL,token TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,
    reason TEXT NOT NULL,case_id TEXT,room TEXT,visit TEXT,expires INTEGER,created INTEGER NOT NULL DEFAULT(unixepoch()),UNIQUE(actor,token))`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_account_freeze AFTER INSERT ON supervisor_event WHEN NEW.action='accountFreeze' BEGIN
    INSERT INTO account_freeze(target,expires,event_id) VALUES(NEW.target,NEW.expires,NEW.id)
    ON CONFLICT(target) DO UPDATE SET expires=excluded.expires,event_id=excluded.event_id; END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_account_thaw AFTER INSERT ON supervisor_event WHEN NEW.action='accountThaw' BEGIN
    DELETE FROM account_freeze WHERE target=NEW.target; END`,
  'CREATE INDEX IF NOT EXISTS supervisor_limits ON supervisor_event(target,action,expires) WHERE expires IS NOT NULL',
  'CREATE TABLE IF NOT EXISTS supervisor_notice_seen(uid TEXT PRIMARY KEY,last_id INTEGER NOT NULL)',
  `CREATE TRIGGER IF NOT EXISTS supervisor_assign AFTER INSERT ON supervisor_event WHEN NEW.action='assign' BEGIN
    INSERT INTO platform_supervisor VALUES(NEW.target,NEW.actor,NEW.created); END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_revoke AFTER INSERT ON supervisor_event WHEN NEW.action='revoke' BEGIN
    DELETE FROM platform_supervisor WHERE uid=NEW.target; END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_reply AFTER INSERT ON supervisor_event WHEN NEW.action='reply' BEGIN
    INSERT INTO support_reply VALUES(NEW.case_id,NEW.actor,NEW.reason,NEW.created); END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_hide AFTER INSERT ON supervisor_event WHEN NEW.action='hide' BEGIN
    INSERT INTO case_action(case_id,action,target,clip,nonce,actor,created)
    SELECT NEW.case_id,'hide',target,clip,nonce,NEW.actor,NEW.created FROM case_evidence WHERE case_id=NEW.case_id; END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_resolve AFTER INSERT ON supervisor_event WHEN NEW.action IN ('restore','uphold') BEGIN
    UPDATE case_action SET lifted_by=NEW.actor WHERE case_id=NEW.case_id AND action='hide' AND NEW.action='restore';
    UPDATE support_case SET state='reviewed' WHERE id=NEW.case_id; END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_mute AFTER INSERT ON supervisor_event WHEN NEW.action='mute' BEGIN
    UPDATE room_member SET muted=1 WHERE uid=NEW.target AND room=NEW.room AND visit=NEW.visit; END`,
  `CREATE TRIGGER IF NOT EXISTS supervisor_eject AFTER INSERT ON supervisor_event WHEN NEW.action='eject' BEGIN
    UPDATE room_member SET seat=0,waiting=0,seen=0,visit='' WHERE uid=NEW.target AND room=NEW.room AND visit=NEW.visit; END`
];
export const limitedComment='التعليق مقيّد مؤقتًا على حسابك';
export const limitedLive='بدء بث جديد مقيّد مؤقتًا على حسابك';
export const protectedRoomParticipant='لا يمكن طرد أو حظر مالك التطبيق أو مشرف عيّنه المالك من الغرفة.';
export const roomRemovalProtectedSql=uid=>`(${appOwnerSql(uid)}
  OR EXISTS(SELECT 1 FROM platform_supervisor s WHERE s.uid=${uid}))`;
export async function roomRemovalProtected(q,uid,owner){
  const row=await q(`SELECT ${roomRemovalProtectedSql('target.uid')} AS protected FROM (SELECT ? AS uid) target`,owner??null,uid).first();
  return Boolean(row?.protected);
}
export async function hasLimit(q,uid,action,owner){
  return Boolean(await q(`SELECT 1 FROM supervisor_event WHERE target=? AND action=? AND expires>unixepoch()
    AND NOT ${appOwnerSql('supervisor_event.target')} LIMIT 1`,uid,action,owner??null).first());
}
export async function supervisorAccess(q,uid,owner){
  const manage=await isAppOwner(q,uid,owner);
  const supervise=Boolean(await q('SELECT 1 FROM platform_supervisor WHERE uid=?',uid).first());
  const unread=manage?await q("SELECT count(*) AS n FROM supervisor_event WHERE actor<>? AND id>coalesce((SELECT last_id FROM supervisor_notice_seen WHERE uid=?),0)",uid,uid).first():null;
  return {manage,supervise,unread:unread?.n||0};
}
const reject=json=>json({error:'غير مصرح'},403);
const invalid=json=>json({error:'طلب غير صالح'},400);
const conflict=json=>json({error:'تغيّرت حالة الطلب. حدّث القائمة.'},409);
const validToken=t=>typeof t==='string'&&/^[a-f0-9-]{36}$/i.test(t);
function reasonOf(input){return typeof input.reason==='string'?input.reason.trim():''}
export async function supervisorAccount(q,actor,owner,input,json,pi=false){
  if(input.op==='supervisorStart'){
    return await hasLimit(q,actor,'limitLive',owner)?json({error:limitedLive},403):json({ok:true});
  }
  const access=await supervisorAccess(q,actor,owner);
  if(input.op==='supervisorAccess')return json(access);
  if(!access.manage&&!access.supervise)return reject(json);
  if(['supervisorAccountState','supervisorAccountAction'].includes(input.op)){
    const {uid,number}=input;
    if(uid!==undefined?(typeof uid!=='string'||!uid||uid.length>128):typeof number!=='string'||!(pi?/^\d{1,15}$/:/^\d{3,15}$/).test(number))return invalid(json);
    const publicId=pi?piDisplayNumber('n.uid'):'n.number';
    const person=await q(`SELECT n.uid,n.number,${publicId} AS displayNumber,p.name, f.event_id AS freezeId,f.expires,(SELECT actor FROM supervisor_event WHERE id=f.event_id) AS freezer,
      EXISTS(SELECT 1 FROM case_action c WHERE c.target=n.uid AND c.action='suspend' AND c.lifted_by IS NULL) AS reportSuspended
      FROM public_numbers n LEFT JOIN short_profile p ON p.uid=n.uid LEFT JOIN account_freeze f
      ON f.target=n.uid AND (f.expires IS NULL OR f.expires>unixepoch())
      WHERE ${uid===undefined?publicId+'=?':'n.uid=?'} ${pi?'AND n.cost=0':''} ORDER BY n.cost,n.number LIMIT 1`,uid??number).first();
    if(!person)return json({error:'الحساب غير موجود'},404);
    const accountOwner=await isAppOwner(q,person.uid,owner);
    const protectedSupervisor=!access.manage&&await roomRemovalProtected(q,person.uid,owner);
    const canAct=!accountOwner&&!protectedSupervisor&&person.uid!==actor&&(access.manage||!person.freezeId||person.freezer===actor);
    delete person.freezer;
    if(input.op==='supervisorAccountState'){
      const {displayNumber,...profile}=person;
      return json({person:{...profile,number:displayNumber},canAct,canRemoveProfilePhoto:access.manage});
    }
    if(!canAct)return reject(json);
    const {action,token,hours}=input;
    const reason=reasonOf(input),freeze=action==='accountFreeze';
    if(uid===undefined||!validToken(token)||!reason||reason.length>400||
      (freeze?![24,168,720,null].includes(hours):action!=='accountThaw'))return invalid(json);
    const duration=freeze?(hours??0):0;
    await q(`INSERT INTO supervisor_event(actor,token,action,target,reason,expires)
      SELECT ?,?,?,n.uid,?,CASE WHEN ?>0 THEN unixepoch()+?*3600 END FROM public_numbers n
      WHERE n.number=? AND n.uid=? AND n.uid<>? AND n.uid<>coalesce(?,char(0))
        AND NOT EXISTS(SELECT 1 FROM clipi_app_owner o WHERE o.uid=n.uid)
        AND (${ownerGate} OR (${roleGate} AND NOT EXISTS(SELECT 1 FROM platform_supervisor s WHERE s.uid=n.uid)))
        AND (NOT EXISTS(SELECT 1 FROM account_freeze f JOIN supervisor_event e ON e.id=f.event_id
          WHERE f.target=n.uid AND (f.expires IS NULL OR f.expires>unixepoch()) AND e.actor<>?) OR ${ownerGate})
        AND (?='accountFreeze' OR EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=n.uid))
      ON CONFLICT(actor,token) DO NOTHING`,actor,token,action,reason,duration,duration,person.number,uid,actor,owner??null,actor,owner??null,actor,actor,actor,actor,owner??null,actor,action).run();
    const event=await q('SELECT id FROM supervisor_event WHERE actor=? AND token=? AND target=? AND action=? AND reason=? AND COALESCE(expires-created,0)=?',
      actor,token,uid,action,reason,duration*3600).first();
    return event?json({ok:true,eventId:event.id}):conflict(json);
  }
  if(input.op==='supervisorQueue'){
    const cases=await q(`SELECT c.id,c.kind,c.detail,c.created,e.target,e.clip,e.excerpt,e.media,
      EXISTS(SELECT 1 FROM case_action a WHERE a.case_id=c.id AND a.action='hide') AS hidden,
      (SELECT body FROM support_reply r WHERE r.case_id=c.id) AS reply
      FROM support_case c LEFT JOIN case_evidence e ON e.case_id=c.id
      WHERE c.state='open' AND c.kind IN ${abuseKinds} ORDER BY c.created DESC,c.id LIMIT 100`).all();
    return json({cases:cases.results});
  }
  if(input.op==='supervisorDecision'){
    if(!validToken(input.token)||typeof input.id!=='string')return invalid(json);
    const action=input.action,reason=reasonOf(input);
    if(!['reply','hide','limitComment','limitLive'].includes(action)||!reason||reason.length>800)return invalid(json);
    const limited=['limitComment','limitLive'].includes(action);
    if(limited&&![1,6,24].includes(input.hours))return invalid(json);
    const predicate=action==='reply'?'NOT EXISTS(SELECT 1 FROM support_reply WHERE case_id=subject.case_id)':
      action==='hide'?"kind IN ('video','comment') AND clip IS NOT NULL AND NOT EXISTS(SELECT 1 FROM case_action WHERE case_id=subject.case_id AND action='hide')":"1";
    const targetCheck=action==='reply'?'1':safeTarget;
    const result=await q(`WITH subject AS (SELECT c.id AS case_id,c.kind,coalesce(e.target,c.uid) AS target,e.target AS verified,e.clip,? AS actor
      FROM support_case c LEFT JOIN case_evidence e ON e.case_id=c.id WHERE c.id=? AND c.state='open' AND c.kind IN ${abuseKinds})
      INSERT OR IGNORE INTO supervisor_event(actor,token,action,target,reason,case_id,expires)
      SELECT actor,?,?,target,?,case_id,CASE WHEN ?>0 THEN unixepoch()+?*3600 END FROM subject
      WHERE (${ownerGate} OR ${roleGate}) AND ${targetCheck} AND ${predicate} AND (?='reply' OR verified IS NOT NULL)`,
      actor,input.id,input.token,action,reason,limited?input.hours:0,limited?input.hours:0,actor,owner??null,actor,actor,...(action==='reply'?[]:[owner??null]),action).run();
    if(!result.meta.changes&&!await q('SELECT 1 FROM supervisor_event WHERE actor=? AND token=? AND action=? AND reason=? AND case_id=? AND coalesce(expires-created,0)=?',actor,input.token,action,reason,input.id,limited?input.hours*3600:0).first())return conflict(json);
    return json({ok:true});
  }
  if(!access.manage)return reject(json);
  if(input.op==='supervisorResolve'){
    if(!['restore','uphold'].includes(input.action)||!validToken(input.token)||typeof input.id!=='string')return invalid(json);
    const change=await q(`INSERT OR IGNORE INTO supervisor_event(actor,token,action,target,reason,case_id)
      SELECT ?,?,?,a.target,'',a.case_id FROM case_action a JOIN support_case c ON c.id=a.case_id
      WHERE a.case_id=? AND a.action='hide' AND a.lifted_by IS NULL AND c.state='open' AND ${ownerGate}
      AND EXISTS(SELECT 1 FROM supervisor_event e WHERE e.case_id=c.id AND e.action='hide')`,
      actor,input.token,input.action,input.id,actor,owner??null,actor).run();
    if(!change.meta.changes&&!await q('SELECT 1 FROM supervisor_event WHERE actor=? AND token=? AND action=? AND case_id=?',actor,input.token,input.action,input.id).first())return conflict(json);
    return json({ok:true});
  }
  if(input.op==='supervisorRoster'){
    const roster=await q(`SELECT s.uid,${numberFor} AS number,p.name,p.avatar FROM platform_supervisor s LEFT JOIN short_profile p ON p.uid=s.uid ORDER BY s.assigned_at DESC,s.uid`).all();
    const before=input.before??Number.MAX_SAFE_INTEGER;
    if(!Number.isSafeInteger(before)||before<1)return invalid(json);
    const log=await q('SELECT e.*,a.name AS actorName,p.name AS targetName,(SELECT number FROM public_numbers WHERE uid=e.actor AND cost=0) AS actorNumber,(SELECT number FROM public_numbers WHERE uid=e.target AND cost=0) AS targetNumber FROM supervisor_event e LEFT JOIN short_profile a ON a.uid=e.actor LEFT JOIN short_profile p ON p.uid=e.target WHERE e.id<? ORDER BY e.id DESC LIMIT 51',before).all();
    const events=log.results.slice(0,50);
    if(input.before==null&&events.length)await q('INSERT INTO supervisor_notice_seen VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET last_id=max(last_id,excluded.last_id)',actor,events[0].id).run();
    const pending=await q(`SELECT c.id,c.kind,c.detail,e.excerpt,e.clip,a.reason FROM support_case c JOIN case_evidence e ON e.case_id=c.id
      JOIN supervisor_event a ON a.case_id=c.id AND a.action='hide' JOIN case_action h ON h.case_id=c.id AND h.action='hide'
      WHERE c.state='open' AND h.lifted_by IS NULL ORDER BY a.id LIMIT 100`).all();
    return json({pending:pending.results,people:roster.results,events,next:log.results.length>50?events.at(-1).id:null});
  }
  if(!['supervisorLookup','supervisorSet'].includes(input.op)||typeof input.number!=='string'||!/^\d{3,15}$/.test(input.number))return invalid(json);
  const person=await q('SELECT n.number,n.uid,p.name,p.avatar,EXISTS(SELECT 1 FROM platform_supervisor s WHERE s.uid=n.uid) AS assigned FROM public_numbers n LEFT JOIN short_profile p ON p.uid=n.uid WHERE n.number=?',input.number).first();
  if(!person)return json({error:'الحساب غير موجود'},404);
  person.owner=await isAppOwner(q,person.uid,owner);
  if(input.op==='supervisorLookup')return json(person);
  if(person.owner||input.uid!==person.uid||!validToken(input.token)||typeof input.enabled!=='boolean')return invalid(json);
  const action=input.enabled?'assign':'revoke';
  const changed=await q(`INSERT OR IGNORE INTO supervisor_event(actor,token,action,target,reason)
    SELECT ?,?,?,n.uid,'' FROM public_numbers n WHERE n.uid=? AND n.number=? AND n.uid<>coalesce(?,char(0)) AND NOT EXISTS(SELECT 1 FROM clipi_app_owner o WHERE o.uid=n.uid)
    AND ${ownerGate} AND EXISTS(SELECT 1 FROM platform_supervisor s WHERE s.uid=n.uid)=?`,
    actor,input.token,action,person.uid,input.number,owner??null,actor,owner??null,actor,Number(!input.enabled)).run();
  if(!changed.meta.changes&&!await q('SELECT 1 FROM supervisor_event WHERE actor=? AND token=? AND action=? AND target=?',actor,input.token,action,person.uid).first())return conflict(json);
  return json({ok:true});
}
export async function superviseLive(q,actor,owner,room,input,json,disconnect){
  const reason=reasonOf(input);
  if(!validToken(input.token)||!['mute','eject'].includes(input.action)||typeof input.uid!=='string'||!reason||reason.length>400)return invalid(json);
  if(!await q('SELECT 1 FROM platform_supervisor WHERE uid=?',actor).first())return reject(json);
  if(await roomRemovalProtected(q,input.uid,owner))return json({error:protectedRoomParticipant},403);
  const saved=await q(`INSERT OR IGNORE INTO supervisor_event(actor,token,action,target,reason,room,visit)
    SELECT ?,?,?,m.uid,?,m.room,m.visit FROM room_member m WHERE m.room=? AND m.uid=? AND m.uid<>? AND NOT ${roomRemovalProtectedSql('m.uid')}
    AND m.seen>=unixepoch()-90 AND m.banned=0 AND ${roleGate}
    AND EXISTS(SELECT 1 FROM room_member a WHERE a.room=m.room AND a.uid=? AND a.visit=? AND a.seen>=unixepoch()-90 AND a.banned=0)`,
    actor,input.token,input.action,reason,room,input.uid,actor,owner??null,actor,actor,input.session).run();
  if(!saved.meta.changes&&!await q('SELECT 1 FROM supervisor_event WHERE actor=? AND token=? AND action=? AND target=? AND room=? AND reason=?',actor,input.token,input.action,input.uid,room,reason).first())return conflict(json);
  const stillAffected=await q("SELECT 1 FROM room_member m JOIN supervisor_event e ON e.target=m.uid AND e.room=m.room WHERE e.actor=? AND e.token=? AND ((e.action='mute' AND m.visit=e.visit AND m.muted=1) OR (e.action='eject' AND m.visit=''))",actor,input.token).first();
  if(stillAffected&&!await roomRemovalProtected(q,input.uid,owner))await disconnect(input.uid);
  return json({ok:true});
}

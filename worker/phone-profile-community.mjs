import {piDisplayNumber} from './pi-number-store.mjs';

export const profileCommunitySchema=[
  `CREATE TABLE IF NOT EXISTS phone_profile_details(
    uid TEXT PRIMARY KEY, bio TEXT NOT NULL DEFAULT '', badges TEXT NOT NULL DEFAULT '[]')`,
  `CREATE TABLE IF NOT EXISTS phone_profile_checkin(
    uid TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY(uid,day))`,
  `CREATE TABLE IF NOT EXISTS phone_family(
    id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    notice TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL DEFAULT(unixepoch()))`,
  `CREATE TABLE IF NOT EXISTS phone_family_member(
    uid TEXT PRIMARY KEY, family TEXT NOT NULL REFERENCES phone_family(id),
    joined INTEGER NOT NULL DEFAULT(unixepoch()))`,
  'CREATE INDEX IF NOT EXISTS phone_family_roster ON phone_family_member(family)',
  `CREATE TRIGGER IF NOT EXISTS phone_family_owner_join AFTER INSERT ON phone_family BEGIN
    INSERT INTO phone_family_member(uid,family) VALUES(NEW.owner,NEW.id); END`,
  `CREATE TABLE IF NOT EXISTS phone_family_request(
    id TEXT PRIMARY KEY, family TEXT NOT NULL REFERENCES phone_family(id), uid TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
    created INTEGER NOT NULL DEFAULT(unixepoch()), UNIQUE(family,uid))`,
  'CREATE INDEX IF NOT EXISTS phone_family_request_queue ON phone_family_request(family,status,created,id)',
  `CREATE TRIGGER IF NOT EXISTS phone_family_accept_request AFTER UPDATE OF status ON phone_family_request
    WHEN OLD.status='pending' AND NEW.status='accepted' BEGIN
      INSERT INTO phone_family_member(uid,family) VALUES(NEW.uid,NEW.family);
    END`,
  `CREATE TRIGGER IF NOT EXISTS phone_family_clear_pending AFTER INSERT ON phone_family_member BEGIN
    DELETE FROM phone_family_request WHERE uid=NEW.uid AND status='pending';
  END`,
  `CREATE TABLE IF NOT EXISTS phone_moment(
    id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, nonce TEXT NOT NULL,
    body TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()), UNIQUE(uid,nonce))`,
  'CREATE INDEX IF NOT EXISTS phone_moment_by_author ON phone_moment(uid,id DESC)',
  `CREATE TABLE IF NOT EXISTS phone_moment_like(
    moment INTEGER NOT NULL REFERENCES phone_moment(id) ON DELETE CASCADE,
    uid TEXT NOT NULL, PRIMARY KEY(moment,uid))`,
];

const familyMemberLimit=50;
const validUid=value=>typeof value==='string'&&/^[A-Za-z0-9_:-]{1,128}$/.test(value);
const validNonce=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/i.test(value);
const dayFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'});
const blocked=(peer='m.uid')=>`EXISTS(SELECT 1 FROM direct_block b WHERE b.blocked=1 AND
  ((b.uid=?1 AND b.peer=${peer}) OR (b.peer=?1 AND b.uid=${peer})))`;

async function readProfile(q,owner,piNumbers){
  const profile=await q(`SELECT p.bio,p.badges,
    (SELECT COUNT(*) FROM phone_profile_checkin WHERE uid=?1) AS checkins,
    (SELECT COUNT(*) FROM phone_moment WHERE uid=?1) AS moments,
    (SELECT COUNT(*) FROM phone_family_member WHERE uid=?1) AS familyMember,
    (SELECT COUNT(*) FROM clipi_agency_member WHERE uid=?1) AS agencyMember,
    (SELECT COALESCE(SUM(g.cost),0) FROM paid_room_gift g WHERE g.host=?1 AND ${piNumbers?"COALESCE(g.wallet_scope,'pi')='pi'":"g.wallet_scope='phone'"}) AS gifts,
    (SELECT COUNT(DISTINCT s.room) FROM agency_broadcast_sample s WHERE s.uid=?1 AND s.host=1 AND s.observed IS NOT NULL) AS broadcasts
    FROM (SELECT 1) LEFT JOIN phone_profile_details p ON p.uid=?1`,owner).first();
  const badges=[
    {id:'first-moment',group:'achievement',earned:profile.moments>0},
    {id:'first-broadcast',group:'achievement',earned:profile.broadcasts>0},
    {id:'checkin-week',group:'honor',earned:profile.checkins>=7},
    {id:'agency-host',group:'honor',earned:profile.agencyMember>0},
    {id:'first-gift',group:'gift',earned:profile.gifts>0},
    {id:'gifts-1000',group:'gift',earned:profile.gifts>=1000},
  ];
  const {results:games}=await q(`SELECT kind,COUNT(*) AS played,SUM(won) AS wins
    FROM game_results WHERE uid=? GROUP BY kind ORDER BY kind`,owner).all();
  const earned=new Set(badges.filter(item=>item.earned).map(item=>item.id));
  return {bio:profile.bio??'',badges,featured:JSON.parse(profile.badges??'[]').filter(id=>earned.has(id)),
    checkins:profile.checkins,gifts:profile.gifts,broadcasts:profile.broadcasts,games};
}

async function readFamily(q,uid,now,piNumbers){
  const displayNumber=piNumbers?piDisplayNumber('r.uid'):`COALESCE((SELECT number FROM selected_number WHERE uid=r.uid),
    (SELECT number FROM public_numbers WHERE uid=r.uid AND cost=0))`;
  const family=await q(`SELECT f.id,f.name,f.notice,f.owner,f.created,
    (SELECT COUNT(*) FROM phone_family_member WHERE family=f.id) AS memberCount
    FROM phone_family_member m JOIN phone_family f ON f.id=m.family WHERE m.uid=?`,uid).first();
  if(family){
    const day=dayFormatter.format(now);
    const canEdit=family.owner===uid;
    const [{results:members},activity,requests]=await Promise.all([
      q('SELECT uid FROM phone_family_member WHERE family=? ORDER BY joined',family.id).all(),
      q(`SELECT COUNT(*) AS checkedIn FROM phone_family_member m
        JOIN phone_profile_checkin c ON c.uid=m.uid AND c.day=? WHERE m.family=?`,day,family.id).first(),
      canEdit?q(`SELECT r.id,p.name,${displayNumber} AS number
        FROM phone_family_request r LEFT JOIN short_profile p ON p.uid=r.uid
        WHERE r.family=? AND r.status='pending' ORDER BY r.created,r.id LIMIT 50`,family.id).all():null,
    ]);
    return {memberLimit:familyMemberLimit,family:{...family,canEdit,members:members.map(row=>row.uid),
      checkedIn:activity.checkedIn,...(canEdit?{requests:requests.results}:{})}};

  }
  const {results:families}=await q(`SELECT f.id,f.name,r.status AS requestStatus,
    (SELECT COUNT(*) FROM phone_family_member WHERE family=f.id) AS memberCount
    FROM phone_family f LEFT JOIN phone_family_request r ON r.family=f.id AND r.uid=? AND r.status<>'accepted'
    ORDER BY COALESCE(r.status='pending',0) DESC,COALESCE(r.status='rejected',0) DESC,f.created DESC,f.id LIMIT 50`,uid).all();
  return {memberLimit:familyMemberLimit,family:null,families};
}

export async function phoneProfileCommunity(q,uid,input,json,now=Date.now(),piNumbers=false){
  const fail=(error,status=400)=>json({error},status);
  switch(input.action){
    case 'profile':{
      const owner=input.owner??uid;
      if(!validUid(owner))return fail('الحساب غير صالح');
      if(await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',owner).first())return fail('الحساب غير موجود',404);
      if(owner!==uid&&await q(`SELECT 1 WHERE ${blocked('?2')}`,uid,owner).first())return fail('الملف غير متاح',404);
      return json(await readProfile(q,owner,piNumbers));
    }
    case 'bio':{
      if(typeof input.bio!=='string'||input.bio.length>350)return fail('النبذة أطول من الحد المسموح');
      await q(`INSERT INTO phone_profile_details(uid,bio) VALUES(?,?)
        ON CONFLICT(uid) DO UPDATE SET bio=excluded.bio`,uid,input.bio.trim()).run();
      return json(await readProfile(q,uid,piNumbers));
    }
    case 'badges':{
      const {featured}=input;
      const {badges}=await readProfile(q,uid,piNumbers);
      if(!Array.isArray(featured)||featured.length>3||new Set(featured).size!==featured.length||
        featured.some(id=>!badges.some(badge=>badge.earned&&badge.id===id)))return fail('اختر حتى ثلاث شارات مكتسبة');
      await q(`INSERT INTO phone_profile_details(uid,badges) VALUES(?,?)
        ON CONFLICT(uid) DO UPDATE SET badges=excluded.badges`,uid,JSON.stringify(featured)).run();
      return json(await readProfile(q,uid,piNumbers));
    }
    case 'daily':case 'checkin':{
      const day=dayFormatter.format(now);
      if(input.action==='checkin')await q('INSERT OR IGNORE INTO phone_profile_checkin(uid,day) VALUES(?,?)',uid,day).run();
      const row=await q(`SELECT COUNT(*) AS total,MAX(CASE WHEN day=? THEN 1 ELSE 0 END) AS claimed
        FROM phone_profile_checkin WHERE uid=?`,day,uid).first();
      return json({day,total:row.total,claimed:row.claimed===1});
    }
    case 'family':return json(await readFamily(q,uid,now,piNumbers));
    case 'familyCreate':{
      const name=typeof input.name==='string'?input.name.trim():'';
      if(!validNonce(input.nonce)||name.length<2||name.length>45)return fail('أدخل اسم عائلة صالحًا');
      await q(`INSERT INTO phone_family(id,owner,name) SELECT ?,?,?
        WHERE NOT EXISTS(SELECT 1 FROM phone_family_member WHERE uid=?)
        ON CONFLICT DO NOTHING`,input.nonce,uid,name,uid).run();
      const data=await readFamily(q,uid,now,piNumbers);
      return data.family?json(data):fail('تعذّر إنشاء العائلة',409);
    }
    case 'familyJoin':{
      if(!validNonce(input.id))return fail('العائلة غير صالحة');
      await q(`INSERT INTO phone_family_request(id,family,uid)
        SELECT ?,f.id,? FROM phone_family f WHERE f.id=?
        AND NOT EXISTS(SELECT 1 FROM phone_family_member WHERE uid=?)
        AND (SELECT COUNT(*) FROM phone_family_member WHERE family=f.id)<?
        ON CONFLICT(family,uid) DO UPDATE SET id=excluded.id,status='pending',created=excluded.created
        WHERE phone_family_request.status='accepted'`,crypto.randomUUID(),uid,input.id,uid,familyMemberLimit).run();
      const data=await readFamily(q,uid,now,piNumbers);
      if(data.family)return data.family.id===input.id?json(data):fail('أنت عضو في عائلة أخرى',409);
      if(await q("SELECT 1 FROM phone_family_request WHERE family=? AND uid=? AND status<>'accepted'",input.id,uid).first())
        return json(data);
      return await q('SELECT 1 FROM phone_family WHERE id=?',input.id).first()
        ?fail('العائلة ممتلئة',409):fail('العائلة غير صالحة',404);
    }
    case 'familyDecision':{
      const {id,decision}=input;
      if(!validNonce(id)||!['accepted','rejected'].includes(decision))return fail('طلب غير صالح');
      const request=await q(`SELECT r.status,f.owner FROM phone_family_request r JOIN phone_family f ON f.id=r.family
        WHERE r.id=?`,id).first();
      if(!request||request.owner!==uid)return fail('غير مصرح',403);
      if(request.status===decision)return json(await readFamily(q,uid,now,piNumbers));
      if(request.status!=='pending')return fail('تمت معالجة طلب الانضمام',409);
      const updated=await q(`UPDATE phone_family_request SET status=? WHERE id=? AND status='pending'
        AND EXISTS(SELECT 1 FROM phone_family WHERE id=family AND owner=?)
        AND (?='rejected' OR (
          NOT EXISTS(SELECT 1 FROM phone_family_member m WHERE m.uid=phone_family_request.uid)
          AND (SELECT COUNT(*) FROM phone_family_member m WHERE m.family=phone_family_request.family)<?
        ))`,decision,id,uid,decision,familyMemberLimit).run();
      if(!updated.meta.changes){
        const latest=await q('SELECT status FROM phone_family_request WHERE id=?',id).first();
        if(latest?.status!==decision)return fail(latest?.status==='pending'?'العائلة ممتلئة':'تمت معالجة طلب الانضمام',409);
      }
      return json(await readFamily(q,uid,now,piNumbers));
    }
    case 'familyLeave':
      await q(`DELETE FROM phone_family_member WHERE uid=? AND NOT EXISTS(
        SELECT 1 FROM phone_family WHERE id=family AND owner=?)`,uid,uid).run();
      return json(await readFamily(q,uid,now,piNumbers));
    case 'familyNotice':{
      if(typeof input.notice!=='string'||input.notice.length>350)return fail('الإعلان أطول من الحد المسموح');
      const written=await q('UPDATE phone_family SET notice=? WHERE owner=?',input.notice.trim(),uid).run();
      return written.meta.changes?json(await readFamily(q,uid,now,piNumbers)):fail('غير مصرح',403);
    }
    case 'moments':{
      const owner=input.owner??null;
      const before=input.before??Number.MAX_SAFE_INTEGER;
      if((owner!==null&&!validUid(owner))||!Number.isSafeInteger(before)||before<1)return fail('طلب غير صالح');
      const {results}=await q(`SELECT m.id,m.uid,m.body,m.created,p.name,p.avatar,
        (SELECT COUNT(*) FROM phone_moment_like WHERE moment=m.id) AS likes,
        EXISTS(SELECT 1 FROM phone_moment_like WHERE moment=m.id AND uid=?1) AS liked
        FROM phone_moment m LEFT JOIN short_profile p ON p.uid=m.uid
        WHERE m.id<?2 AND (?3 IS NULL OR m.uid=?3) AND NOT ${blocked()}
        AND (NOT ?4 OR m.uid=?1 OR EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=?1 AND owner=m.uid))
        ORDER BY m.id DESC LIMIT 21`,uid,before,owner,Number(input.following===true)).all();
      const rows=results.slice(0,20);
      return json({rows,next:results.length>20?rows.at(-1).id:null});
    }
    case 'momentPost':{
      const body=typeof input.body==='string'?input.body.trim():'';
      if(!body||body.length>500||!validNonce(input.nonce))return fail('اكتب لحظة من حرف إلى 500 حرف');
      await q('INSERT OR IGNORE INTO phone_moment(uid,nonce,body) VALUES(?,?,?)',uid,input.nonce,body).run();
      return json({saved:true});
    }
    case 'momentDelete':case 'momentLike':{
      if(!Number.isSafeInteger(input.id)||input.id<1)return fail('اللحظة غير صالحة');
      if(input.action==='momentDelete'){
        await q('DELETE FROM phone_moment WHERE uid=? AND id=?',uid,input.id).run();
      }else{
        if(typeof input.on!=='boolean')return fail('طلب غير صالح');
        if(input.on)await q(`INSERT OR IGNORE INTO phone_moment_like(moment,uid)
          SELECT m.id,?1 FROM phone_moment m WHERE m.id=?2 AND NOT ${blocked()}`,uid,input.id).run();
        else await q('DELETE FROM phone_moment_like WHERE uid=? AND moment=?',uid,input.id).run();
      }
      return json({saved:true});
    }
    default:return fail('طلب غير معروف');
  }
}

import {reservePhoneHostWelcome} from './phone-host-activity.mjs';
export const agencyMembershipSchema = [
  `CREATE TABLE IF NOT EXISTS clipi_agency_join(
    id INTEGER PRIMARY KEY, applicant TEXT NOT NULL, agency INTEGER NOT NULL, name TEXT NOT NULL,
    nonce TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','closed')),
    UNIQUE(applicant,nonce))`,
  "CREATE UNIQUE INDEX IF NOT EXISTS clipi_agency_join_pending ON clipi_agency_join(applicant) WHERE status='pending'",
  'CREATE INDEX IF NOT EXISTS clipi_agency_join_inbox ON clipi_agency_join(agency,status,id)',
  `CREATE TRIGGER IF NOT EXISTS apply_approved_agency_join AFTER UPDATE OF status ON clipi_agency_join
    WHEN OLD.status='pending' AND NEW.status='approved' BEGIN
      INSERT INTO clipi_agency_member(uid,agency) VALUES(NEW.applicant,NEW.agency);
    END`,
  `CREATE TRIGGER IF NOT EXISTS close_deleted_agency_joins AFTER DELETE ON clipi_agency
    BEGIN UPDATE clipi_agency_join SET status='closed' WHERE agency=OLD.id AND status='pending'; END`,
  `CREATE TRIGGER IF NOT EXISTS close_other_agency_joins AFTER INSERT ON clipi_agency_member
    BEGIN UPDATE clipi_agency_join SET status='closed' WHERE applicant=NEW.uid AND status='pending'; END`
];

export const myAgency = (q,uid) => q(`SELECT a.id,a.name,a.area,a.agent,a.audio,a.live
  FROM clipi_agency_member m JOIN clipi_agency a ON a.id=m.agency WHERE m.uid=?`,uid).first();
export const agencyJoinOperations = ['agencyMembership','agencyJoinRequest','agencyJoinDecision'];
const validId = id => Number.isSafeInteger(id) && id>0;

export async function agencyMembership(q,uid,input,json,pi=false,financeEnabled=false,batch=null){
  const fail=(error,status=400)=>json({error},status);
  if(input.op==='agencyMembership'){
    const [membership,managed,inbox,application,directory]=await Promise.all([
      myAgency(q,uid),
      q('SELECT id,name,area FROM clipi_agency WHERE agent=? ORDER BY name',uid).all(),
      q(`SELECT r.id,r.name,r.agency,COALESCE(NULLIF(p.name,''),'') AS applicantName,
        (SELECT number FROM public_numbers WHERE uid=r.applicant AND cost=0) AS number
        FROM clipi_agency_join r JOIN clipi_agency a ON a.id=r.agency
        LEFT JOIN short_profile p ON p.uid=r.applicant
        WHERE a.agent=? AND r.status='pending' ORDER BY r.id LIMIT 100`,uid).all(),
      q('SELECT id,agency,name,status FROM clipi_agency_join WHERE applicant=? ORDER BY id DESC LIMIT 1',uid).first(),
      q("SELECT id,name,area FROM clipi_agency WHERE agent<>? AND (? OR agent NOT GLOB 'pi:*') ORDER BY name,id",uid,Number(pi)).all()
    ]);
    return json({membership:membership?{id:membership.id,name:membership.name,area:membership.area}:null,
      managed:managed.results,inbox:inbox.results,application:application??null,
      agencies:membership||application?.status==='pending'?[]:directory.results});
  }
  if(input.op==='agencyJoinRequest'){
    const {agencyId,nonce}=input;
    if(!validId(agencyId)||typeof nonce!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nonce))
      return fail('طلب الانضمام غير صالح.');
    const key=nonce.toLowerCase();
    await q(`INSERT INTO clipi_agency_join(applicant,agency,name,nonce)
      SELECT ?,a.id,a.name,? FROM clipi_agency a WHERE a.id=? AND a.agent<>? AND (? OR a.agent NOT GLOB 'pi:*')
      AND NOT EXISTS(SELECT 1 FROM clipi_agency_member WHERE uid=?) ON CONFLICT DO NOTHING`,
      uid,key,agencyId,uid,Number(pi),uid).run();
    const receipt=await q('SELECT id,agency,status FROM clipi_agency_join WHERE applicant=? AND nonce=?',uid,key).first();
    return receipt?.agency===agencyId?json({request:receipt}):fail('تعذّر إرسال الطلب. تأكّد من الوكالة وطلباتك الحالية.',409);
  }
  if(input.op!=='agencyJoinDecision')return fail('طلب غير معروف');
  const {requestId,decision}=input;
  if(!validId(requestId)||!['approved','rejected'].includes(decision))return fail('قرار الطلب غير صالح.');
  const update=q(`UPDATE clipi_agency_join SET status=?
    WHERE id=? AND status='pending'
    AND EXISTS(SELECT 1 FROM clipi_agency a WHERE a.id=agency AND a.agent=? AND a.agent<>applicant)
    AND (?='rejected' OR NOT EXISTS(SELECT 1 FROM clipi_agency_member m WHERE m.uid=applicant))`,
    decision,requestId,uid,decision);
  let changed;
  if(!pi&&financeEnabled===true&&decision==='approved'){
    // D1 batch is atomic; eligibility marker cannot exist without the approval.
    if(typeof batch!=='function')return fail('تعذّر اعتماد المضيف الآن، حاول مجددًا.',503);
    [,changed]=await batch([reservePhoneHostWelcome(q,uid,requestId),update]);
  }else changed=await update.run();
  if(changed.meta.changes)return json({status:decision});
  const prior=await q(`SELECT r.status FROM clipi_agency_join r JOIN clipi_agency a ON a.id=r.agency
    WHERE r.id=? AND a.agent=?`,requestId,uid).first();
  return prior?.status===decision?json({status:decision}):fail('الطلب غير متاح لاتخاذ قرار.',prior?409:404);
}

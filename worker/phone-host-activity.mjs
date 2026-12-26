const period=30, maxGap=50;
const policy='android-2026-12-v2';
const limits={audio:5*3600,audioDays:5,video:2*3600,videoDays:2};
const phoneUid=uid=>typeof uid==='string'&&uid.length>0&&uid.length<=128&&!uid.startsWith('pi:');
export const phoneHostActivitySchema=[
  `CREATE TABLE IF NOT EXISTS android_host_activity_sample(
    uid TEXT NOT NULL, slot INTEGER NOT NULL, agency INTEGER NOT NULL,
    room TEXT NOT NULL, visit TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('audio','video')),
    owner INTEGER NOT NULL CHECK(owner IN (0,1)), observed INTEGER, participant TEXT, track TEXT,
    PRIMARY KEY(uid,slot))`,
  `CREATE TABLE IF NOT EXISTS android_host_welcome(uid TEXT PRIMARY KEY, approval INTEGER NOT NULL,
    agency INTEGER NOT NULL, request INTEGER NOT NULL UNIQUE)`,
  'CREATE TABLE IF NOT EXISTS android_host_welcome_excluded(uid TEXT PRIMARY KEY)',
  // Existing members and previous approvals lack a verifiable original approval time.
  `INSERT OR IGNORE INTO android_host_welcome_excluded(uid)
    SELECT uid FROM clipi_agency_member WHERE uid NOT GLOB 'pi:*' AND uid NOT IN (SELECT uid FROM android_host_welcome)
    UNION SELECT applicant FROM clipi_agency_join WHERE status='approved' AND applicant NOT GLOB 'pi:*'
      AND applicant NOT IN (SELECT uid FROM android_host_welcome)`,
  // No unconditional enrollment trigger: the approval route supplies the server feature flag.
  'DROP TRIGGER IF EXISTS android_host_first_approval'
];

// Used only inside the same D1 transaction as a verified agency-agent approval.
export function reservePhoneHostWelcome(q,agent,request){
  return q(`INSERT OR IGNORE INTO android_host_welcome(uid,approval,agency,request)
    SELECT j.applicant,unixepoch(),j.agency,j.id FROM clipi_agency_join j
    JOIN clipi_agency a ON a.id=j.agency
    WHERE j.id=? AND j.status='pending' AND a.agent=? AND a.agent<>j.applicant
      AND j.applicant NOT GLOB 'pi:*' AND a.agent NOT GLOB 'pi:*'
      AND NOT EXISTS(SELECT 1 FROM clipi_agency_member m WHERE m.uid=j.applicant)
      AND NOT EXISTS(SELECT 1 FROM android_host_welcome_excluded e WHERE e.uid=j.applicant)
      AND NOT EXISTS(SELECT 1 FROM clipi_agency_join prior WHERE prior.applicant=j.applicant AND prior.status='approved')
    `,request,agent);
}

// Audio: actual seated unmuted mic (host main mic seat 0 or any approved seat 1–9).
// Video: own broadcast, active camera. A listener/guest or a room owner's off-stage seat never qualifies.
const qualifyingSeat=`((?='audio' AND m.muted=0 AND (m.seat BETWEEN 1 AND 9 OR (?=1 AND m.seat=0)))
  OR (?='video' AND ?=1 AND m.seat>=0))`;
export async function recordPhoneHostActivity(q,{uid,room,visit,kind,host,readParticipant,now=()=>Math.floor(Date.now()/1000)}){
  if(!phoneUid(uid)||!['audio','video'].includes(kind)||(kind==='video'&&!host)||typeof readParticipant!=='function')return;
  const start=now(),slot=Math.floor(start/period),owner=Number(Boolean(host));
  const claim=await q(`INSERT INTO android_host_activity_sample(uid,slot,agency,room,visit,kind,owner)
    SELECT ?,?,COALESCE(a.agency,0),?,?,?,? FROM room_member m
      LEFT JOIN clipi_agency_member a ON a.uid=m.uid
    WHERE m.room=? AND m.visit=? AND m.uid=? AND m.banned=0 AND m.seen>=?
      AND ${qualifyingSeat}
    ON CONFLICT(uid,slot) DO NOTHING`,
    uid,slot,room,visit,kind,owner,room,visit,uid,start-90,kind,owner,kind,owner).run();
  if(!claim.meta.changes)return;
  const peer=await readParticipant();
  if(peer?.identity!==uid||typeof peer.sid!=='string'||!peer.sid||!['ACTIVE',2].includes(peer.state))return;
  const [source,numeric]=kind==='audio'?['MICROPHONE',2]:['CAMERA',1];
  const track=Array.isArray(peer.tracks)?peer.tracks.find(t=>[source,numeric].includes(t.source)&&t.muted!==true&&typeof t.sid==='string'&&t.sid):null;
  const observed=now();
  if(!track||observed<start||observed-start>5)return;
  await q(`UPDATE android_host_activity_sample SET observed=?,participant=?,track=?
    WHERE uid=? AND slot=? AND COALESCE((SELECT agency FROM clipi_agency_member WHERE uid=?),0)=agency
    AND EXISTS(SELECT 1 FROM room_member m WHERE m.uid=? AND m.room=? AND m.visit=? AND m.banned=0 AND m.seen>=?
      AND ${qualifyingSeat})`,
    observed,peer.sid,track.sid,uid,slot,uid,uid,room,visit,observed-90,kind,owner,kind,owner).run();
}

export function monthBounds(month){
  const start=Date.parse(month+'-01T00:00:00Z')/1000;
  const next=new Date(start*1000); next.setUTCMonth(next.getUTCMonth()+1);
  return {start,until:next.getTime()/1000,next:next.toISOString().slice(0,7)};
}
export async function phoneHostActivity(q,uid,start,until,agency=null){
  if(!phoneUid(uid)||!Number.isFinite(start)||until<=start)return [];
  const {results}=await q(`WITH RECURSIVE bounds(start,finish) AS (SELECT ?,?),days(day) AS (
      SELECT CAST(start/86400 AS INTEGER)*86400 FROM bounds
      UNION ALL SELECT day+86400 FROM days,bounds WHERE day+86400<finish
    ), samples AS (
      SELECT * FROM android_host_activity_sample WHERE uid=? AND (? IS NULL OR agency=?) AND slot BETWEEN ? AND ?
    ), spans AS (
      SELECT a.observed AS since,b.observed AS until,b.kind,b.owner
      FROM samples a JOIN samples b ON b.slot=a.slot+1 AND b.room=a.room AND b.visit=a.visit
        AND b.kind=a.kind AND b.owner=a.owner AND b.participant=a.participant AND b.track=a.track AND b.agency=a.agency
      WHERE a.track IS NOT NULL AND b.observed>a.observed AND b.observed-a.observed<=?
    ), totals AS (
      SELECT day,kind,SUM(MIN(until,day+86400,bounds.finish)-MAX(since,day,bounds.start)) AS seconds,
        SUM((MIN(until,day+86400,bounds.finish)-MAX(since,day,bounds.start))*owner) AS ownSeconds
      FROM days JOIN spans ON since<day+86400 AND until>day CROSS JOIN bounds
      WHERE since<bounds.finish AND until>bounds.start GROUP BY day,kind
    )
    SELECT strftime('%Y-%m-%d',day,'unixepoch') AS date,kind,seconds,ownSeconds FROM totals WHERE seconds>0
    ORDER BY day DESC,kind`,start,until,uid,agency,agency,Math.floor((start-maxGap)/period),Math.floor((until+maxGap)/period),maxGap).all();
  return results;
}

function summarize(rows,kind,target){
  const days=rows.filter(d=>d.kind===kind).map(d=>({date:d.date,kind,broadcastSeconds:d.seconds,
    attendanceSeconds:d.seconds,micSeconds:kind==='audio'?d.seconds:0,cameraSeconds:kind==='video'?d.seconds:0,
    ownSeconds:d.ownSeconds,guestMicSeconds:kind==='audio'?d.seconds-d.ownSeconds:0}));
  const sum=key=>days.reduce((total,day)=>total+day[key],0);
  const broadcastSeconds=sum('broadcastSeconds');
  return {days,targetSeconds:target,broadcastSeconds,attendanceSeconds:broadcastSeconds,
    micSeconds:sum('micSeconds'),cameraSeconds:sum('cameraSeconds'),ownSeconds:sum('ownSeconds'),
    guestMicSeconds:sum('guestMicSeconds'),daysEntered:days.length,qualifyingDays:days.length,
    broadcastDays:days.length,micDays:kind==='audio'?days.length:0,remainingSeconds:Math.max(0,target-broadcastSeconds)};
}
async function verifiedGifts(q,uid,start,until){
  if(until<=start)return [];
  const {results}=await q(`SELECT strftime('%Y-%m-%d',stamp,'unixepoch') AS date,
    SUM(cost) AS diamonds FROM android_verified_room_gift WHERE recipient=? AND sender<>recipient
    AND stamp>=? AND stamp<? AND room NOT LIKE 'short/%' AND room NOT LIKE 'dm/%'
    GROUP BY date ORDER BY date DESC`,uid,start,until).all();
  return results;
}
function finance(gifts,collectionEnabled=false,earnedPoints=null,heldWelcome=false){
  return {policyVersion:policy,collectionEnabled,verified:gifts!==null,
    grossDiamonds:gifts===null?null:gifts.reduce((sum,gift)=>sum+gift.diamonds,0),
    earnedPoints,usdEstimate:earnedPoints===null?null:earnedPoints/1000,withdrawablePoints:null,
    pointsPerUsd:1000,minWithdrawalPoints:10000,settlement:'unfunded-estimate',
    welcomeAllocation:heldWelcome?'pending-policy':null};
}
async function verifiedMonthlyPoints(q,uid,start,until){
  if(until<=start)return 0;
  const row=await q('SELECT COALESCE(SUM(host_units),0) AS units FROM android_verified_gift_earnings WHERE host=? AND stamp>=? AND stamp<?',uid,start,until).first();
  return Number.isSafeInteger(row?.units)&&row.units>=0?row.units/100:null;
}
async function periodReport(q,uid,start,until,goal){
  const rows=await phoneHostActivity(q,uid,start,until), audio=summarize(rows,'audio',limits.audio),video=summarize(rows,'video',limits.video);
  const gifts=await verifiedGifts(q,uid,start,until);
  const grossDiamonds=finance(gifts).grossDiamonds;
  return {grossDiamonds,targetDiamonds:goal,audioSeconds:audio.broadcastSeconds,audioDays:audio.broadcastDays,
    videoSeconds:video.broadcastSeconds,videoDays:video.broadcastDays,targetAudioSeconds:limits.audio,targetAudioDays:limits.audioDays,
    targetVideoSeconds:limits.video,targetVideoDays:limits.videoDays,
    met:grossDiamonds>=goal&&audio.broadcastSeconds>=limits.audio&&audio.broadcastDays>=limits.audioDays&&
      video.broadcastSeconds>=limits.video&&video.broadcastDays>=limits.videoDays};
}
export async function phoneHostWelcome(q,uid,now=Date.now()){
  const base={status:'notEnrolled',approvalAt:null,month1:null,month2:null,first:null,second:null,
    eligibleAmountUsd:7,eligible:false,payoutState:'notProcessed'};
  if(!phoneUid(uid))return base;
  const row=await q('SELECT approval FROM android_host_welcome WHERE uid=?',uid).first();
  if(!row)return base;
  const approval=row.approval,month1=new Date(approval*1000).toISOString().slice(0,7),firstBounds=monthBounds(month1);
  const month2=firstBounds.next,secondBounds=monthBounds(month2),end=Math.floor(now/1000);
  if(end<approval)return {...base,status:'unavailable'};
  try{
    const first=await periodReport(q,uid,approval,Math.min(end,firstBounds.until),10000);
    const second=await periodReport(q,uid,secondBounds.start,Math.min(end,secondBounds.until),25000);
    const status=end<firstBounds.until?'firstMonth':!first.met?'failed':end<secondBounds.until?'secondMonth':second.met?'qualified':'failed';
    return {...base,approvalAt:approval,month1,month2,first,second,status,eligible:status==='qualified'};
  }catch(error){
    // Missing or unavailable verified provenance never promotes a host into qualification.
    return {...base,approvalAt:approval,month1,month2,status:'unavailable'};
  }
}

export async function phoneHostCenterReport(q,uid,input,json,now,prior,collectionEnabled=false){
  if(!phoneUid(uid))return json({error:'خيار غير متاح'},403);
  const month=prior.month,{start,until}=monthBounds(month),end=Math.min(until,Math.floor(now/1000));
  const rows=await phoneHostActivity(q,uid,start,end);
  const audio=summarize(rows,'audio',20*3600),video=summarize(rows,'video',10*3600);
  let gifts=null,earnedPoints=null;
  const welcome=await phoneHostWelcome(q,uid,now);
  const heldWelcome=welcome.month1===month;
  if(collectionEnabled){
    try{
      gifts=await verifiedGifts(q,uid,start,end);
      // The $7 welcome is the ordinary retained 70% of the first qualifying
      // tranche, not extra money. Do not state first-month earnings as available
      // or double count them before the precise allocation policy is settled.
      if(!heldWelcome)earnedPoints=await verifiedMonthlyPoints(q,uid,start,end);
    }catch{}
  }
  const visibleWelcome=collectionEnabled?welcome:{...welcome,status:'unavailable',eligible:false};
  return json({...prior,financePolicy:policy,activityVerified:true,audio,video,gifts:gifts??[],qualifyingDaySeconds:1,
    eligibleFinance:finance(gifts,collectionEnabled,earnedPoints,heldWelcome),welcome:visibleWelcome});
}

export async function phoneAgencyBroadcastReport(q,uid,month,agency,json,now){
  const {start,until}=monthBounds(month),end=Math.min(until,Math.floor(now/1000));
  const rows=await phoneHostActivity(q,uid,start,end,agency.id);
  const audio=summarize(rows,'audio',20*3600),video=summarize(rows,'video',10*3600);
  return json({month,timeZone:'UTC',activityVerified:true,audio,video,
    meetsBroadcastRequirement:audio.remainingSeconds===0&&video.remainingSeconds===0,
    agency:{name:agency.name,area:agency.area,audio:agency.audio,live:agency.live}});
}

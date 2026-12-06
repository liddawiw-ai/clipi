import {myAgency} from './agency-membership.mjs';

const samplePeriod=30;
const maxGap=50;
const audioTarget=20*3600;
const videoTarget=10*3600;
export const agencyBroadcastOperation='agencyBroadcastReport';
export const agencyBroadcastSchema=[
  `CREATE TABLE IF NOT EXISTS agency_broadcast_sample(
    uid TEXT NOT NULL, slot INTEGER NOT NULL, agency INTEGER NOT NULL, room TEXT NOT NULL,
    visit TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('audio','video')), host INTEGER NOT NULL,
    observed INTEGER, participant TEXT, mic TEXT, camera TEXT, PRIMARY KEY(uid,slot))`,
  `CREATE TABLE IF NOT EXISTS agency_room_entry(
    uid TEXT NOT NULL, agency INTEGER NOT NULL, day INTEGER NOT NULL, kind TEXT NOT NULL,
    PRIMARY KEY(uid,agency,day,kind))`
];

export const recordAgencyRoomEntry=async(q,{uid,kind,time})=>q(`
  INSERT INTO agency_room_entry(uid,agency,day,kind)
  SELECT uid,agency,?,? FROM clipi_agency_member WHERE uid=?
  ON CONFLICT(uid,agency,day,kind) DO NOTHING`,Math.floor(time/86400)*86400,kind,uid).run();

export async function recordAgencyBroadcast(q,{uid,room,visit,kind,host,readParticipant,now=()=>Math.floor(Date.now()/1000)}){
  const start=now(),slot=Math.floor(start/samplePeriod);
  const claimed=await q(`INSERT INTO agency_broadcast_sample(uid,slot,agency,room,visit,kind,host)
    SELECT ?,?,a.agency,?,?,?,? FROM clipi_agency_member a
    JOIN room_member m ON m.uid=a.uid AND m.room=? AND m.visit=? AND m.banned=0 AND m.seen>=?
    WHERE a.uid=? ON CONFLICT(uid,slot) DO NOTHING`,
    uid,slot,room,visit,kind,Number(host),room,visit,start-90,uid).run();
  if(!claimed.meta.changes)return;
  const peer=await readParticipant();
  if(peer?.identity!==uid||!peer.sid||!['ACTIVE',2].includes(peer.state))return;
  const findTrack=(name,number)=>Array.isArray(peer.tracks)?
    peer.tracks.find(track=>[name,number].includes(track.source)&&track.muted!==true&&typeof track.sid==='string')?.sid??null:null;
  await q(`UPDATE agency_broadcast_sample SET observed=?,participant=?,mic=?,camera=?
    WHERE uid=? AND slot=?
    AND EXISTS(SELECT 1 FROM clipi_agency_member m WHERE m.uid=? AND m.agency=agency_broadcast_sample.agency)
    AND EXISTS(SELECT 1 FROM room_member m WHERE m.uid=? AND m.room=? AND m.visit=? AND m.banned=0)`,
    now(),peer.sid,findTrack('MICROPHONE',2),findTrack('CAMERA',1),uid,slot,uid,uid,room,visit).run();
}

export async function agencyBroadcastReport(q,uid,input,json,now=Date.now()){
  const agency=await myAgency(q,uid);
  if(!agency)return json({error:'بيانات البث متاحة بعد قبول عضويتك في وكالة.'},403);
  const month=input.month??new Date(now).toISOString().slice(0,7);
  if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||month>new Date(now).toISOString().slice(0,7))
    return json({error:'الشهر غير صالح'},400);
  const start=Date.parse(month+'-01T00:00:00Z')/1000;
  const next=new Date(start*1000);
  next.setUTCMonth(next.getUTCMonth()+1);
  const until=next.getTime()/1000;
  // Split adjacent validated observations at midnight. A missing sample or a different
  // participant/track begins a new interval instead of crediting the unobserved gap.
  const {results}=await q(`WITH RECURSIVE bounds(start,finish) AS (SELECT ?,?), days(day) AS (
      SELECT start FROM bounds UNION ALL SELECT day+86400 FROM days,bounds WHERE day+86400<finish
    ), samples AS (
      SELECT * FROM agency_broadcast_sample WHERE uid=? AND agency=? AND slot BETWEEN ? AND ?
    ), spans AS (
      SELECT b.kind,a.observed AS since,b.observed AS until,
        a.mic IS NOT NULL AND a.mic=b.mic AS mic,
        a.camera IS NOT NULL AND a.camera=b.camera AS camera,
        a.host AND b.host AND CASE b.kind WHEN 'audio' THEN a.mic IS NOT NULL AND a.mic=b.mic
          ELSE a.camera IS NOT NULL AND a.camera=b.camera END AS hosting
      FROM samples a JOIN samples b ON b.slot=a.slot+1 AND b.room=a.room AND b.visit=a.visit
        AND b.kind=a.kind AND b.participant=a.participant
      WHERE b.observed>a.observed AND b.observed-a.observed<=?
    ), totals AS (
      SELECT day,kind,
        SUM(MIN(until,day+86400)-MAX(since,day)) AS attendanceSeconds,
        SUM((MIN(until,day+86400)-MAX(since,day))*hosting) AS broadcastSeconds,
        SUM((MIN(until,day+86400)-MAX(since,day))*mic) AS micSeconds,
        SUM((MIN(until,day+86400)-MAX(since,day))*camera) AS cameraSeconds
      FROM days JOIN spans ON since<day+86400 AND until>day GROUP BY day,kind
    ), entries AS (
      SELECT day,kind FROM agency_room_entry,bounds
        WHERE uid=? AND agency=? AND day>=start AND day<finish
      UNION
      SELECT CAST(observed/86400 AS INTEGER)*86400 AS day,kind
      FROM samples,bounds WHERE observed>=start AND observed<finish
    ), activity AS (
      SELECT day,kind FROM totals UNION SELECT day,kind FROM entries
    )
    SELECT strftime('%Y-%m-%d',x.day,'unixepoch') AS date,x.kind,
      COALESCE(t.attendanceSeconds,0) AS attendanceSeconds,COALESCE(t.broadcastSeconds,0) AS broadcastSeconds,COALESCE(t.micSeconds,0) AS micSeconds,
      COALESCE(t.cameraSeconds,0) AS cameraSeconds
    FROM activity x LEFT JOIN totals t ON t.day=x.day AND t.kind=x.kind
    ORDER BY x.day DESC,x.kind`,
    start,until,uid,agency.id,Math.floor((start-maxGap)/samplePeriod),Math.floor((until+maxGap)/samplePeriod),maxGap,uid,agency.id).all();
  function summarize(kind,targetSeconds){
    const days=results.filter(day=>day.kind===kind);
    const sum=key=>days.reduce((total,day)=>total+day[key],0);
    const broadcastSeconds=sum('broadcastSeconds');
    return {days,targetSeconds,broadcastSeconds,attendanceSeconds:sum('attendanceSeconds'),micSeconds:sum('micSeconds'),cameraSeconds:sum('cameraSeconds'),
      daysEntered:days.length,broadcastDays:days.filter(day=>day.broadcastSeconds>0).length,
      micDays:days.filter(day=>day.micSeconds>0).length,remainingSeconds:Math.max(0,targetSeconds-broadcastSeconds)};
  }
  const audio=summarize('audio',audioTarget),video=summarize('video',videoTarget);
  return json({month,timeZone:'UTC',audio,video,meetsBroadcastRequirement:audio.remainingSeconds===0&&video.remainingSeconds===0,
    agency:{name:agency.name,area:agency.area,audio:agency.audio,live:agency.live}});
}

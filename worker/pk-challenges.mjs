// PK invitation lifecycle. Does not change LiveKit sessions or gift ledgers.
import {inviteAvailablePkHost} from './pk-auto-search.mjs';
import {settlePkInvites,liveSender,pkDirectory,incomingPk} from './pk-inbox.mjs';
const roundLength=300;
// The session stays active for media and gift eligibility. Polls expose the current round deadline.
const seriesExpiry=253402300799;
const liveHost=(room,uid)=>`EXISTS(SELECT 1 FROM room_member m WHERE m.room=${room} AND m.uid=${uid}
 AND m.seen>=? AND m.banned=0 AND m.seat>=0)`;
const endSeries=(room,uid)=>`UPDATE pk_challenge SET state='finished',expires=unixepoch()
   WHERE state='active' AND expires=${seriesExpiry} AND
     ((fromRoom=${room} AND fromUid=${uid}) OR (toRoom=${room} AND toUid=${uid}));`;
const bothHosts=`${liveHost('fromRoom','fromUid')} AND ${liveHost('toRoom','toUid')}`;
export const pkSchema=[
 "CREATE TABLE IF NOT EXISTS pk_gift_clock(sender TEXT NOT NULL,nonce TEXT NOT NULL,stamp INTEGER NOT NULL,PRIMARY KEY(sender,nonce))",
 "CREATE TABLE IF NOT EXISTS pk_video_host(room TEXT PRIMARY KEY,uid TEXT NOT NULL,title TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS pk_challenge(id TEXT PRIMARY KEY,fromRoom TEXT NOT NULL,toRoom TEXT NOT NULL,fromUid TEXT NOT NULL,toUid TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,started INTEGER)",
 "CREATE INDEX IF NOT EXISTS pk_state_expiry ON pk_challenge(state,expires)",
 "CREATE INDEX IF NOT EXISTS pk_from_host_state ON pk_challenge(fromUid,state,expires)",
 "CREATE INDEX IF NOT EXISTS pk_to_host_state ON pk_challenge(toUid,state,expires)",
 "CREATE INDEX IF NOT EXISTS pk_from_room ON pk_challenge(fromRoom,created DESC)",
 "CREATE INDEX IF NOT EXISTS pk_to_room ON pk_challenge(toRoom,created DESC)",settlePkInvites,
 "CREATE TABLE IF NOT EXISTS pk_series_client(room TEXT PRIMARY KEY,uid TEXT NOT NULL,visit TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS pk_series(id TEXT PRIMARY KEY)",
 `CREATE TRIGGER IF NOT EXISTS pk_mark_series AFTER UPDATE OF state ON pk_challenge
   WHEN NEW.state='active' AND NEW.expires=${seriesExpiry}
   BEGIN INSERT OR IGNORE INTO pk_series VALUES(NEW.id); END`,
 `CREATE TRIGGER IF NOT EXISTS pk_end_series_on_exit AFTER DELETE ON room_member
   BEGIN ${endSeries('OLD.room','OLD.uid')} END`,
 `CREATE TRIGGER IF NOT EXISTS pk_end_series_after_absence AFTER UPDATE OF seen,seat,banned ON room_member
   WHEN NEW.seen-OLD.seen>90 OR (NEW.seat<0 AND OLD.seat>=0) OR (NEW.banned<>0 AND OLD.banned=0)
   BEGIN ${endSeries('OLD.room','OLD.uid')} END`
];
// Bind each trial gift to the live challenge in the same transaction as the trial debit.
export const pkTrialGiftSchema=[
 "CREATE TABLE IF NOT EXISTS pk_trial_gift(challenge TEXT NOT NULL,sender TEXT NOT NULL,nonce TEXT NOT NULL,PRIMARY KEY(sender,nonce))",
 "CREATE INDEX IF NOT EXISTS pk_trial_gift_challenge ON pk_trial_gift(challenge)",
 `CREATE TRIGGER IF NOT EXISTS pk_score_trial_gift AFTER INSERT ON phone_trial_gift BEGIN
   INSERT INTO pk_trial_gift(challenge,sender,nonce)
   SELECT id,NEW.sender,NEW.nonce FROM pk_challenge WHERE state='active' AND started IS NOT NULL AND expires>unixepoch()
     AND ((fromRoom=NEW.room AND fromUid=NEW.recipient) OR (toRoom=NEW.room AND toUid=NEW.recipient))
   ORDER BY started DESC,id LIMIT 1;
 END`,
 "CREATE TABLE IF NOT EXISTS pk_trial_gift_clock(sender TEXT NOT NULL,nonce TEXT NOT NULL,stamp INTEGER NOT NULL,PRIMARY KEY(sender,nonce))",
 `CREATE TRIGGER IF NOT EXISTS pk_clock_trial_gift AFTER INSERT ON pk_trial_gift BEGIN
   INSERT OR IGNORE INTO pk_trial_gift_clock VALUES(NEW.sender,NEW.nonce,unixepoch());
 END`
];
function roundFor(p,now){
 const round=Math.floor(Math.max(0,now-p.started)/roundLength)+1;
 return {round,start:p.started+(round-1)*roundLength,end:p.started+round*roundLength};
}
export async function pkSnapshot(q,room,now,hostUid=null){
 // Polls are read-only. Derive expiry here even when neither host opens the PK panel.
 const p=await q(`SELECT *,EXISTS(SELECT 1 FROM pk_series WHERE id=pk_challenge.id) AS series,COUNT(*) OVER(PARTITION BY state) AS count FROM pk_challenge WHERE (fromRoom=? OR toRoom=?) AND
   ((state IN ('active','finished') AND started IS NOT NULL AND expires>? AND (expires<>${seriesExpiry} OR (${bothHosts}))) OR
    (state='pending' AND toRoom=? AND toUid=? AND expires>? AND ${liveSender}))
   ORDER BY CASE state WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,created DESC LIMIT 1`,room,room,now-20,now-90,now-90,room,hostUid,now,now-90).first();
 if(!p)return null;
 if(p.state==='pending')return {id:p.id,state:'pending',count:p.count};
 const series=Boolean(p.series);
 const round=series?roundFor(p,Math.min(now,p.expires)):null;
 const score=(start,end)=>q(`SELECT
   COALESCE(SUM(CASE WHEN room=? AND recipient=? THEN cost ELSE 0 END),0) AS first,
   COALESCE(SUM(CASE WHEN room=? AND recipient=? THEN cost ELSE 0 END),0) AS second
   FROM (
     SELECT g.room,g.host AS recipient,g.cost
     FROM paid_room_gift g JOIN pk_gift_clock t ON t.sender=g.sender AND t.nonce=g.nonce
     WHERE t.stamp>=? AND t.stamp<? AND (g.room=? OR g.room=?)
     UNION ALL
     SELECT g.room,g.recipient,g.cost
     FROM pk_trial_gift t JOIN phone_trial_gift g ON g.sender=t.sender AND g.nonce=t.nonce
     LEFT JOIN pk_trial_gift_clock tc ON tc.sender=t.sender AND tc.nonce=t.nonce
     WHERE t.challenge=? AND (?=0 OR (tc.stamp>=? AND tc.stamp<?))
   )`,
   p.fromRoom,p.fromUid,p.toRoom,p.toUid,start,end,p.fromRoom,p.toRoom,p.id,Number(series),start,end).first();
 const [current,previous,names]=await Promise.all([
  score(round?.start??p.started,Math.min(round?.end??p.expires,p.expires)),
  round?.round>1?score(round.start-roundLength,round.start):null,
  q("SELECT (SELECT name FROM room_member WHERE room=? AND uid=?) AS firstName,(SELECT name FROM room_member WHERE room=? AND uid=?) AS secondName",p.fromRoom,p.fromUid,p.toRoom,p.toUid).first()]);
 return {id:p.id,state:p.expires<=now?'finished':p.state,fromRoom:p.fromRoom,toRoom:p.toRoom,fromUid:p.fromUid,toUid:p.toUid,expires:Math.min(round?.end??p.expires,p.expires),serverTime:now,...current,...names,
  ...(series?{series,round:round.round,roundDuration:roundLength,previousRound:previous&&{round:round.round-1,...previous}}:{})};
}
export async function pkOperation({q,input,room,user,host,type,now,json,mobile,piNumbers}){
 const op=input.op;
 if(!host||type!=='video')return json({error:'PK is available to video hosts only'},403);
 await q("UPDATE pk_challenge SET state=CASE WHEN state='active' THEN 'finished' ELSE 'expired' END WHERE state IN ('pending','active') AND expires<=?",now).run();
 await q(`UPDATE pk_challenge SET state='finished',expires=? WHERE state='active' AND expires=${seriesExpiry}
  AND NOT (${bothHosts})`,now,now-90,now-90).run();
 if(input.series===true)await q(`INSERT INTO pk_series_client(room,uid,visit) VALUES(?,?,?)
  ON CONFLICT(room) DO UPDATE SET uid=excluded.uid,visit=excluded.visit
  WHERE uid<>excluded.uid OR visit<>excluded.visit`,room,user,input.session).run();
 if(op==='pkAuto'){
  await inviteAvailablePkHost(q,room,user,now);
 }else if(op==='pkInvite'){
  const inserted=await q(`INSERT INTO pk_challenge(id,fromRoom,toRoom,fromUid,toUid,state,created,expires)
   SELECT ?,?,v.room,?,v.uid,'pending',?,? FROM pk_video_host v JOIN room_member m ON m.room=v.room AND m.uid=v.uid
   WHERE v.room=? AND v.room<>? AND v.uid<>? AND m.seen>=? AND m.banned=0 AND m.seat>=0
   AND NOT EXISTS(SELECT 1 FROM pk_challenge c WHERE expires>? AND
     ((state='active' AND (c.fromUid IN (?,v.uid) OR c.toUid IN (?,v.uid)))
      OR (state='pending' AND c.fromUid=?)))`,crypto.randomUUID(),room,user,now,now+60,
     input.targetRoom||'',room,user,now-90,now,user,user,user).run();
  if(!inserted.meta.changes)return json({error:'A PK request is already pending or active'},409);
 }else if(op==='pkAccept'||op==='pkReject'){
  const accepting=op==='pkAccept';
  const connectedGuest=`SELECT 1 FROM room_member guest
   WHERE ((guest.room=pk_challenge.fromRoom AND guest.uid<>pk_challenge.fromUid)
       OR (guest.room=pk_challenge.toRoom AND guest.uid<>pk_challenge.toUid))
     AND guest.banned=0 AND guest.seat>0 AND guest.seen>=?`;
  const guestGuard=accepting?` AND NOT EXISTS(${connectedGuest})`:'';
  const id=String(input.id||'');
  const updated=await q(`UPDATE pk_challenge SET state=?,started=?,expires=CASE WHEN ?='active' THEN CASE WHEN ? AND EXISTS(
  SELECT 1 FROM pk_series_client client JOIN room_member member
  ON member.room=client.room AND member.uid=client.uid AND member.visit=client.visit
  WHERE client.room=fromRoom AND client.uid=fromUid) THEN ? ELSE ? END ELSE expires END WHERE id=? AND toRoom=? AND toUid=? AND state='pending' AND expires>? AND EXISTS(SELECT 1 FROM room_member m WHERE m.room=fromRoom AND m.uid=fromUid AND m.seen>=? AND m.banned=0 AND m.seat>=0)`+guestGuard,
   accepting?'active':'rejected',accepting?now:null,accepting?'active':'rejected',Number(input.series===true),seriesExpiry,now+roundLength,id,room,user,now,now-90,...(accepting?[now-90]:[])).run();
  if(!updated.meta.changes){
   if(accepting&&await q(`SELECT 1 FROM pk_challenge WHERE id=? AND toRoom=? AND toUid=? AND state='pending' AND expires>?
     AND EXISTS(${connectedGuest})`,id,room,user,now,now-90).first())return json({error:'أنهِ اتصال الجيست قبل بدء PK'},409);
   return json({error:'PK invitation is no longer available'},409);
  }
 }else if(op==='pkEnd'){
  const updated=await q("UPDATE pk_challenge SET state=CASE WHEN state='pending' THEN 'cancelled' ELSE 'finished' END,expires=MIN(expires,?) WHERE id=? AND ((fromRoom=? AND fromUid=?) OR (toRoom=? AND toUid=?)) AND state IN ('pending','active') AND (?=0 OR state='pending')",now,String(input.id||''),room,user,room,user,Number(input.pendingOnly===true)).run();
  if(!updated.meta.changes)return json({error:'PK session is no longer available'},409);
 }
 const challenge=await q("SELECT * FROM pk_challenge WHERE ((fromRoom=? AND fromUid=?) OR (toRoom=? AND toUid=?)) AND state IN ('pending','active') AND expires>? ORDER BY CASE WHEN state='active' THEN 0 WHEN fromUid=? THEN 1 ELSE 2 END,created DESC,rowid DESC LIMIT 1",room,user,room,user,now,user).first();
 const picker=input.picker===true;
 const known=JSON.stringify(Array.isArray(input.knownAvatars)?input.knownAvatars.slice(0,256).filter(id=>typeof id==='string'&&id.length<=128):[]);
 const hosts=op==='pkList'||!picker?await pkDirectory(q,room,user,now,known,{mobile,piNumbers,search:input.query}):undefined;
 const incoming=picker?await incomingPk(q,room,user,now,known):undefined;
 if(challenge?.expires===seriesExpiry){
  const {round,end}=roundFor(challenge,now);
  Object.assign(challenge,{series:true,round,expires:end});
 }
 return json({hosts,incoming,challenge:challenge||null,serverTime:now});
}

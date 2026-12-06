// PK invitation lifecycle. Does not change LiveKit sessions or gift ledgers.
import {inviteAvailablePkHost} from './pk-auto-search.mjs';
import {settlePkInvites,liveSender,pkDirectory,incomingPk} from './pk-inbox.mjs';
export const pkSchema=[
 "CREATE TABLE IF NOT EXISTS pk_gift_clock(sender TEXT NOT NULL,nonce TEXT NOT NULL,stamp INTEGER NOT NULL,PRIMARY KEY(sender,nonce))",
 "CREATE TABLE IF NOT EXISTS pk_video_host(room TEXT PRIMARY KEY,uid TEXT NOT NULL,title TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS pk_challenge(id TEXT PRIMARY KEY,fromRoom TEXT NOT NULL,toRoom TEXT NOT NULL,fromUid TEXT NOT NULL,toUid TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,started INTEGER)",
 "CREATE INDEX IF NOT EXISTS pk_from_host_state ON pk_challenge(fromUid,state,expires)",
 "CREATE INDEX IF NOT EXISTS pk_to_host_state ON pk_challenge(toUid,state,expires)",
 "CREATE INDEX IF NOT EXISTS pk_from_room ON pk_challenge(fromRoom,created DESC)",
 "CREATE INDEX IF NOT EXISTS pk_to_room ON pk_challenge(toRoom,created DESC)",settlePkInvites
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
 END`
];
export async function pkSnapshot(q,room,now,hostUid=null){
 // Polls are read-only. Derive expiry here even when neither host opens the PK panel.
 const p=await q(`SELECT *,COUNT(*) OVER(PARTITION BY state) AS count FROM pk_challenge WHERE (fromRoom=? OR toRoom=?) AND
   ((state IN ('active','finished') AND started IS NOT NULL AND expires>?) OR
    (state='pending' AND toRoom=? AND toUid=? AND expires>? AND ${liveSender}))
   ORDER BY CASE state WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,created DESC LIMIT 1`,room,room,now-20,room,hostUid,now,now-90).first();
 if(!p)return null;
 if(p.state==='pending')return {id:p.id,state:'pending',count:p.count};
 const score=await q(`SELECT
   COALESCE(SUM(CASE WHEN room=? AND recipient=? THEN cost ELSE 0 END),0) AS first,
   COALESCE(SUM(CASE WHEN room=? AND recipient=? THEN cost ELSE 0 END),0) AS second
   FROM (
     SELECT g.room,g.host AS recipient,g.cost
     FROM paid_room_gift g JOIN pk_gift_clock t ON t.sender=g.sender AND t.nonce=g.nonce
     WHERE t.stamp>=? AND t.stamp<? AND (g.room=? OR g.room=?)
     UNION ALL
     SELECT g.room,g.recipient,g.cost
     FROM pk_trial_gift t JOIN phone_trial_gift g ON g.sender=t.sender AND g.nonce=t.nonce
     WHERE t.challenge=?
   )`,
   p.fromRoom,p.fromUid,p.toRoom,p.toUid,p.started,p.expires,p.fromRoom,p.toRoom,p.id).first();
 const names=await q("SELECT (SELECT name FROM room_member WHERE room=? AND uid=?) AS firstName,(SELECT name FROM room_member WHERE room=? AND uid=?) AS secondName",p.fromRoom,p.fromUid,p.toRoom,p.toUid).first();
 return {id:p.id,state:p.expires<=now?'finished':p.state,fromRoom:p.fromRoom,toRoom:p.toRoom,fromUid:p.fromUid,toUid:p.toUid,expires:p.expires,serverTime:now,...score,...names};
}
export async function pkOperation({q,input,room,user,host,type,now,json}){
 const op=input.op;
 if(!host||type!=='video')return json({error:'PK is available to video hosts only'},403);
 await q("UPDATE pk_challenge SET state=CASE WHEN state='active' THEN 'finished' ELSE 'expired' END WHERE state IN ('pending','active') AND expires<=?",now).run();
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
  const updated=await q("UPDATE pk_challenge SET state=?,started=?,expires=CASE WHEN ?='active' THEN ? ELSE expires END WHERE id=? AND toRoom=? AND toUid=? AND state='pending' AND expires>? AND EXISTS(SELECT 1 FROM room_member m WHERE m.room=fromRoom AND m.uid=fromUid AND m.seen>=? AND m.banned=0 AND m.seat>=0)",op==='pkAccept'?'active':'rejected',op==='pkAccept'?now:null,op==='pkAccept'?'active':'rejected',now+300,String(input.id||''),room,user,now,now-90).run();
  if(!updated.meta.changes)return json({error:'PK invitation is no longer available'},409);
 }else if(op==='pkEnd'){
  const updated=await q("UPDATE pk_challenge SET state=CASE WHEN state='pending' THEN 'cancelled' ELSE 'finished' END,expires=MIN(expires,?) WHERE id=? AND ((fromRoom=? AND fromUid=?) OR (toRoom=? AND toUid=?)) AND state IN ('pending','active') AND (?=0 OR state='pending')",now,String(input.id||''),room,user,room,user,Number(input.pendingOnly===true)).run();
  if(!updated.meta.changes)return json({error:'PK session is no longer available'},409);
 }
 const challenge=await q("SELECT * FROM pk_challenge WHERE ((fromRoom=? AND fromUid=?) OR (toRoom=? AND toUid=?)) AND state IN ('pending','active') AND expires>? ORDER BY CASE WHEN state='active' THEN 0 WHEN fromUid=? THEN 1 ELSE 2 END,created DESC,rowid DESC LIMIT 1",room,user,room,user,now,user).first();
 const picker=input.picker===true;
 const known=JSON.stringify(Array.isArray(input.knownAvatars)?input.knownAvatars.slice(0,256).filter(id=>typeof id==='string'&&id.length<=128):[]);
 const hosts=op==='pkList'||!picker?await pkDirectory(q,room,user,now,known):undefined;
 const incoming=picker?await incomingPk(q,room,user,now,known):undefined;
 return json({hosts,incoming,challenge:challenge||null,serverTime:now});
}

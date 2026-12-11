import {profileDisplayNumber} from './pi-number-store.mjs';

// Accepting a round and clearing competing invitations is one SQLite transaction.
export const settlePkInvites=`CREATE TRIGGER IF NOT EXISTS pk_settle_invitations
 AFTER UPDATE OF state ON pk_challenge WHEN NEW.state='active' AND OLD.state='pending'
 BEGIN UPDATE pk_challenge SET state='cancelled',expires=MIN(expires,NEW.started)
 WHERE state='pending' AND (fromUid IN (NEW.fromUid,NEW.toUid) OR toUid IN (NEW.fromUid,NEW.toUid)); END`;

export const liveSender=`EXISTS(SELECT 1 FROM room_member sender WHERE sender.room=fromRoom AND sender.uid=fromUid
 AND sender.seen>=? AND sender.seat>=0 AND sender.banned=0)`;
export async function pkDirectory(q,room,user,now,known,{mobile,piNumbers,search}={}){
 const query=String(search??'').slice(0,80).trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
 const number=mobile||piNumbers?profileDisplayNumber('v.uid',piNumbers):'NULL';
 const mutual=`EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=v.uid)
 AND EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=v.uid AND owner=?)`;
 const {results}=await q(`WITH hosts AS (
 SELECT v.room,v.uid,v.title,COALESCE(NULLIF(p.name,''),m.name) AS name,
 COALESCE(NULLIF(p.avatar,''),a.avatar,'') AS avatar,${number} AS number,(${mutual}) AS friend,m.seen,
 ROW_NUMBER() OVER(PARTITION BY v.uid ORDER BY m.seen DESC,v.room) AS n
 FROM pk_video_host v JOIN room_member m ON m.room=v.room AND m.uid=v.uid
 LEFT JOIN short_profile p ON p.uid=v.uid LEFT JOIN gift_avatar a ON a.uid=v.uid
 WHERE v.room<>? AND v.uid<>? AND m.seen>=? AND m.banned=0 AND m.seat>=0 AND NOT EXISTS(
 SELECT 1 FROM pk_challenge c WHERE c.state='active' AND c.expires>? AND v.uid IN (c.fromUid,c.toUid)))
 SELECT room,uid,title,name,number,CASE WHEN uid IN(SELECT value FROM json_each(?)) THEN NULL ELSE avatar END AS avatar,friend FROM (SELECT *,ROW_NUMBER() OVER(PARTITION BY friend ORDER BY seen DESC,uid) AS pos FROM hosts WHERE n=1 AND (?='' OR instr(lower(name),lower(?))>0 OR CAST(number AS TEXT)=?))
 WHERE friend OR pos<=50 ORDER BY friend DESC,seen DESC,uid`,user,user,room,user,now-90,now,known,query,query,query).all();
 return results;
}
export async function incomingPk(q,room,user,now,known){
 const {results}=await q(`SELECT c.id,c.fromUid,c.fromRoom,c.expires,COALESCE(NULLIF(p.name,''),m.name) AS name,
 CASE WHEN c.fromUid IN(SELECT value FROM json_each(?)) THEN NULL ELSE COALESCE(NULLIF(p.avatar,''),a.avatar,'') END AS avatar FROM pk_challenge c
 JOIN room_member m ON m.room=c.fromRoom AND m.uid=c.fromUid
 LEFT JOIN short_profile p ON p.uid=c.fromUid LEFT JOIN gift_avatar a ON a.uid=c.fromUid
 WHERE c.toRoom=? AND c.toUid=? AND c.state='pending' AND c.expires>? AND m.seen>=?
 AND m.banned=0 AND m.seat>=0 ORDER BY c.created DESC,c.rowid DESC`,known,room,user,now,now-90).all();
 return results;
}

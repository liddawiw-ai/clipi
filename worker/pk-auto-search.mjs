// Reserve one invitation in the same statement that checks both hosts' availability.
export async function inviteAvailablePkHost(q,room,user,now){
  await q(`INSERT INTO pk_challenge(id,fromRoom,toRoom,fromUid,toUid,state,created,expires)
    SELECT ?,?,v.room,?,v.uid,'pending',?,? FROM pk_video_host v
    JOIN room_member m ON m.room=v.room AND m.uid=v.uid
    WHERE v.room<>? AND v.uid<>? AND m.banned=0 AND m.seat>=0 AND m.seen>=?
    AND EXISTS(SELECT 1 FROM room_member me WHERE me.room=? AND me.uid=? AND me.banned=0 AND me.seat>=0 AND me.seen>=?)
    AND NOT EXISTS(SELECT 1 FROM pk_challenge c WHERE c.state IN ('pending','active') AND c.expires>?
      AND (c.fromUid IN (?,v.uid) OR c.toUid IN (?,v.uid)))
    AND NOT EXISTS(SELECT 1 FROM pk_challenge c WHERE c.fromUid=? AND c.toUid=v.uid AND c.created>?
      AND c.state IN ('expired','rejected','cancelled'))
    ORDER BY random() LIMIT 1`,crypto.randomUUID(),room,user,now,now+60,room,user,now-90,
    room,user,now-90,now,user,user,user,now-300).run();
}

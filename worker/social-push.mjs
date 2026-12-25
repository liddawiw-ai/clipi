import {enqueueLiveNotification,notificationCategorySql} from './notification-center.mjs';
export const expoToken = /^(?:Expo|Exponent)PushToken\[[A-Za-z0-9_-]{8,200}\]$/;
const messages = {
  gift: ['هدية جديدة','New gift','أرسل لك هدية','sent you a gift'],
  invite: ['دعوة إلى بث','Live invitation','دعاك إلى بث','invited you to a live room'],
  event: ['فعالية مباشرة','Live event','بدأ الفعالية','started an event'],
  comment: ['تعليق جديد', 'New comment', 'علّق على منشورك', 'commented on your post'],
  message: ['رسالة جديدة', 'New message', 'أرسل لك رسالة', 'sent you a message'],
  follow: ['متابع جديد', 'New follower', 'بدأ بمتابعتك', 'started following you'],
  like: ['إعجاب جديد', 'New like', 'أعجب بمنشورك', 'liked your post'],
  video: ['فيديو جديد', 'New video', 'نشر فيديو جديدًا', 'posted a new video'],
  audioLive: ['غرفة صوتية مباشرة', 'Live voice room', 'بدأ بثًا صوتيًا', 'started a live voice room'],
  videoLive: ['بث فيديو مباشر', 'Live video', 'بدأ بث فيديو مباشرًا', 'started a live video']
};
const blocked = (a,b) => `NOT EXISTS(SELECT 1 FROM direct_block
  WHERE blocked=1 AND ((uid=${a} AND peer=${b}) OR (uid=${b} AND peer=${a})))`;

export const socialPushSchema = [
  'CREATE TABLE IF NOT EXISTS clipi_pi_notify_admission(uid TEXT PRIMARY KEY)',
  'CREATE TABLE IF NOT EXISTS clipi_pi_notify_budget(uid TEXT NOT NULL,stamp INTEGER NOT NULL,event TEXT NOT NULL,PRIMARY KEY(uid,event))',
  'CREATE INDEX IF NOT EXISTS clipi_pi_notify_budget_window ON clipi_pi_notify_budget(uid,stamp)',
  `CREATE TABLE IF NOT EXISTS social_push_device(
    token TEXT PRIMARY KEY,uid TEXT NOT NULL,locale TEXT NOT NULL,updated INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS social_push_devices_by_user ON social_push_device(uid)',
  `CREATE TABLE IF NOT EXISTS social_push_delivery(
    event TEXT NOT NULL,token TEXT NOT NULL,recipient TEXT NOT NULL,actor TEXT NOT NULL,
    kind TEXT NOT NULL,target TEXT NOT NULL,created INTEGER NOT NULL,
    next INTEGER NOT NULL DEFAULT 0,attempts INTEGER NOT NULL DEFAULT 0,sent INTEGER NOT NULL DEFAULT 0,ticket TEXT,
    PRIMARY KEY(event,token))`,
  'CREATE INDEX IF NOT EXISTS social_push_receipts ON social_push_delivery(next) WHERE ticket IS NOT NULL',
  'CREATE INDEX IF NOT EXISTS social_push_pending ON social_push_delivery(sent,next,created)',
  `CREATE TRIGGER IF NOT EXISTS social_push_new_like AFTER INSERT ON short_like BEGIN
    INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT 'like:'||NEW.uid||':'||NEW.clip,d.token,d.uid,NEW.uid,'like',NEW.clip,unixepoch()
    FROM visible_short_clips c JOIN social_push_device d ON d.uid=c.owner
    WHERE c.id=NEW.clip AND d.uid<>NEW.uid AND ${blocked('d.uid','NEW.uid')};
  END`,
  `CREATE TRIGGER IF NOT EXISTS social_push_new_comment AFTER INSERT ON short_comment BEGIN
    INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT 'comment:'||NEW.uid||':'||NEW.nonce,d.token,d.uid,NEW.uid,'comment',NEW.clip,unixepoch()
    FROM visible_short_clips c JOIN social_push_device d ON d.uid=c.owner
    WHERE c.id=NEW.clip AND d.uid<>NEW.uid AND ${blocked('d.uid','NEW.uid')};
  END`,
  `CREATE TRIGGER IF NOT EXISTS social_push_new_follower AFTER INSERT ON short_follow BEGIN
    INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT 'follow:'||NEW.viewer||':'||NEW.owner,d.token,d.uid,NEW.viewer,'follow',NEW.viewer,unixepoch()
    FROM visible_short_follow f JOIN social_push_device d ON d.uid=f.owner
    WHERE f.viewer=NEW.viewer AND f.owner=NEW.owner AND ${blocked('d.uid','NEW.viewer')};
  END`,
  `CREATE TRIGGER IF NOT EXISTS social_push_new_message AFTER INSERT ON direct_message BEGIN
    INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT 'message:'||NEW.id,d.token,d.uid,NEW.sender,'message',NEW.sender,unixepoch()
    FROM social_push_device d
    WHERE d.uid=CASE WHEN NEW.sender=NEW.low THEN NEW.high ELSE NEW.low END
    AND ${blocked('d.uid','NEW.sender')};
  END`,
  `CREATE TRIGGER IF NOT EXISTS social_push_new_video AFTER UPDATE OF object_key ON short_clip
  WHEN OLD.object_key IS NULL AND NEW.object_key IS NOT NULL AND NEW.object_key NOT LIKE 'photos/%' BEGIN
    INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT 'video:'||NEW.id,d.token,d.uid,NEW.owner,'video',NEW.id,unixepoch()
    FROM visible_short_follow f JOIN social_push_device d ON d.uid=f.viewer
    WHERE f.owner=NEW.owner AND ${blocked('d.uid','NEW.owner')};
  END`
];

export async function registerSocialPush(q,uid,input,json){
  const token=typeof input.token==='string'&&input.token;
  if(!token||!expoToken.test(token))return json({error:'رمز الإشعارات غير صالح'},400);
  if(input.op==='pushUnregister'){
    await q('DELETE FROM social_push_device WHERE token=? AND uid=?',token,uid).run();
  }else{
    const locale=input.locale==='ar'?'ar':'en';
    await q(`INSERT INTO social_push_device(token,uid,locale,updated) VALUES(?,?,?,unixepoch())
      ON CONFLICT(token) DO UPDATE SET uid=excluded.uid,locale=excluded.locale,updated=excluded.updated`,token,uid,locale).run();
  }
  return json({ok:true});
}

// Old clients can turn off their legacy Pi setting, but cannot opt in again.
// The phone relay uses its own explicitly verified and revocable consent.
export async function piNotificationSettings(q,uid,input,env,json){
  const token='pi-notify:'+uid;
  await q('DELETE FROM social_push_device WHERE token=? AND uid=?',token,uid).run();
  await q('DELETE FROM social_push_delivery WHERE token=?',token).run();
  if(input.op==='piNotificationEnable')
    return json({error:'فعّل إشعارات نسخة Pi عبر تطبيق كليبي على هاتف Android',enabled:false},410);
  return json({enabled:false});
}

export async function enqueueLivePush(q,room,uid,type){
  await enqueueLiveNotification(q,room,uid,type);
  await q(`INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT ?,d.token,d.uid,?,?,?,unixepoch()
    FROM visible_short_follow f JOIN social_push_device d ON d.uid=f.viewer
    WHERE f.owner=? AND ${blocked('d.uid','f.owner')}`,
    'live:'+room,uid,type==='audio'?'audioLive':'videoLive',room,uid).run();
}

export function postToExpo(env,send,action,body){
  return send('https://exp.host/--/api/v2/push/'+action,{
    method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',
      ...(env.EXPO_PUSH_ACCESS_TOKEN?{Authorization:'Bearer '+env.EXPO_PUSH_ACCESS_TOKEN}:{})},
    body:JSON.stringify(body),signal:AbortSignal.timeout(8000),
  });
}

async function collectReceipts(q,env,send){
  const {results}=await q(`SELECT event,token,recipient,ticket FROM social_push_delivery
    WHERE ticket IS NOT NULL AND next<=unixepoch() ORDER BY next LIMIT 80`).all();
  if(!results.length)return;
  const response=await postToExpo(env,send,'getReceipts',{ids:results.map(row=>row.ticket)});
  if(!response.ok)return;
  const {data}=await response.json();
  await Promise.all(results.map(async({event,token,recipient,ticket})=>{
    const receipt=data?.[ticket];
    if(!receipt){
      await q('UPDATE social_push_delivery SET next=unixepoch()+900 WHERE event=? AND token=?',event,token).run();
      return;
    }
    const error=receipt.details?.error;
    if(['InvalidCredentials','MismatchSenderId'].includes(error))console.warn('Clipi Android push receipt:',error);
    if(error==='DeviceNotRegistered')
      await q('DELETE FROM social_push_device WHERE token=? AND uid=?',token,recipient).run();
    await q('UPDATE social_push_delivery SET ticket=NULL WHERE event=? AND token=?',event,token).run();
  }));
}

export async function deliverSocialPush(q,env,send=fetch){
  await q("DELETE FROM social_push_delivery WHERE token LIKE 'pi-notify:%'").run();
  await q("DELETE FROM social_push_device WHERE token LIKE 'pi-notify:%'").run();
  await q("DELETE FROM social_push_delivery WHERE created<unixepoch()-604800").run();
  await q("DELETE FROM clipi_notification WHERE created<unixepoch()-2592000").run();
  await q("DELETE FROM clipi_founder_notice_read WHERE stamp<unixepoch()-604800").run();
  await q("DELETE FROM clipi_pi_notify_budget WHERE stamp<=unixepoch()-86400").run();
  await collectReceipts(q,env,send).catch(()=>console.warn('Clipi push receipt request failed'));
  const {results:batch}=await q(`UPDATE social_push_delivery SET next=unixepoch()+90,attempts=attempts+1
    WHERE rowid IN (SELECT i.rowid FROM social_push_delivery i
      JOIN social_push_device d ON d.token=i.token AND d.uid=i.recipient
      WHERE i.recipient NOT LIKE 'pi:%' AND i.sent=0 AND i.next<=unixepoch() AND i.attempts<5 AND i.created>=unixepoch()-3600
      AND NOT EXISTS(SELECT 1 FROM clipi_notification_pref p WHERE p.uid=i.recipient AND p.category=${notificationCategorySql('i.kind')} AND p.enabled=0)
      AND (i.kind='ownerNotice' OR ${blocked('i.recipient','i.actor')})
      AND NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid IN(i.actor,i.recipient))
      AND (i.kind<>'message' OR (EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=i.recipient AND owner=i.actor) AND EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=i.actor AND owner=i.recipient)))
      AND (i.kind<>'invite' OR EXISTS(SELECT 1 FROM broadcast_invite n WHERE n.room=i.target AND n.recipient=i.recipient AND n.dismissed=0))
      AND (i.kind<>'event' OR EXISTS(SELECT 1 FROM live_event e WHERE e.id=i.target))
      AND (i.kind NOT IN ('video','audioLive','videoLive') OR EXISTS(
        SELECT 1 FROM visible_short_follow f WHERE f.viewer=i.recipient AND f.owner=i.actor))
      AND (i.kind NOT IN ('video','like','comment') OR EXISTS(
        SELECT 1 FROM visible_short_clips c WHERE c.id=i.target))
      AND (i.kind NOT IN ('audioLive','videoLive') OR EXISTS(
        SELECT 1 FROM room_host h JOIN room_member m ON m.room=h.room AND m.uid=h.uid
        WHERE h.room=i.target AND h.uid=i.actor AND m.seen>=unixepoch()-90))
      ORDER BY i.next,i.created LIMIT 80)
    RETURNING event,token,recipient,actor,kind,target`).all();
  if(!batch.length)return;
  const people=JSON.stringify([...new Set(batch.flatMap(row=>[row.recipient,row.actor]))]);
  const {results:profiles}=await q('SELECT uid,name FROM short_profile WHERE uid IN (SELECT value FROM json_each(?))',people).all();
  const {results:devices}=await q('SELECT token,uid,locale FROM social_push_device WHERE token IN (SELECT value FROM json_each(?))',
    JSON.stringify(batch.map(row=>row.token))).all();
  const byToken=new Map(devices.map(device=>[device.token,device]));
  const byUid=new Map(profiles.map(profile=>[profile.uid,profile.name]));
  const ready=batch.filter(row=>byToken.get(row.token)?.uid===row.recipient&&Boolean(messages[row.kind]||row.kind==='ownerNotice'));
  if(!ready.length)return;
  const ids=ready.filter(row=>row.kind==='ownerNotice').map(row=>row.target);
  const notices=ids.length?(await q(`SELECT id,document FROM owner_admin_current
    WHERE section='notifications' AND id IN (SELECT value FROM json_each(?))`,JSON.stringify(ids)).all()).results:[];
  const noticesById=new Map(notices.map(row=>[row.id,JSON.parse(row.document)]));
  const deliverable=ready.filter(row=>row.kind!=='ownerNotice'||noticesById.has(row.target));
  if(!deliverable.length)return;
  const payload=deliverable.map(row=>{
    const copy=messages[row.kind],english=byToken.get(row.token).locale!=='ar';
    const notice=row.kind==='ownerNotice'?noticesById.get(row.target):null;
    const name=byUid.get(row.actor)?.slice(0,64)||(english?'A Clipi user':'مستخدم من كليبي');
    return {
      to:row.token,channelId:'clipi-social',sound:'default',priority:'high',ttl:3600,
      title:notice?(english?notice.nameEn:notice.nameAr):copy[english?1:0],
      body:notice?(english?notice.bodyEn:notice.bodyAr):row.kind==='message'?(english?'Open Clipi to read it.':'افتح كليبي لقراءة الرسالة.'):name+' '+copy[english?3:2],
      data:{kind:row.kind,target:row.target,recipient:row.recipient},
    };
  });
  const androidRows=[],androidPayload=[];
  deliverable.forEach((row,index)=>{
    if(expoToken.test(row.token)&&!row.recipient.startsWith('pi:')){
      androidRows.push(row);androidPayload.push(payload[index]);
    }
  });
  if(!androidRows.length)return;
  const response=await postToExpo(env,send,'send',androidPayload);
  if(!response.ok){console.warn('Clipi push service status:',response.status);return;}
  const {data}=await response.json();
  if(!Array.isArray(data)||data.length!==androidRows.length)return;
  await Promise.all(data.map(async(ticket,index)=>{
    const {event,token,recipient}=androidRows[index];
    const error=ticket?.details?.error;
    if(['InvalidCredentials','MismatchSenderId'].includes(error))console.warn('Clipi Android push ticket:',error);
    if(error==='DeviceNotRegistered')
      await q('DELETE FROM social_push_device WHERE token=? AND uid=?',token,recipient).run();
    if(ticket?.status==='ok')
      await q('UPDATE social_push_delivery SET sent=1,ticket=?,next=unixepoch()+900 WHERE event=? AND token=?',
        typeof ticket.id==='string'?ticket.id:null,event,token).run();
    else if(['DeviceNotRegistered','MessageTooBig'].includes(error))
      await q('UPDATE social_push_delivery SET sent=1 WHERE event=? AND token=?',event,token).run();
  }));
}

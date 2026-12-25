// Notification-only consent bridge. Account identities and ledgers remain separate.
// A randomly generated code is displayed on a currently authenticated Android device,
// never sent to other people by the service. Its hash is the only stored challenge secret.
import {notificationCategorySql,notificationVisibleSql} from './notification-center.mjs';
import {postToExpo,expoToken} from './social-push.mjs';

export const piPhoneOps=['piPhoneStatus','piPhonePair','piPhoneRevoke','phonePiStatus','phonePiCode','phonePiRevoke'];
export const phonePiOps=piPhoneOps.filter(op=>op.startsWith('phonePi'));

export const piPhoneSchema=[
  `CREATE TABLE IF NOT EXISTS pi_phone_challenge(
    code_hash TEXT PRIMARY KEY,token TEXT NOT NULL UNIQUE,phone_uid TEXT NOT NULL,expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS pi_phone_link(
    id TEXT PRIMARY KEY,pi_uid TEXT NOT NULL UNIQUE,phone_uid TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE,challenge TEXT NOT NULL UNIQUE,created INTEGER NOT NULL,consented_ms INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS pi_phone_delivery(
    link TEXT NOT NULL,event TEXT NOT NULL,created INTEGER NOT NULL,
    attempted INTEGER NOT NULL DEFAULT 0,reservation TEXT,ticket TEXT,next INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(link,event))`,
  'CREATE INDEX IF NOT EXISTS pi_phone_delivery_due ON pi_phone_delivery(attempted,created)',
  'CREATE INDEX IF NOT EXISTS pi_phone_delivery_receipts ON pi_phone_delivery(next) WHERE ticket IS NOT NULL',
  `CREATE TRIGGER IF NOT EXISTS pi_phone_consume_challenge AFTER INSERT ON pi_phone_link BEGIN
    DELETE FROM pi_phone_challenge WHERE code_hash=NEW.challenge;
  END`,
  `CREATE TRIGGER IF NOT EXISTS pi_phone_unlink AFTER DELETE ON pi_phone_link BEGIN
    DELETE FROM pi_phone_delivery WHERE link=OLD.id;
  END`,
  `CREATE TRIGGER IF NOT EXISTS pi_phone_token_delete AFTER DELETE ON social_push_device BEGIN
    DELETE FROM pi_phone_link WHERE token=OLD.token AND phone_uid=OLD.uid;
    DELETE FROM pi_phone_challenge WHERE token=OLD.token AND phone_uid=OLD.uid;
  END`,
  `CREATE TRIGGER IF NOT EXISTS pi_phone_token_reassign AFTER UPDATE OF uid ON social_push_device
    WHEN NEW.uid<>OLD.uid BEGIN
      DELETE FROM pi_phone_link WHERE token=OLD.token AND phone_uid=OLD.uid;
      DELETE FROM pi_phone_challenge WHERE token=OLD.token AND phone_uid=OLD.uid;
  END`,
  `CREATE TRIGGER IF NOT EXISTS pi_phone_account_deleted AFTER INSERT ON pi_account_deletion BEGIN
    DELETE FROM pi_phone_link WHERE pi_uid=NEW.uid OR phone_uid=NEW.uid;
    DELETE FROM pi_phone_challenge WHERE phone_uid=NEW.uid;
  END`,
  `CREATE TRIGGER IF NOT EXISTS pi_phone_queue AFTER INSERT ON clipi_notification WHEN NEW.uid LIKE 'pi:%' BEGIN
    INSERT OR IGNORE INTO pi_phone_delivery(link,event,created)
    SELECT id,NEW.id,NEW.created FROM pi_phone_link WHERE pi_uid=NEW.uid;
  END`,
];

const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
const codeValue=value=>typeof value==='string'&&value.length<=80?value.replace(/[\s-]/g,'').toUpperCase():'';
const deleted=uid=>`NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid=${uid})`;
const liveLink=`JOIN social_push_device d ON d.token=l.token AND d.uid=l.phone_uid
  AND d.uid NOT LIKE 'pi:%' AND d.token LIKE '%PushToken[%]'`;
const genericError='تعذّر ربط إشعارات الهاتف. تحقق من الرمز وحاول مجددًا.';

export async function piPhoneAccount(q,uid,edition,input,json){
  if(!uid||!piPhoneOps.includes(input.op)||((edition==='pi')!==uid.startsWith('pi:'))||
     ((edition==='phone')!==input.op.startsWith('phonePi')))return json({error:'Not authorized'},403);
  if(edition==='phone'){
    const token=input.token;
    if(typeof token!=='string'||!expoToken.test(token)||
      !await q('SELECT 1 FROM social_push_device WHERE uid=? AND token=?',uid,token).first())
      return json({error:'فعّل إشعارات كليبي على الهاتف أولاً'},403);
    if(input.op==='phonePiStatus'){
      const found=await q('SELECT 1 FROM pi_phone_link WHERE token=? AND phone_uid=?',token,uid).first();
      return json({enabled:Boolean(found)});
    }
    if(input.op==='phonePiRevoke'){
      await q('DELETE FROM pi_phone_link WHERE token=? AND phone_uid=?',token,uid).run();
      await q('DELETE FROM pi_phone_challenge WHERE token=? AND phone_uid=?',token,uid).run();
      return json({enabled:false});
    }
    if(input.consent!==true)return json({error:'Explicit notification consent required'},400);
    if(await q('SELECT 1 FROM pi_phone_link WHERE token=?',token).first())
      return json({error:'افصل الربط الحالي أولاً'},409);
    const code=newCode(),hash=await digest(code);
    const result=await q(`INSERT INTO pi_phone_challenge(code_hash,token,phone_uid,expires)
      SELECT ?,d.token,d.uid,unixepoch()+300 FROM social_push_device d
      WHERE d.token=? AND d.uid=? AND d.uid NOT LIKE 'pi:%' AND ${deleted('d.uid')}
        AND NOT EXISTS(SELECT 1 FROM pi_phone_link WHERE token=d.token)
      ON CONFLICT(token) DO UPDATE SET code_hash=excluded.code_hash,
      phone_uid=excluded.phone_uid,expires=excluded.expires`,hash,token,uid).run();
    if(!result.meta.changes)return json({error:genericError},409);
    return json({enabled:false,code,expiresIn:300});
  }
  if(input.op==='piPhoneStatus'){
    const link=await q('SELECT 1 FROM pi_phone_link l '+liveLink+' WHERE l.pi_uid=?',uid).first();
    return json({enabled:Boolean(link)});
  }
  if(input.op==='piPhoneRevoke'){
    await q('DELETE FROM pi_phone_link WHERE pi_uid=?',uid).run();
    return json({enabled:false});
  }
  const code=codeValue(input.code);
  if(input.consent!==true||!/^[A-F0-9]{20}$/.test(code))return json({error:genericError},400);
  const hash=await digest(code);
  // Single statement plus trigger consumes the challenge atomically. A code can
  // never replace a different account's existing consent or a reassigned device.
  const result=await q(`INSERT OR IGNORE INTO pi_phone_link(id,pi_uid,phone_uid,token,challenge,created,consented_ms)
    SELECT ?,?,c.phone_uid,c.token,c.code_hash,unixepoch(),?
    FROM pi_phone_challenge c JOIN social_push_device d ON d.token=c.token AND d.uid=c.phone_uid
    WHERE c.code_hash=? AND c.expires>unixepoch() AND c.phone_uid NOT LIKE 'pi:%'
      AND ${deleted('c.phone_uid')} AND ${deleted('?')}`,crypto.randomUUID(),uid,Date.now(),hash,uid).run();
  if(!result.meta.changes)return json({error:genericError},409);
  return json({enabled:true});
}

const ownerEvent=`o.section='notifications' AND o.enabled=1 AND o.archived=0 AND o.platform IN('pi','both')
 AND (NULLIF(json_extract(o.document,'$.recipient'),'') IS NULL OR json_extract(o.document,'$.recipient')=l.pi_uid)
 AND json_extract(o.document,'$.sendAt') BETWEEN max(l.consented_ms,(unixepoch()-3600)*1000) AND unixepoch()*1000`;
const categoryPref=(uid,kind)=>`NOT EXISTS(SELECT 1 FROM clipi_notification_pref p WHERE p.uid=${uid} AND p.enabled=0 AND p.category=${notificationCategorySql(kind)})`;
const eligible=`FROM pi_phone_delivery p JOIN pi_phone_link l ON l.id=p.link ${liveLink}
 LEFT JOIN clipi_notification n ON n.uid=l.pi_uid AND n.id=p.event
 LEFT JOIN owner_admin_current o ON p.event='owner-notice:'||o.id
 WHERE p.attempted=0 AND p.created>=l.created AND p.created>=unixepoch()-3600
   AND ${deleted('l.pi_uid')} AND ${deleted('l.phone_uid')}
   AND ((n.id IS NOT NULL AND ${notificationVisibleSql} AND ${categoryPref('l.pi_uid','n.kind')} AND ${categoryPref('l.phone_uid','n.kind')})
     OR (o.id IS NOT NULL AND ${ownerEvent} AND ${categoryPref('l.pi_uid',"'ownerNotice'")} AND ${categoryPref('l.phone_uid',"'ownerNotice'")}))`;

async function collectRelayReceipts(q,env,send){
  const {results}=await q(`SELECT p.link,p.event,p.ticket,l.token,l.phone_uid FROM pi_phone_delivery p
    JOIN pi_phone_link l ON l.id=p.link WHERE p.ticket IS NOT NULL AND p.next<=unixepoch()
    ORDER BY p.next LIMIT 80`).all();
  if(!results.length)return;
  const response=await postToExpo(env,send,'getReceipts',{ids:results.map(row=>row.ticket)});
  if(!response.ok)return;
  const {data}=await response.json();
  const missing=[],received=[],invalid=[];
  for(const row of results){
    const receipt=data?.[row.ticket];if(!receipt){missing.push(row.ticket);continue;}
    received.push(row.ticket);
    if(receipt.details?.error==='DeviceNotRegistered')invalid.push({uid:row.phone_uid,token:row.token});
  }
  if(invalid.length)await q(`DELETE FROM social_push_device WHERE EXISTS(SELECT 1 FROM json_each(?) r
    WHERE json_extract(r.value,'$.uid')=social_push_device.uid AND json_extract(r.value,'$.token')=social_push_device.token)`,JSON.stringify(invalid)).run();
  if(received.length)await q('UPDATE pi_phone_delivery SET ticket=NULL WHERE ticket IN(SELECT value FROM json_each(?))',JSON.stringify(received)).run();
  if(missing.length)await q('UPDATE pi_phone_delivery SET next=unixepoch()+900 WHERE ticket IN(SELECT value FROM json_each(?))',JSON.stringify(missing)).run();
}

export async function deliverPiPhoneNotifications(q,env,send=fetch){
  await q('DELETE FROM pi_phone_challenge WHERE expires<=unixepoch()').run();
  await q('DELETE FROM pi_phone_delivery WHERE created<unixepoch()-604800').run();
  await collectRelayReceipts(q,env,send).catch(()=>console.warn('Clipi phone relay receipt request failed'));
  // Founder announcements are server-scheduled rather than clipi_notification rows.
  // A new pairing never replays events from before the consent time.
  await q(`INSERT OR IGNORE INTO pi_phone_delivery(link,event,created)
    SELECT l.id,'owner-notice:'||o.id,CAST(json_extract(o.document,'$.sendAt')/1000 AS INTEGER)
    FROM pi_phone_link l JOIN owner_admin_current o ON ${ownerEvent}`).run();
  // Terminal tombstones prevent re-enabled preferences from replaying suppressed alerts.
  await q(`UPDATE pi_phone_delivery SET attempted=-1 WHERE attempted=0
    AND NOT EXISTS(SELECT 1 ${eligible} AND p.link=pi_phone_delivery.link AND p.event=pi_phone_delivery.event)`).run();
  // Reserve an entire batch atomically, avoiding a separate D1 query per alert.
  const reservation=crypto.randomUUID();
  await q(`UPDATE pi_phone_delivery SET attempted=1,reservation=?
    WHERE rowid IN(SELECT p.rowid ${eligible} ORDER BY p.created,p.event LIMIT 80)`,reservation).run();
  // Recheck active consent, current account ownership and categories after reservation.
  const {results}=await q(`SELECT p.link,p.event,l.token,l.phone_uid,d.locale,COALESCE(n.kind,'ownerNotice') kind
    ${eligible.replace('p.attempted=0','p.attempted=1')} AND p.reservation=? ORDER BY p.created,p.event`,reservation).all();
  const accepted=results.filter(row=>expoToken.test(row.token));
  if(!accepted.length)return;
  const copy={
    message:['رسالة جديدة على نسخة Pi','New message in Clipi Pi'],
    comment:['تعليق جديد على نسخة Pi','New comment in Clipi Pi'],
    like:['تفاعل جديد على نسخة Pi','New reaction in Clipi Pi'],
    follow:['متابعة جديدة على نسخة Pi','New follow in Clipi Pi'],
    video:['فيديو جديد على نسخة Pi','New video in Clipi Pi'],
    audioLive:['غرفة صوتية على نسخة Pi','Live voice room in Clipi Pi'],
    videoLive:['بث مباشر على نسخة Pi','Live stream in Clipi Pi'],
    gift:['هدية في نسخة Pi','Gift in Clipi Pi'],
    invite:['دعوة في نسخة Pi','Invitation in Clipi Pi'],
    event:['حدث في نسخة Pi','Event in Clipi Pi'],
    ownerNotice:['إعلان في نسخة Pi','Announcement in Clipi Pi']
  };
  const payload=accepted.map(({token,phone_uid,locale,kind})=>({
    to:token,channelId:'clipi-social',sound:'default',priority:'high',ttl:600,
    title:copy[kind]?.[locale==='ar'?0:1]??'Clipi · Pi',
    body:locale==='ar'?'افتح كليبي في Pi Browser للاطلاع.':'Open Clipi in Pi Browser to check.',
    // No Pi account UID, sender, target, event ID, private message or content.
    data:{kind:'piRelay',recipient:phone_uid},
  }));
  const response=await postToExpo(env,send,'send',payload);
  if(!response.ok)return;
  const {data}=await response.json();
  if(!Array.isArray(data)||data.length!==accepted.length)return;
  const invalid=[],tickets=[];
  for(const [i,ticket] of data.entries()){
    const row=accepted[i];
    if(ticket?.details?.error==='DeviceNotRegistered')invalid.push({uid:row.phone_uid,token:row.token});
    if(ticket?.status==='ok'&&typeof ticket.id==='string')tickets.push({link:row.link,event:row.event,ticket:ticket.id});
  }
  if(invalid.length)await q(`DELETE FROM social_push_device WHERE EXISTS(SELECT 1 FROM json_each(?) r
    WHERE json_extract(r.value,'$.uid')=social_push_device.uid AND json_extract(r.value,'$.token')=social_push_device.token)`,JSON.stringify(invalid)).run();
  if(tickets.length)await q(`UPDATE pi_phone_delivery SET ticket=(SELECT json_extract(r.value,'$.ticket') FROM json_each(?) r
    WHERE json_extract(r.value,'$.link')=pi_phone_delivery.link AND json_extract(r.value,'$.event')=pi_phone_delivery.event),next=unixepoch()+900
    WHERE reservation=?`,JSON.stringify(tickets),reservation).run();
}

// Notifications are derived from server-validated writes, never a caller-supplied audience.
export const notificationOps=['notificationList','notificationRead','notificationReadAll','notificationSettings'];
const categories={like:'reactions',comment:'comments',follow:'follows',video:'videos',audioLive:'live',videoLive:'live',invite:'invites',message:'messages',gift:'gifts',event:'events',ownerNotice:'events'};
const labels={
 like:['إعجاب أو تفاعل جديد','New reaction'],comment:['تعليق أو رد جديد','New comment or reply'],follow:['متابع جديد','New follower'],
 video:['فيديو جديد','New video'],audioLive:['غرفة صوتية مباشرة','Live voice room'],videoLive:['بث فيديو مباشر','Live video'],
 invite:['دعوة إلى بث','Live invitation'],message:['رسالة جديدة','New message'],gift:['هدية جديدة','New gift'],event:['فعالية مباشرة','Live event']};
export const notificationCategorySql=column=>'CASE '+column+' '+Object.entries(categories).map(([kind,key])=>"WHEN '"+kind+"' THEN '"+key+"'").join(' ')+' END';
export const noticeUnblocked=(a,b)=>"NOT EXISTS(SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid="+a+" AND peer="+b+") OR (uid="+b+" AND peer="+a+")))";
const c='clipi_notification';
const audience=(recipient,actor,kind)=>recipient+"<>'' AND "+recipient+"<>"+actor+" AND "+noticeUnblocked(recipient,actor)+" AND NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid IN("+actor+","+recipient+"))"+
 " AND NOT EXISTS(SELECT 1 FROM clipi_notification_pref p WHERE p.uid="+recipient+" AND p.category="+notificationCategorySql(kind)+" AND p.enabled=0)"+
 " AND (SELECT COUNT(*) FROM "+c+" t WHERE t.uid="+recipient+" AND t.actor="+actor+" AND t.kind="+kind+" AND t.created>=unixepoch()-60)<12";
const insert=(key,kind,target,actor,recipient,from,where,kindForAudience=kind)=>"INSERT OR IGNORE INTO "+c+"(id,kind,target,actor,uid,created) SELECT "+key+","+kind+","+target+","+actor+","+recipient+",unixepoch() "+from+" WHERE ("+where+") AND "+audience(recipient,actor,kindForAudience);
const tr=(name,event,guard,statement)=>"CREATE TRIGGER IF NOT EXISTS clipi_notice_"+name+" "+event+(guard?" WHEN "+guard:"")+" BEGIN "+statement+"; END";
const key=(kind,...parts)=>"json_array('"+kind+"',"+parts.join(",")+")";
const gift=(table,recipient)=>tr(table,'AFTER INSERT ON '+table,'NEW.room NOT LIKE \'short/%\'',insert(key('gift','NEW.sender','NEW.nonce'),"'gift'",'NEW.room','NEW.sender','NEW.'+recipient,'','1'));
const owner='owner_admin_current n';
const founderId="'founder:'||n.id";
const recentFounder="n.section='notifications' AND n.enabled=1 AND n.archived=0"+
 " AND n.platform IN (?, 'both') AND json_extract(n.document,'$.sendAt') BETWEEN (unixepoch()-604800)*1000 AND unixepoch()*1000"+
 " AND (NULLIF(json_extract(n.document,'$.recipient'),'') IS NULL OR json_extract(n.document,'$.recipient')=?)";

export const notificationSchema=[
 "CREATE TABLE IF NOT EXISTS clipi_notification(id TEXT NOT NULL,uid TEXT NOT NULL,actor TEXT NOT NULL,kind TEXT NOT NULL,target TEXT NOT NULL,created INTEGER NOT NULL,read INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(uid,id))",
 "CREATE INDEX IF NOT EXISTS clipi_notification_page ON clipi_notification(uid,created DESC,id DESC)",
 "CREATE INDEX IF NOT EXISTS clipi_notification_rate ON clipi_notification(uid,actor,kind,created DESC)",
 "CREATE INDEX IF NOT EXISTS clipi_notification_expire ON clipi_notification(created)",
 "CREATE TABLE IF NOT EXISTS clipi_notification_pref(uid TEXT NOT NULL,category TEXT NOT NULL,enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),PRIMARY KEY(uid,category))",
 "CREATE TABLE IF NOT EXISTS clipi_founder_notice_read(uid TEXT NOT NULL,id TEXT NOT NULL,stamp INTEGER NOT NULL,PRIMARY KEY(uid,id))",
 tr('account_deleted','AFTER INSERT ON pi_account_deletion','',[
  'DELETE FROM clipi_notification WHERE uid=NEW.uid OR actor=NEW.uid',
  'DELETE FROM clipi_notification_pref WHERE uid=NEW.uid',
  'DELETE FROM clipi_founder_notice_read WHERE uid=NEW.uid',
  'DELETE FROM social_push_device WHERE uid=NEW.uid',
  'DELETE FROM social_push_delivery WHERE recipient=NEW.uid OR actor=NEW.uid'
 ].join('; ')),
 tr('like','AFTER INSERT ON short_like','',insert(key('like','NEW.uid','NEW.clip'),"'like'",'NEW.clip','NEW.uid','v.owner','FROM visible_short_clips v','v.id=NEW.clip')),
 tr('comment','AFTER INSERT ON short_comment','',insert(key('comment','NEW.uid','NEW.nonce'),"'comment'",'NEW.clip','NEW.uid','v.owner','FROM visible_short_clips v','v.id=NEW.clip')),
 tr('reply','AFTER INSERT ON short_comment','',
  insert(key('comment','NEW.uid','NEW.nonce'),"'comment'",'NEW.clip','NEW.uid','p.uid','FROM short_comment_meta m JOIN visible_short_comments p ON p.rowid=m.parent AND p.clip=m.clip JOIN visible_short_clips v ON v.id=p.clip','m.uid=NEW.uid AND m.nonce=NEW.nonce AND m.clip=NEW.clip')),
 tr('follow','AFTER INSERT ON short_follow','',insert(key('follow','NEW.viewer','NEW.owner'),"'follow'",'NEW.viewer','NEW.viewer','f.owner','FROM visible_short_follow f','f.viewer=NEW.viewer AND f.owner=NEW.owner')),
 tr('message','AFTER INSERT ON direct_message','',insert(key('message','NEW.id'),"'message'",'NEW.sender','NEW.sender','r.uid','FROM (SELECT CASE WHEN NEW.sender=NEW.low THEN NEW.high ELSE NEW.low END AS uid) r','NEW.sender IN(NEW.low,NEW.high)')),
 tr('video','AFTER UPDATE OF object_key ON short_clip',"OLD.object_key IS NULL AND NEW.object_key IS NOT NULL AND NEW.object_key NOT LIKE 'photos/%'",
  insert(key('video','NEW.id'),"'video'",'NEW.id','NEW.owner','f.viewer','FROM visible_short_follow f JOIN visible_short_clips v ON v.id=NEW.id','f.owner=NEW.owner')),
 tr('invite','AFTER INSERT ON broadcast_invite','',insert(key('invite','NEW.room','NEW.sender'),"'invite'",'NEW.room','NEW.sender','NEW.recipient','','1')),
 tr('event','AFTER UPDATE OF room ON live_event',"OLD.room='' AND NEW.room<>''",insert(key('event','NEW.id'),"'event'",'NEW.id','NEW.owner','r.uid','FROM live_reminder r','r.event=NEW.id')),
 tr('moral_gift','AFTER INSERT ON moral_support_activity',"NEW.delta<0 AND NEW.room IS NOT NULL AND NEW.recipient IS NOT NULL AND NEW.room NOT LIKE 'short/%'",insert(key('gift','NEW.uid','NEW.nonce'),"'gift'",'NEW.room','NEW.uid','NEW.recipient','','1')),
 gift('paid_room_gift','host'),gift('phone_trial_gift','recipient'),gift('diamond_gift','recipient'),gift('support_gift','recipient'),
 tr('more_push','AFTER INSERT ON clipi_notification',"NEW.kind IN ('invite','gift','event') OR (NEW.kind='comment' AND NOT EXISTS(SELECT 1 FROM short_clip where id=NEW.target AND owner=NEW.uid))",
 "INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created) SELECT NEW.id,token,NEW.uid,NEW.actor,NEW.kind,NEW.target,NEW.created FROM social_push_device WHERE uid=NEW.uid")
];
export const enqueueLiveNotification=(q,room,uid,type)=>q(insert(key('live','f.owner','?'),'?','?','f.owner','f.viewer','FROM visible_short_follow f','f.owner=?',type==='audio'?"'audioLive'":"'videoLive'"),room,type==='audio'?'audioLive':'videoLive',room,uid).run();
export const notificationVisibleSql="n.created>=unixepoch()-2592000 AND "+noticeUnblocked('n.uid','n.actor')+
 " AND NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid IN(n.actor,n.uid))"+
 " AND (n.kind<>'like' OR EXISTS(SELECT 1 FROM short_like l WHERE l.clip=n.target AND l.uid=n.actor))"+
 " AND (n.kind<>'comment' OR EXISTS(SELECT 1 FROM visible_short_comments v WHERE v.uid=n.actor AND v.clip=n.target AND n.id=json_array('comment',v.uid,v.nonce)))"+
 " AND (n.kind<>'message' OR (EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=n.uid AND owner=n.actor) AND EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=n.actor AND owner=n.uid)))"+
 " AND (n.kind NOT IN('like','comment','video') OR EXISTS(SELECT 1 FROM visible_short_clips v WHERE v.id=n.target))"+
 " AND (n.kind NOT IN('video','audioLive','videoLive') OR EXISTS(SELECT 1 FROM visible_short_follow f WHERE f.viewer=n.uid AND f.owner=n.actor))"+
 " AND (n.kind<>'invite' OR EXISTS(SELECT 1 FROM broadcast_invite i WHERE i.room=n.target AND i.recipient=n.uid AND i.dismissed=0))"+
 " AND (n.kind<>'event' OR EXISTS(SELECT 1 FROM live_event e WHERE e.id=n.target))";
const windowSql="WITH entries AS (SELECT id,kind,target,created,read,NULL document,(SELECT name FROM short_profile p WHERE p.uid=n.actor) actorName FROM clipi_notification n WHERE n.uid=? AND "+notificationVisibleSql+
 " UNION ALL SELECT "+founderId+",'event',n.id,CAST(json_extract(n.document,'$.sendAt')/1000 AS INTEGER),"+
 " EXISTS(SELECT 1 FROM clipi_founder_notice_read r WHERE r.uid=? AND r.id=n.id),n.document,NULL FROM "+owner+" WHERE "+recentFounder+
 " AND NOT EXISTS(SELECT 1 FROM clipi_notification_pref WHERE uid=? AND category='events' AND enabled=0)) ";
const allCategories=[...new Set(Object.values(categories))];
export async function notificationAccount(q,uid,edition,input,json,{locale='ar',db}={}){
 if((edition==='pi')!==uid.startsWith('pi:'))return json({error:'Not authorized'},403);
 const args=[uid,uid,edition,uid,uid];
 const validId=id=>typeof id==='string'&&id.length>0&&id.length<=480;
 if(input.op==='notificationSettings'){
   if(Object.hasOwn(input,'settings')){
     const map=input.settings;
     if(!map||typeof map!=='object'||Array.isArray(map)||Object.entries(map).some(([k,v])=>!allCategories.includes(k)||typeof v!=='boolean'))return json({error:'Invalid settings'},400);
     const writes=Object.entries(map).map(([k,v])=>q("INSERT INTO clipi_notification_pref(uid,category,enabled) VALUES(?,?,?) ON CONFLICT(uid,category) DO UPDATE SET enabled=excluded.enabled",uid,k,Number(v)));
     if(writes.length)await db.batch(writes);
   }
   const {results}=await q('SELECT category,enabled FROM clipi_notification_pref WHERE uid=?',uid).all();
   const settings=Object.fromEntries(allCategories.map(x=>[x,true]));
   for(const row of results)if(allCategories.includes(row.category))settings[row.category]=Boolean(row.enabled);
   return json({settings});
 }
 if(input.op==='notificationRead'||input.op==='notificationReadAll'){
   const all=input.op==='notificationReadAll',id=input.id;
   if(!all&&!validId(id))return json({error:'Invalid notification'},400);
   const writes=[
    q('UPDATE clipi_notification SET read=1 WHERE uid=?'+(all?'':' AND id=?'),...(all?[uid]:[uid,id])),
    q("INSERT OR IGNORE INTO clipi_founder_notice_read(uid,id,stamp) SELECT ?,n.id,unixepoch() FROM "+owner+" WHERE "+recentFounder+(all?'':" AND "+founderId+'=?'),...(all?[uid,edition,uid]:[uid,edition,uid,id]))
   ];
   await db.batch(writes);
   return json({ok:true});
 }
 const cursor=input.cursor??null;
 let cursorArgs=[];
 if(cursor!==null){
   try{cursorArgs=JSON.parse(cursor)}catch{return json({error:'Invalid cursor'},400)}
   if(typeof cursor!=='string'||cursor.length>1000||!Array.isArray(cursorArgs)||cursorArgs.length!==2||!Number.isSafeInteger(cursorArgs[0])||!validId(cursorArgs[1]))return json({error:'Invalid cursor'},400);
 }
 const [{results},count]=await Promise.all([
   q(windowSql+'SELECT * FROM entries'+(cursor?' WHERE (created,id)<(?,?)':'')+' ORDER BY created DESC,id DESC LIMIT 31',...args,...cursorArgs).all(),
   q(windowSql+'SELECT COUNT(*) unread FROM entries WHERE read=0',...args).first()
 ]);
 const en=locale!=='ar';
 const items=results.slice(0,30).map(({id,kind,target,created,read,document,actorName})=>{
   const notice=document?JSON.parse(document):null;
   const title=notice?.[en?'nameEn':'nameAr']??labels[kind]?.[Number(en)]??(en?'New notification':'إشعار جديد');
   const name=typeof actorName==='string'?actorName.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,64):'';
   return {id,kind,target,title,body:notice?.[en?'bodyEn':'bodyAr']??name,created:created*1000,read:Boolean(read)};
 });
 const last=results[29];
 return json({items,unread:count?.unread??0,nextCursor:results.length===31?JSON.stringify([last.created,last.id]):null});
}

import {dramaUrl} from './series-redirect.mjs';
import {isSuspended} from './moderation.mjs';
import {progressiveBucketPlayback} from './bucket-playback.mjs';
export const seriesPrefix='viewer-zero-private/';
const PRICE=5000000,KIND='viewer_zero_part',UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/,PAY=/^[A-Za-z0-9_-]{1,128}$/,TX=/^[a-f0-9]{64}$/i;
const titles=[['الاختفاء','The Disappearance'],['المنظمة','The Organization'],['الحقيقة','The Truth']];
export const seriesSlotOK=n=>Number.isInteger(n)&&n>=1&&n<=60;
const partOK=n=>Number.isInteger(n)&&n>=1&&n<=3;
const partFor=n=>Math.ceil(n/20);
const firstPaid=part=>part===1?3:(part-1)*20+1;
const free=n=>n<=2;
const now=()=>Math.floor(Date.now()/1000);
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
const response=(x,status=200,headers={})=>Response.json(x,{status,headers:{'Cache-Control':'private,no-store',...headers}});
const denied=()=>response({error:'غير متاح'},404);
const pending=()=>response({error:'الدفعة بانتظار التأكيد'},409);
const mismatch=()=>response({error:'الدفعة لا تطابق الطلب'},403);
export const seriesFounder=(env,uid)=>env.PI_GIFTS_NETWORK==='mainnet'&&typeof env.VIEWER_ZERO_FOUNDER_UID==='string'&&env.VIEWER_ZERO_FOUNDER_UID.startsWith('pi:')&&env.VIEWER_ZERO_FOUNDER_UID===uid;
const enabled=env=>seriesFounder(env,env.VIEWER_ZERO_FOUNDER_UID)&&env.PI_SHORTS_PRIVATE;
const schema=[
  `CREATE TABLE IF NOT EXISTS viewer_zero_episode(slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 60),job TEXT UNIQUE NOT NULL,owner TEXT NOT NULL,title TEXT NOT NULL,object_key TEXT UNIQUE NOT NULL,poster_key TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS viewer_zero_retired_public(clip TEXT PRIMARY KEY,slot INTEGER NOT NULL CHECK(slot BETWEEN 3 AND 60),job TEXT UNIQUE NOT NULL,source_key TEXT NOT NULL,owner TEXT NOT NULL,retired INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS viewer_zero_source_link(slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 60),job TEXT UNIQUE NOT NULL,clip TEXT UNIQUE NOT NULL,source_key TEXT NOT NULL)`,
  `CREATE TRIGGER IF NOT EXISTS viewer_zero_lock_source AFTER INSERT ON viewer_zero_source_link WHEN NEW.slot>2 BEGIN
    INSERT INTO viewer_zero_retired_public(clip,slot,job,source_key,owner,retired)
      SELECT NEW.clip,NEW.slot,NEW.job,NEW.source_key,e.owner,unixepoch() FROM viewer_zero_episode e
      JOIN short_clip c ON c.id=NEW.clip AND c.owner=e.owner AND c.object_key=NEW.source_key
      WHERE e.slot=NEW.slot AND e.job=NEW.job AND NOT EXISTS(SELECT 1 FROM short_stream WHERE clip=NEW.clip);
    SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'Series source changed') END;
    UPDATE short_clip SET object_key=NULL WHERE id=NEW.clip AND object_key=NEW.source_key
      AND owner=(SELECT owner FROM viewer_zero_episode WHERE slot=NEW.slot AND job=NEW.job);
    SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'Series source retirement failed') END;
  END`,
  `CREATE TRIGGER IF NOT EXISTS viewer_zero_source_unpublish AFTER DELETE ON viewer_zero_episode BEGIN DELETE FROM viewer_zero_source_link WHERE slot=OLD.slot AND job=OLD.job; END`,
  `CREATE TRIGGER IF NOT EXISTS viewer_zero_source_replace AFTER UPDATE OF job ON viewer_zero_episode WHEN OLD.job<>NEW.job BEGIN DELETE FROM viewer_zero_source_link WHERE slot=OLD.slot AND job=OLD.job; END`,
  `CREATE TABLE IF NOT EXISTS viewer_zero_job(id TEXT PRIMARY KEY,slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 60),base_job TEXT)`,
  `CREATE TABLE IF NOT EXISTS viewer_zero_order(id TEXT PRIMARY KEY,uid TEXT NOT NULL,part INTEGER NOT NULL CHECK(part BETWEEN 1 AND 3),price INTEGER NOT NULL CHECK(price=5000000),payment TEXT UNIQUE,txid TEXT UNIQUE,granted INTEGER,closed INTEGER NOT NULL DEFAULT 0)`,
  'CREATE UNIQUE INDEX IF NOT EXISTS viewer_zero_open ON viewer_zero_order(uid,part) WHERE closed=0',
  `CREATE TABLE IF NOT EXISTS viewer_zero_play(grant TEXT PRIMARY KEY,session TEXT NOT NULL,uid TEXT NOT NULL,slot INTEGER NOT NULL,job TEXT NOT NULL,expires INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS viewer_zero_play_expiry ON viewer_zero_play(expires)'
];
const stores=new WeakMap();
export function seriesStore(db){
  if(!stores.has(db))stores.set(db,db.batch(schema.map(sql=>db.prepare(sql))).catch(e=>{stores.delete(db);throw e}));
  return stores.get(db);
}
const token=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
const secretHash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const unlocked=async(db,uid,slot)=>free(slot)||!!await q(db,'SELECT 1 FROM viewer_zero_order WHERE uid=? AND part=? AND granted IS NOT NULL',uid,partFor(slot)).first();
const cancelled=p=>p.status?.cancelled===true||p.status?.user_cancelled===true;
const unsigned=p=>p.transaction===null&&p.status?.transaction_verified===false&&p.status?.developer_completed===false;
// The public Home catalogue intentionally projects no object keys, UID, or grants.
export async function viewerZeroHomeCards(env,uid=null){
 if(!enabled(env))return {cards:[]};
 const db=env.PI_GIFTS_DB;await seriesStore(db);
 const {results}=await q(db,`SELECT e.slot,e.title,CASE WHEN e.slot<=2 THEN l.clip END AS sourceClip
 FROM viewer_zero_episode e LEFT JOIN viewer_zero_source_link l ON l.slot=e.slot AND l.job=e.job
 WHERE e.owner=? AND e.object_key LIKE ? ORDER BY e.slot`,env.VIEWER_ZERO_FOUNDER_UID,seriesPrefix+'%').all();
 const owner=seriesFounder(env,uid);
 return {cards:await Promise.all(results.map(async row=>({id:'viewer-zero:'+row.slot,kind:'viewer-zero',slot:row.slot,part:partFor(row.slot),episode:(row.slot-1)%20+1,title:row.title,free:free(row.slot),locked:!owner&&!free(row.slot),...(!owner&&!free(row.slot)?{redirectUrl:dramaUrl(row.slot)}:{}),...(row.sourceClip?{sourceClip:row.sourceClip}:{})})))};
}
export async function viewerZeroGuestHome(env){return response(await viewerZeroHomeCards(env));}
async function linkPublicPost(env,uid,input){
 const db=env.PI_GIFTS_DB,slot=input.slot,clip=input.clip;
 if(!seriesSlotOK(slot)||!UUID.test(clip||''))return denied();
 const paid=!free(slot);
 if(paid&&input.retireSharedPublic!==true)return response({error:'يلزم تأكيد قفل نسخة الفيديو العامة في Pi والهاتف.',code:'SERIES_RETIRE_CONFIRM'},409);
 const current=await q(db,'SELECT e.job,l.clip FROM viewer_zero_episode e LEFT JOIN viewer_zero_source_link l ON l.slot=e.slot AND l.job=e.job WHERE e.slot=?',slot).first();
 if(current)return current.clip===clip?response({linked:true,slot,revision:current.job,retiredPublic:paid}):response({error:'الحلقة محجوزة بالفعل'},409);
 const source=await q(db,`SELECT id,title,object_key FROM visible_short_clips WHERE id=? AND owner=? AND object_key LIKE 'pi-display/%' AND NOT EXISTS(SELECT 1 FROM viewer_zero_source_link WHERE clip=?)`,clip,uid,clip).first();
 if(!source||!/^pi-display\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.mp4$/.test(source.object_key))return denied();
 const safePaid=clip!=='840715e8-739e-401c-824d-059ca0b8e210'&&source.object_key.startsWith('pi-display/'+clip+'/')&&!(await q(db,'SELECT 1 FROM short_stream WHERE clip=?',clip).first());
 if(paid&&!safePaid)return response({error:'لا يمكن تأمين نسخة سابقة خارج تخزين Pi. ارفع الحلقة مباشرة للقسم الخاص.',code:'SERIES_UNREVOCABLE_SOURCE'},409);
 const bucket=env.PI_SHORTS_PRIVATE,job=crypto.randomUUID(),key=seriesPrefix+job+'/'+crypto.randomUUID()+'.mp4',poster=key.replace(/\.mp4$/,'.jpg');
 const sourcePoster=source.object_key.replace(/\.mp4$/,'.jpg');
 const [video,cover]=await Promise.all([bucket.get(source.object_key),bucket.get(sourcePoster)]);
 if(!video?.body||!cover?.body)return denied();
 try{
   await bucket.put(key,video.body,{httpMetadata:{contentType:'video/mp4'}});
   await bucket.put(poster,cover.body,{httpMetadata:{contentType:'image/jpeg'}});
   const [head,coverHead]=await Promise.all([bucket.head(key),bucket.head(poster)]);
   if(!head||!coverHead||head.size!==video.size||coverHead.size!==cover.size)throw Error('Incomplete copy');
   const statements=[
     q(db,`INSERT OR IGNORE INTO viewer_zero_episode(slot,job,owner,title,object_key,poster_key)
     SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM visible_short_clips WHERE id=? AND owner=? AND object_key=?)
     AND NOT EXISTS(SELECT 1 FROM viewer_zero_source_link WHERE clip=?)
     AND NOT EXISTS(SELECT 1 FROM viewer_zero_retired_public WHERE clip=?)
     AND (?=0 OR NOT EXISTS(SELECT 1 FROM short_stream WHERE clip=?))`,slot,job,uid,source.title,key,poster,clip,uid,source.object_key,clip,clip,Number(paid),clip),
     q(db,`INSERT OR IGNORE INTO viewer_zero_source_link(slot,job,clip,source_key)
     SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM viewer_zero_episode WHERE slot=? AND job=? AND owner=?)`,slot,job,clip,source.object_key,slot,job,uid)
   ];
   await db.batch(statements);
   const linked=await q(db,'SELECT 1 FROM viewer_zero_episode e JOIN viewer_zero_source_link l ON l.slot=e.slot AND l.job=e.job WHERE e.slot=? AND e.job=? AND l.clip=?',slot,job,clip).first();
   if(linked&&(!paid||await q(db,'SELECT 1 FROM viewer_zero_retired_public r JOIN short_clip c ON c.id=r.clip WHERE r.clip=? AND r.job=? AND c.object_key IS NULL',clip,job).first()))return response({linked:true,slot,revision:job,retiredPublic:paid});
   // No successful link is deleted on an uncertain response; a concurrent link
   // cannot satisfy this new random job identity.
   const existing=await q(db,'SELECT job FROM viewer_zero_episode WHERE slot=? AND job=?',slot,job).first();
   if(existing)return response({error:'تحقق من حالة الحلقة قبل إعادة المحاولة.'},503);
 }catch(error){
   let committed;
   try{committed=await q(db,'SELECT e.job FROM viewer_zero_episode e JOIN viewer_zero_source_link l ON l.slot=e.slot AND l.job=e.job WHERE e.slot=? AND e.job=? AND l.clip=?',slot,job,clip).first();}
   catch{return response({error:'تعذّر تأكيد الربط. حدّث القائمة قبل إعادة المحاولة.'},503);}
   if(committed&&(!paid||await q(db,'SELECT 1 FROM viewer_zero_retired_public r JOIN short_clip c ON c.id=r.clip WHERE r.clip=? AND r.job=? AND c.object_key IS NULL',clip,job).first()))return response({linked:true,slot,revision:job,retiredPublic:paid});
   const remaining=await q(db,'SELECT 1 FROM viewer_zero_episode WHERE job=?',job).first().catch(()=>true);
   if(!remaining)await bucket.delete([key,poster]).catch(()=>{});return response({error:'تعذّر ربط الفيديو. حاول مجدداً.'},503);
 }
 await bucket.delete([key,poster]).catch(()=>{});
 return response({error:'تغيّر الفيديو أو الحلقة. حدّث القائمة.'},409);
}
export async function viewerZeroAccount(env,uid,input,request){
 if(!enabled(env)||typeof uid!=='string'||!uid.startsWith('pi:'))return denied();
 const {op,part,slot}=input,db=env.PI_GIFTS_DB,owner=seriesFounder(env,uid);
 await seriesStore(db);
 if(op==='viewerZeroHome')return response(await viewerZeroHomeCards(env,uid));
 if(op==='viewerZeroCandidates'){
   if(!owner||!seriesSlotOK(slot))return denied();
   const {results}=await q(db,`SELECT id,title,CASE WHEN id<>'840715e8-739e-401c-824d-059ca0b8e210' AND object_key LIKE 'pi-display/'||id||'/%'
     AND NOT EXISTS(SELECT 1 FROM short_stream WHERE clip=visible_short_clips.id) THEN 1 ELSE 0 END AS safePaid
     FROM visible_short_clips WHERE owner=? AND object_key LIKE 'pi-display/%'
     AND NOT EXISTS(SELECT 1 FROM viewer_zero_source_link WHERE clip=visible_short_clips.id)
     AND NOT EXISTS(SELECT 1 FROM viewer_zero_retired_public WHERE clip=visible_short_clips.id) ORDER BY rowid DESC LIMIT 100`,uid).all();
   return response({items:results.filter(r=>free(slot)||r.safePaid).map(({id,title})=>({id,title})),blocked:!free(slot)&&results.some(r=>!r.safePaid)});
 }
 if(op==='viewerZeroLink')return owner?linkPublicPost(env,uid,input):denied();
 if(op==='viewerZeroCatalog'){
   if(input.owner!==env.VIEWER_ZERO_FOUNDER_UID&&input.fromHome!==true)return response({visible:false});
   const [{results},orders]=await Promise.all([q(db,'SELECT slot,job,title FROM viewer_zero_episode WHERE owner=?',env.VIEWER_ZERO_FOUNDER_UID).all(),q(db,'SELECT part,granted,payment FROM viewer_zero_order WHERE uid=? AND closed=0',uid).all()]);
   const episodes=new Map(results.map(r=>[r.slot,r])),parts=new Map(orders.results.map(r=>[r.part,r]));
   return response({visible:true,founder:owner,parts:titles.map(([ar,en],i)=>({part:i+1,titleAr:ar,titleEn:en,price:5,unlocked:owner||!!parts.get(i+1)?.granted,pending:!!parts.get(i+1)?.payment&&!parts.get(i+1)?.granted,episodes:Array.from({length:20},(_,j)=>{
     const slot=i*20+j+1,ep=episodes.get(slot);return {slot,episode:j+1,free:free(slot),published:!!ep,locked:!(owner||free(slot)),...(!owner&&!free(slot)?{redirectUrl:dramaUrl(slot)}:{}),title:ep?.title||'',...(owner?{revision:ep?.job||null}:{})};
   })}))});
 }
 if(op==='viewerZeroUnpublish'){
   if(!owner||!seriesSlotOK(slot)||!UUID.test(input.revision||''))return denied();
   const existing=await q(db,'SELECT job,object_key FROM viewer_zero_episode WHERE slot=? AND owner=?',slot,uid).first();
   if(!existing||existing.job!==input.revision)return response({error:'تغيرت الحلقة'},409);
   const [removed]=await db.batch([
     q(db,`DELETE FROM viewer_zero_episode WHERE slot=? AND owner=? AND job=? AND (
       slot<=2 OR EXISTS(SELECT 1 FROM viewer_zero_episode e WHERE e.owner=? AND e.slot BETWEEN ? AND ? AND e.slot<>?)
       OR NOT EXISTS(SELECT 1 FROM viewer_zero_order o WHERE o.part=? AND o.payment IS NOT NULL AND o.granted IS NULL AND o.closed=0))`,
       slot,uid,input.revision,uid,firstPaid(partFor(slot)),partFor(slot)*20,slot,partFor(slot)),
     q(db,`INSERT OR IGNORE INTO pi_short_retired(object_key,clip,due) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM viewer_zero_episode WHERE object_key=?)`,existing.object_key,existing.job,now()+86400,existing.object_key)
   ]);
   return removed.meta.changes?response({unpublished:true}):response({error:'لا يمكن إخفاء آخر حلقة مدفوعة أثناء وجود دفعة معلّقة.'},409);
 }
 if(op==='viewerZeroPlay'){
   if(!seriesSlotOK(slot))return denied();
   const ep=await q(db,'SELECT job FROM viewer_zero_episode WHERE slot=? AND owner=?',slot,env.VIEWER_ZERO_FOUNDER_UID).first();
   if(!ep||!owner&&!free(slot))return denied();
   const value=token(),grant=token(),expires=now()+600;
   await q(db,'DELETE FROM viewer_zero_play WHERE grant IN (SELECT grant FROM viewer_zero_play WHERE expires<=? LIMIT 100)',now()).run();
   // Separate random identity-bound browser session cookie, no bearer in URL.
   await q(db,'INSERT INTO viewer_zero_play VALUES(?,?,?,?,?,?)',grant,await secretHash(value),uid,slot,ep.job,expires).run();
   return response({url:'/viewer-zero/media/'+slot+'/'+grant,poster:'/viewer-zero/media/'+slot+'/'+grant+'?poster=1',expires},200,
      {'Set-Cookie':'clipi_viewer_zero='+value+'; Path=/viewer-zero/media/; Max-Age=600; Secure; HttpOnly; SameSite=Strict'});
 }
 if(op==='viewerZeroQuote'){
   if(!partOK(part)||owner||!env.PI_NETWORK_API_KEY)return denied();
   const prior=await q(db,'SELECT id,granted,payment FROM viewer_zero_order WHERE uid=? AND part=? AND closed=0',uid,part).first();
   if(prior?.granted)return response({completed:true});
   if(!prior)return response({error:'شاهد الحلقات المدفوعة على DramaZivo',redirectUrl:dramaUrl(firstPaid(part))},404);
   const published=await q(db,'SELECT 1 FROM viewer_zero_episode WHERE owner=? AND slot BETWEEN ? AND ? LIMIT 1',env.VIEWER_ZERO_FOUNDER_UID,firstPaid(part),part*20).first();
   if(!published&&!prior?.payment)return denied();
   await q(db,'INSERT OR IGNORE INTO viewer_zero_order(id,uid,part,price) VALUES(?,?,?,?)',crypto.randomUUID(),uid,part,PRICE).run();
   const order=await q(db,'SELECT id,granted,payment FROM viewer_zero_order WHERE uid=? AND part=? AND closed=0',uid,part).first();
   return order?.granted?response({completed:true}):response({id:order.id,part,price:PRICE,payment:order.payment});
 }
 if(!['viewerZeroApprove','viewerZeroComplete','viewerZeroRestore','viewerZeroCancel'].includes(op)||owner||!env.PI_NETWORK_API_KEY)return denied();
 const {paymentId,accessToken}=input;
 if(!PAY.test(paymentId||'')||typeof accessToken!=='string'||!accessToken||accessToken.length>8192)return mismatch();
 const path='/payments/'+paymentId;
 async function pi(endpoint,body,session){
  const r=await fetch('https://api.minepi.com/v2'+endpoint,{method:body?'POST':'GET',headers:{Authorization:session?'Bearer '+session:'Key '+env.PI_NETWORK_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(10000),body:body?JSON.stringify(body):undefined});
  if(!r.ok)throw Error('Pi upstream');return r.json();
 }
 try{
   const [me,initial]=await Promise.all([pi('/me',null,accessToken),pi(path)]);let p=initial;
   const orderId=p.metadata?.order,orderPart=p.metadata?.part;
   const valid=x=>me.uid&&uid==='pi:'+me.uid&&x.identifier===paymentId&&x.user_uid===me.uid&&x.direction==='user_to_app'&&x.network==='Pi Network'&&x.amount===5&&x.metadata?.kind===KIND&&x.metadata?.order===orderId&&x.metadata?.part===orderPart&&x.status;
   if(!UUID.test(orderId||'')||!partOK(orderPart)||!valid(p))return mismatch();
   const order=await q(db,'SELECT * FROM viewer_zero_order WHERE id=? AND uid=? AND part=?',orderId,uid,orderPart).first();
   if(!order||order.closed||order.price!==PRICE||(order.payment&&order.payment!==paymentId))return mismatch();
   if(order.granted)return order.payment===paymentId&&order.txid===p.transaction?.txid?response({completed:true}):mismatch();
   if(cancelled(p)){
     if(!unsigned(p))return pending();
     await q(db,'UPDATE viewer_zero_order SET closed=1 WHERE id=? AND uid=? AND granted IS NULL AND (payment IS NULL OR payment=?)',orderId,uid,paymentId).run();
     return response({cancelled:true});
   }
   if(op==='viewerZeroCancel')return pending();
   if(op==='viewerZeroApprove'){
     const lock=await q(db,`UPDATE viewer_zero_order SET payment=? WHERE id=? AND uid=? AND closed=0 AND granted IS NULL AND (payment IS NULL OR payment=?)
        AND EXISTS(SELECT 1 FROM viewer_zero_episode WHERE owner=? AND slot BETWEEN ? AND ?)`,
        paymentId,orderId,uid,paymentId,env.VIEWER_ZERO_FOUNDER_UID,firstPaid(orderPart),orderPart*20).run();
     if(!lock.meta.changes)return pending();
     if(!p.status.developer_approved)await pi(path+'/approve',{});
     return response({approved:true});
   }
   if(order.payment!==paymentId)return pending();
   if(op==='viewerZeroRestore'&&input.closeUnpaid===true&&unsigned(p)){
     try{p=await pi(path+'/cancel',{});}catch{p=await pi(path);}
     if(!valid(p))return mismatch();
     if(cancelled(p)&&unsigned(p)){
       await q(db,'UPDATE viewer_zero_order SET closed=1 WHERE id=? AND payment=? AND granted IS NULL',orderId,paymentId).run();return response({cancelled:true});
     }
   }
   const txid=op==='viewerZeroRestore'?p.transaction?.txid:input.txid;
   if(!TX.test(txid||'')||cancelled(p)||!p.status.developer_approved||p.transaction?.txid&&p.transaction.txid!==txid)return pending();
   if(!p.status.developer_completed){try{p=await pi(path+'/complete',{txid});}catch{p=await pi(path);}}
   if(!valid(p)||p.transaction?.txid!==txid||p.transaction?.verified!==true||!p.status.developer_completed||!p.status.transaction_verified||cancelled(p))return pending();
   const done=await q(db,'UPDATE viewer_zero_order SET granted=COALESCE(granted,?),txid=? WHERE id=? AND payment=? AND closed=0 AND (txid IS NULL OR txid=?)',now(),txid,orderId,paymentId,txid).run();
   return done.meta.changes?response({completed:true}):pending();
 }catch{return response({error:'تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'},502);}
}
export const seriesStopPath=/^\/viewer-zero\/media\/end\/([a-f0-9]{64})$/;
function sessionCookie(request){return (request.headers.get('Cookie')||'').split(/;\s*/).find(s=>s.startsWith('clipi_viewer_zero='))?.slice(18)}
export async function viewerZeroStop(env,request,grant){
 const cookie=sessionCookie(request);
 if(!enabled(env)||!cookie||!/^[a-f0-9]{64}$/.test(cookie))return denied();
 const db=env.PI_GIFTS_DB;await seriesStore(db);
 await q(db,'DELETE FROM viewer_zero_play WHERE grant=? AND session=?',grant,await secretHash(cookie)).run();
 return response({closed:true});
}
export const seriesPlaybackPath=/^\/viewer-zero\/media\/([1-9][0-9]?)\/([a-f0-9]{64})$/;
export async function viewerZeroPlayback(env,request,slot,grant){
 if(!enabled(env)||!seriesSlotOK(slot))return denied();
 const cookie=sessionCookie(request);
 if(!cookie||!/^[a-f0-9]{64}$/.test(cookie))return denied();
 const db=env.PI_GIFTS_DB;await seriesStore(db);
 const row=await q(db,`SELECT p.uid,e.object_key,e.poster_key FROM viewer_zero_play p JOIN viewer_zero_episode e ON e.slot=p.slot AND e.job=p.job
  WHERE p.grant=? AND p.session=? AND p.slot=? AND p.expires>? AND e.owner=?`,grant,await secretHash(cookie),slot,now(),env.VIEWER_ZERO_FOUNDER_UID).first();
 if(!row||!seriesFounder(env,row.uid)&&!free(slot)||!row.object_key.startsWith(seriesPrefix)||await isSuspended((sql,...args)=>q(db,sql,...args),row.uid,env.CLIPI_OWNER_UID))return denied();
 const params=new URL(request.url).searchParams;
 if([...params.keys()].some(k=>k!=='poster'))return denied();
 if(params.get('poster')==='1'){
  const object=await (request.method==='HEAD'?env.PI_SHORTS_PRIVATE.head(row.poster_key):env.PI_SHORTS_PRIVATE.get(row.poster_key));
  return object?new Response(object.body??null,{headers:{'Content-Type':'image/jpeg','Content-Length':String(object.size),'Cache-Control':'private,no-store','Referrer-Policy':'no-referrer'}}):denied();
 }
 const r=await progressiveBucketPlayback(request,env.PI_SHORTS_PRIVATE,row.object_key);
 if(!r)return denied();
 const out=new Response(r.body,r);out.headers.set('Cache-Control','private,no-store');out.headers.set('Referrer-Policy','no-referrer');return out;
}

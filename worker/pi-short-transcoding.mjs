import {seriesStore,seriesFounder,seriesSlotOK,seriesPrefix} from './viewer-zero.mjs';
import {validateEditProject} from './short-edit-manifest.mjs';
import {getVideo,playback,removeVideo} from './video-storage.mjs';
import {bucketPlayback,progressiveBucketPlayback} from './bucket-playback.mjs';
import {boundedRequestText, readBoundedBytes, RequestBodyTooLarge} from './http-safety.mjs';
import {saveShortProfile} from './short-social.mjs';

const partSize = 8 * 1024 * 1024;
// Keep each chunk below Worker request limits and the final ETag list below 1 MiB.
const maxPartCount = 3840;
const uploadLimit = Math.min(partSize * maxPartCount, 8 * 1024 ** 3);
const retention = 7 * 86400;
const leaseDuration = 2 * 3600;
const initializationLease = 120;
const uploadIdleExpiry = 1800;
// The day field is retained solely for bounded reservation/tombstone cleanup;
// no daily count or byte limit is enforced. Admission depends on live backlog.
const globalLimit = 24;
const pressureThreshold = 12;
const concurrentLimit = 3;
const utcDay = time => Math.floor(time / 86400);
// Count queued encodes and cleanup, not just work with an encoder lease.
const activeJobs = "(state IN ('uploading','processing','cleaning','expired','preview_ready') OR (state='initializing' AND expires>?))";
const allActive = `(SELECT count(*) FROM pi_short_job WHERE ${activeJobs})`;
const ownerLimit = `CASE WHEN ${allActive}>=? THEN 1 ELSE ? END`;
const quotaExceeded = () => Response.json({error:'بانتظار توفر مساحة للرفع. سيبدأ الفيديو تلقائيًا.',code:'PI_SHORT_UPLOAD_QUOTA'}, {status:429,headers:{'Cache-Control':'no-store','Retry-After':'10'}});
const uploadExpired = () => reply({error:'انتهت جلسة رفع الفيديو. أعد محاولة الرفع.',code:'PI_SHORT_UPLOAD_EXPIRED'},409);
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const editPartPath=/^\/shorts\/editor-upload\/([0-9a-f-]{36})\/(\d{1,5})$/;
export const editSourcePath=/^\/shorts\/editor-source\/([0-9a-f-]{36})$/;
export const editPreviewPath=/^\/shorts\/editor-preview\/([0-9a-f-]{36})$/;
export const piShortPartPath = /^\/shorts\/pi-upload\/([0-9a-f-]{36})\/(\d{1,5})$/;
export const piDisplayPrefix = 'pi-display/';
const sourceKey = id => 'pi-original/' + id;
const displayKey = (id, lease, series=false) => (series?seriesPrefix:piDisplayPrefix) + id + '/' + lease + '.mp4';
export const piPosterKey = key => key.replace(/\.mp4$/, '.jpg');
const now = () => Math.floor(Date.now() / 1000);
const reply = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const fail = (error, status) => reply({error}, status);
const staleEdit=()=>reply({error:'تغير الفيديو. افتح النسخة الحالية.',code:'SHORT_EDIT_STALE'},409);
const invalid = () => fail('طلب رفع الفيديو غير صالح', 400);
const unavailable = () => fail('معالجة الفيديو غير متاحة مؤقتًا', 503);

const stores = new WeakMap();
function jobs(db) {
  if (!stores.has(db)) {
    stores.set(db, seriesStore(db).then(()=>db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_job (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, overlay TEXT NOT NULL, cues TEXT NOT NULL,
        size INTEGER NOT NULL, upload TEXT, state TEXT NOT NULL, changed INTEGER NOT NULL,
        lease TEXT, expires INTEGER NOT NULL DEFAULT 0, output TEXT, poster TEXT, original_deleted INTEGER NOT NULL DEFAULT 0
      )`),
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_edit (
        id TEXT PRIMARY KEY, edition TEXT NOT NULL CHECK(edition IN ('pi','android')),
        sources TEXT NOT NULL, manifest TEXT NOT NULL, preview_key TEXT, preview_size INTEGER
      )`),
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_replacement(id TEXT PRIMARY KEY,clip TEXT NOT NULL,base_key TEXT NOT NULL,edition TEXT NOT NULL)`),
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_retired(object_key TEXT PRIMARY KEY,clip TEXT NOT NULL,due INTEGER NOT NULL)`),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS viewer_zero_job_cleanup AFTER DELETE ON pi_short_job BEGIN DELETE FROM viewer_zero_job WHERE id=OLD.id; END`),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_replace_cleanup AFTER DELETE ON pi_short_job BEGIN DELETE FROM pi_short_replacement WHERE id=OLD.id; END`),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_edit_delete AFTER DELETE ON pi_short_job
        BEGIN DELETE FROM pi_short_edit WHERE id=OLD.id; END`),
      db.prepare('CREATE TABLE IF NOT EXISTS short_download_policy(clip TEXT PRIMARY KEY,allow_download INTEGER NOT NULL CHECK(allow_download IN (0,1)))'),
      db.prepare('CREATE TABLE IF NOT EXISTS pi_short_download_pending(id TEXT PRIMARY KEY,allow_download INTEGER NOT NULL CHECK(allow_download IN (0,1)))'),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_edit_discard AFTER UPDATE OF state ON pi_short_job
        WHEN NEW.state='discarded' BEGIN UPDATE pi_short_edit SET sources='[]',manifest='{}',preview_key=NULL,preview_size=NULL WHERE id=NEW.id;
        DELETE FROM pi_short_download_pending WHERE id=NEW.id; END`),
      db.prepare('CREATE TRIGGER IF NOT EXISTS pi_short_download_pending_cleanup AFTER DELETE ON pi_short_job BEGIN DELETE FROM pi_short_download_pending WHERE id=OLD.id; END'),
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_progress (
        id TEXT PRIMARY KEY, lease TEXT NOT NULL, percent INTEGER CHECK(percent BETWEEN 0 AND 99), at INTEGER NOT NULL
      )`),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_progress_job_cleanup AFTER DELETE ON pi_short_job
        BEGIN DELETE FROM pi_short_progress WHERE id=OLD.id; END`),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_progress_reset AFTER UPDATE OF state,lease ON pi_short_job
        WHEN NEW.state<>'processing' OR NEW.lease IS NOT OLD.lease
        BEGIN DELETE FROM pi_short_progress WHERE id=NEW.id; END`),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_progress_queue ON pi_short_job(state,lease,changed,id)'),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_pending ON pi_short_job(state, changed)'),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_owner ON pi_short_job(owner, changed DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_active_owner ON pi_short_job(owner,state,expires)'),
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_upload_reservation (
        id TEXT NOT NULL, owner TEXT NOT NULL, size INTEGER NOT NULL CHECK(size>0), day INTEGER NOT NULL, PRIMARY KEY(id,day)
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_daily_upload ON pi_short_upload_reservation(owner,day)'),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_reservation_expiry ON pi_short_upload_reservation(day,id)'),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_reserve_upload AFTER INSERT ON pi_short_job
        WHEN NEW.state='initializing'
        BEGIN INSERT INTO pi_short_upload_reservation(id,owner,size,day)
          VALUES(NEW.id,NEW.owner,NEW.size,CAST(NEW.changed/86400 AS INTEGER))
          ON CONFLICT(id,day) DO NOTHING; END`),
      db.prepare(`CREATE TRIGGER IF NOT EXISTS pi_short_reclaim_upload AFTER UPDATE OF lease ON pi_short_job
        WHEN OLD.state='initializing' AND NEW.state='initializing' AND OLD.lease<>NEW.lease
        BEGIN INSERT INTO pi_short_upload_reservation(id,owner,size,day)
          VALUES(NEW.id,NEW.owner,NEW.size,CAST(NEW.changed/86400 AS INTEGER))
          ON CONFLICT(id,day) DO NOTHING; END`)
    ])).catch(error => {
      stores.delete(db);
      throw error;
    }));
  }
  return stores.get(db);
}
const query = (db, sql, ...values) => db.prepare(sql).bind(...values);
const getJob = (db, id) => query(db, 'SELECT * FROM pi_short_job WHERE id=?', id).first();
function maxBytes(env) {
  const configured = Number(env.PI_SHORTS_MAX_BYTES);
  return Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured, uploadLimit) : uploadLimit;
}
const enabled = env => env.PI_GIFTS_NETWORK === 'mainnet' && env.PI_SHORTS_PRIVATE && env.PI_SHORTS_PROCESSOR_TOKEN;
const sizeOK = (size, env) => Number.isSafeInteger(size) && size > 0 && size <= maxBytes(env);

function validParts(parts, size) {
  return Array.isArray(parts) && parts.length === Math.ceil(size / partSize) &&
    parts.every((part, index) => part?.partNumber === index + 1 &&
      typeof part.etag === 'string' && /^[\x21-\x7e]{1,220}$/.test(part.etag));
}
async function bytes(request, maximum) {
  try {return await readBoundedBytes(request, maximum);}
  catch (error) {if (error instanceof RequestBodyTooLarge) return null; throw error;}
}
async function metadata(request) {
  try {return JSON.parse(await boundedRequestText(request, 1048576));}
  catch {return null;}
}
async function uploadPart(bucket, key, uploadId, request, number, size, beforeWrite) {
  const length = Math.min(partSize, size - (number - 1) * partSize);
  if (!Number.isInteger(number) || number < 1 || length < 1) return invalid();
  const body = await bytes(request, length);
  if (body?.length !== length) return invalid();
  if (beforeWrite && !await beforeWrite()) return uploadExpired();
  return reply(await bucket.resumeMultipartUpload(key, uploadId).uploadPart(number, body));
}
async function completeUpload(bucket, key, uploadId, parts, size) {
  if (!validParts(parts, size)) return false;
  let object = await bucket.head(key);
  if (!object) {
    try {object = await bucket.resumeMultipartUpload(key, uploadId).complete(parts);}
    catch (error) {
      object = await bucket.head(key);
      if (!object) throw error;
    }
  }
  return object.size === size;
}

export async function receivePiShortPart(env, uid, request, [, id, part], edition=null) {
  if (!enabled(env)) return unavailable();
  if (!idPattern.test(id)) return invalid();
  const db = env.PI_GIFTS_DB;
  await jobs(db);
  const row = await getJob(db, id);
  if (!row || row.owner !== uid) return fail('رفع الفيديو غير متاح',404);
  const edit=await query(db,'SELECT edition FROM pi_short_edit WHERE id=?',id).first();
  if(await query(db,'SELECT 1 FROM viewer_zero_job WHERE id=?',id).first()&&(!seriesFounder(env,uid)||edition!=='pi'))return fail('غير متاح',404);
  if(edition?edit?.edition!==edition:Boolean(edit))return fail('رفع الفيديو غير متاح',404);
  if (['expired','discarded'].includes(row.state)) return uploadExpired();
  if (row.state!=='uploading') return fail('رفع الفيديو غير متاح',404);
  const heartbeat = async () => (await query(db,`UPDATE pi_short_job SET changed=?
    WHERE id=? AND owner=? AND state='uploading' AND upload=?`,now(),id,uid,row.upload).run()).meta.changes>0;
  const result = await uploadPart(env.PI_SHORTS_PRIVATE, sourceKey(id), row.upload, request, Number(part), row.size,heartbeat);
  if (result.ok) await query(db, `UPDATE pi_short_job SET changed=?
    WHERE id=? AND owner=? AND state='uploading' AND upload=?`, now(), id, uid, row.upload).run();
  return result;
}

export async function piShortAccount(q, env, uid, input, editContext=null) {
  if (!enabled(env)) return input.op === 'shortPiStatus' ? reply({items:[]}) : unavailable();
  const db = env.PI_GIFTS_DB, bucket = env.PI_SHORTS_PRIVATE, time = now();
  await jobs(db);
  if (input.op === 'shortPiStatus') {
    const {results} = await query(db, `SELECT j.id,j.title,j.state,j.original_deleted,j.lease,j.output,j.expires,
      p.id AS tracked,p.percent,
      CASE WHEN j.state='processing' AND j.lease IS NULL THEN 1+(
        SELECT count(*) FROM pi_short_job ahead WHERE ahead.state='processing' AND ahead.lease IS NULL
        AND (ahead.changed<j.changed OR (ahead.changed=j.changed AND ahead.rowid<j.rowid))
      ) ELSE NULL END AS queuePosition
      FROM pi_short_job j LEFT JOIN pi_short_progress p ON p.id=j.id AND p.lease=j.lease
      WHERE j.owner=? AND NOT EXISTS(SELECT 1 FROM pi_short_edit e WHERE e.id=j.id) AND (
        j.state IN ('processing','cleaning','failed') OR (j.state='ready' AND j.changed>=?
        AND EXISTS (SELECT 1 FROM visible_short_clips c WHERE c.id=j.id)))
      ORDER BY j.changed DESC LIMIT 30`, uid, time - 86400).all();
    return reply({items: results.map(({id,title,state,original_deleted,lease,output,tracked,percent,queuePosition,expires})=>{
      const phase=state==='ready'?'ready':state==='failed'?'failed':state==='cleaning'||(lease&&expires<=time)?'recovering':
        !lease?'queued':output?'publishing':tracked?'encoding':'preparing';
      return {id,title,state:state==='cleaning'?'processing':state,phase,
        percent:phase==='ready'?100:phase==='encoding'?percent:null,
        queuePosition:phase==='queued'?queuePosition:null,canRetry:state==='failed'&&!original_deleted};
    })});
  }
  const {id} = input;
  if (typeof id !== 'string' || !idPattern.test(id)) return invalid();
  let row = await getJob(db, id);
  if (row && row.owner !== uid) return fail('الفيديو غير متاح', 404);
  const edit=await query(db,'SELECT * FROM pi_short_edit WHERE id=?',id).first();
  if(editContext?edit&&edit.edition!==editContext.edition:edit)return fail('الفيديو غير متاح',404);
  if(editContext&&row&&row.state!=='initializing'&&!edit)return fail('الفيديو غير متاح',404);
  if(editContext&&edit&&input.op==='shortPiBegin'&&row?.state!=='ready'&&
    (edit.sources!==editContext.sources||edit.manifest!==editContext.manifest||
     row.title!==String(input.title||'').trim().slice(0,100)))return invalid();
  if (input.op === 'shortPiBegin') {
    if (!sizeOK(input.size, env)) return fail('حجم الفيديو يتجاوز الحد المسموح للرفع', 413);
    if(input.allowDownload!==undefined&&typeof input.allowDownload!=='boolean')return invalid();
    const title = typeof input.title === 'string' ? input.title.trim().slice(0, 100) : '';
    const overlay = input.overlay ?? '', cues = input.cues ?? [];
    if (typeof overlay !== 'string' || overlay.length > 160 ||
        !Array.isArray(cues) || cues.length > 80 || cues.some((cue,index) =>
          !cue || !Number.isFinite(cue.at) || cue.at < 0 || cue.at > 86400 ||
          (index > 0 && cue.at <= cues[index - 1].at) ||
          typeof cue.text !== 'string' || !cue.text.trim() || cue.text.length > 160)) return invalid();
    if (row && row.size !== input.size) return invalid();
    if (row && ['expired','discarded'].includes(row.state)) return uploadExpired();
    if (row && row.state !== 'initializing') return reply({id,state:row.state,partSize});
    const init = crypto.randomUUID();
    let claimed;
    if (row) {
      // A timed-out initializer can be reclaimed once, with the same owner and size.
      // A new initialization after expiry preserves the owner/size tombstone.
      if (row.expires > time) return reply({error:'يجري تجهيز رفع الفيديو. أعد المحاولة بعد قليل.',code:'PI_SHORT_UPLOAD_INITIALIZING'},409);
      claimed = await query(db, `UPDATE pi_short_job SET lease=?,expires=?,changed=?
        WHERE id=? AND owner=? AND size=? AND state='initializing' AND expires<=?
        AND (SELECT count(*) FROM pi_short_job WHERE owner=? AND id<>? AND ${activeJobs})<${ownerLimit}
        AND ${allActive}<?`,
        init,time+initializationLease,time,id,uid,input.size,time,uid,id,time,time,pressureThreshold,concurrentLimit,time,globalLimit).run();
    } else {
      const reservation = await query(db,'SELECT owner,size FROM pi_short_upload_reservation WHERE id=? ORDER BY day DESC LIMIT 1',id).first();
      if (reservation && reservation.owner !== uid) return fail('الفيديو غير متاح',404);
      if (reservation && reservation.size !== input.size) return invalid();
      // One serialized D1 statement checks live capacity and claims the unique job
      // before storage allocation. The trigger retains an ownership tombstone.
      claimed = await query(db, `INSERT OR IGNORE INTO pi_short_job(id,owner,title,overlay,cues,size,state,changed,lease,expires)
        SELECT ?,?,?,?,?,?,'initializing',?,?,?
        WHERE (SELECT count(*) FROM pi_short_job WHERE owner=? AND ${activeJobs})<${ownerLimit}
        AND ${allActive}<?
        AND NOT EXISTS(SELECT 1 FROM pi_short_upload_reservation WHERE id=? AND (owner<>? OR size<>?))`,
        id,uid,title,overlay.trim(),JSON.stringify(cues.map(({at,text})=>({at,text:text.trim()}))),input.size,time,init,time+initializationLease,
        uid,time,time,pressureThreshold,concurrentLimit,time,globalLimit,id,uid,input.size).run();
    }
    if (!claimed.meta.changes) {
      row = await getJob(db,id);
      if (row && row.owner !== uid) return fail('الفيديو غير متاح',404);
      if (row && row.size !== input.size) return invalid();
      if (row && ['expired','discarded'].includes(row.state)) return uploadExpired();
      if (row?.state==='initializing' && row.expires>time)
        return reply({error:'يجري تجهيز رفع الفيديو. أعد المحاولة بعد قليل.',code:'PI_SHORT_UPLOAD_INITIALIZING'},409);
      if (row && row.state!=='initializing') return reply({id,state:row.state,partSize});
      return quotaExceeded();
    }
    let upload;
    try {
      await query(db,`INSERT OR IGNORE INTO pi_short_download_pending(id,allow_download)
        SELECT id,? FROM pi_short_job WHERE id=? AND owner=? AND lease=? AND state='initializing'`,Number(input.allowDownload===true),id,uid,init).run();
      if(editContext){
        await query(db,`INSERT OR IGNORE INTO pi_short_edit(id,edition,sources,manifest)
          SELECT id,?,?,? FROM pi_short_job WHERE id=? AND owner=? AND lease=? AND state='initializing'`,
          editContext.edition,editContext.sources,editContext.manifest,id,uid,init).run();
        if(editContext.series){
          await query(db,`INSERT OR IGNORE INTO viewer_zero_job(id,slot,base_job) SELECT id,?,? FROM pi_short_job WHERE id=? AND owner=? AND lease=? AND state='initializing'`,editContext.series.slot,editContext.series.base_job,id,uid,init).run();
          const series=await query(db,'SELECT slot,base_job FROM viewer_zero_job WHERE id=?',id).first();
          if(!series||series.slot!==editContext.series.slot||series.base_job!==editContext.series.base_job)return invalid();
        }
        if(editContext.replacement){
          await query(db,`INSERT OR IGNORE INTO pi_short_replacement(id,clip,base_key,edition)
            SELECT id,?,?,? FROM pi_short_job WHERE id=? AND owner=? AND lease=? AND state='initializing'`,
            editContext.replacement.clip,editContext.replacement.base_key,editContext.edition,id,uid,init).run();
        }
        const saved=await query(db,'SELECT edition,sources,manifest FROM pi_short_edit WHERE id=?',id).first();
        if(saved?.edition!==editContext.edition||saved.sources!==editContext.sources||saved.manifest!==editContext.manifest)return invalid();
      }
      await saveShortProfile(q,uid,input.profile);
      upload = await bucket.createMultipartUpload(sourceKey(id));
      const activated = await query(db, `UPDATE pi_short_job SET upload=?,state='uploading',changed=?,lease=NULL,expires=0
        WHERE id=? AND owner=? AND state='initializing' AND lease=? AND expires>?`,
        upload.uploadId,now(),id,uid,init,now()).run();
      if (activated.meta.changes) return reply({id,state:'uploading',partSize});
      // An expired claim cannot overwrite a newer initializer or upload.
      await upload.abort().catch(()=>{});
      return fail('انتهت مهلة تجهيز الرفع. أعد المحاولة.',409);
    } catch {
      // If the storage call failed ambiguously, retain the claim until its short
      // lease expires rather than immediately launching another multipart call.
      if (upload) {
        try {
          const current = await getJob(db,id);
          if (current?.owner===uid && current.upload===upload.uploadId && current.state==='uploading')
            return reply({id,state:'uploading',partSize});
          // Only abort if D1 confirms this upload is not attached to the job.
          if (!current || current.upload!==upload.uploadId) await upload.abort().catch(()=>{});
        } catch { /* Preserve a possibly committed upload when D1 is unavailable. */ }
      }
      return unavailable();
    }
  }
  if (!row) return fail('الفيديو غير متاح', 404);
  if (input.op === 'shortPiFinish') {
    if (['expired','discarded'].includes(row.state)) return uploadExpired();
    if (['processing','ready','failed','preview_ready'].includes(row.state)) return reply({id,state:row.state});
    if (row.state !== 'uploading' || !validParts(input.parts,row.size) || (input.allowDownload!==undefined&&typeof input.allowDownload!=='boolean')) return invalid();
    const currentUpload=await query(db,`UPDATE pi_short_job SET changed=?
      WHERE id=? AND owner=? AND state='uploading' AND upload=?`,now(),id,uid,row.upload).run();
    if(!currentUpload.meta.changes){
      const current=await getJob(db,id);
      if(current?.owner===uid&&['expired','discarded'].includes(current.state))return uploadExpired();
      return current?.owner===uid&&['processing','ready','failed','preview_ready'].includes(current.state)
        ? reply({id,state:current.state}) : fail('تغيّرت حالة الفيديو. حدّث الصفحة.',409);
    }
    if (!await completeUpload(bucket,sourceKey(id),row.upload,input.parts,row.size)) return invalid();
    const transition=query(db,`UPDATE pi_short_job SET state='processing', changed=?, upload=NULL
      WHERE id=? AND owner=? AND state='uploading' AND upload=?`,time,id,uid,row.upload);
    // A resumed upload may have a fresh, unchecked selection. Apply it in the
    // same transaction as the final upload transition, not after publication.
    const advanced=!edit&&typeof input.allowDownload==='boolean'
      ? (await db.batch([
        query(db,`INSERT INTO pi_short_download_pending(id,allow_download)
          SELECT id,? FROM pi_short_job WHERE id=? AND owner=? AND state='uploading' AND upload=?
          ON CONFLICT(id) DO UPDATE SET allow_download=excluded.allow_download`,Number(input.allowDownload),id,uid,row.upload),
        transition
      ]))[1]:await transition.run();
    if (advanced.meta.changes) return reply({id,state:'processing'},202);
    const current = await getJob(db,id);
    if(current?.owner===uid&&['expired','discarded'].includes(current.state))return uploadExpired();
    return current?.owner===uid&&['processing','ready','failed','preview_ready'].includes(current.state)
      ? reply({id,state:current.state}) : fail('تغيّرت حالة الفيديو. حدّث الصفحة.',409);
  }
  if (input.op === 'shortPiRetry') {
    if (row.state === 'processing') return reply({id,state:row.state});
    if (row.state !== 'failed' || row.original_deleted || !await bucket.head(sourceKey(id)))
      return fail('الملف الأصلي غير متاح. ارفع الفيديو من جديد.', 409);
    const result = await query(db, `UPDATE pi_short_job SET state='processing',changed=?,lease=NULL,expires=0
      WHERE id=? AND owner=? AND state='failed' AND original_deleted=0
      AND (SELECT count(*) FROM pi_short_job WHERE owner=? AND ${activeJobs})<${ownerLimit}
      AND ${allActive}<?`, time,id,uid,uid,time,time,pressureThreshold,concurrentLimit,time,globalLimit).run();
    if (result.meta.changes) return reply({id,state:'processing'},202);
    const current=await getJob(db,id);
    if(current?.owner===uid&&current.state==='processing') return reply({id,state:'processing'});
    return current?.owner===uid&&current.state==='failed'&&!current.original_deleted
      ? quotaExceeded() : fail('تغيّرت حالة الفيديو. حدّث الصفحة.',409);
  }
  return invalid();
}

async function removeOriginal(db, bucket, row) {
  await bucket.delete(sourceKey(row.id));
  await query(db, 'UPDATE pi_short_job SET original_deleted=1 WHERE id=? AND state=?', row.id, row.state).run();
}

async function clearAttempt(bucket, row, db) {
  if (!row.lease) return;
  const key = displayKey(row.id,row.lease,!!await query(db,'SELECT 1 FROM viewer_zero_job WHERE id=?',row.id).first());
  if (row.output) await bucket.resumeMultipartUpload(key, row.output).abort().catch(() => {});
  await bucket.delete([key, piPosterKey(key)]);
}

export async function startPiShortEncoder(env) {
  if (!enabled(env) || !env.PI_SHORTS_ENCODER) return;
  const db = env.PI_GIFTS_DB;
  await jobs(db);
  const pending = await query(db, `SELECT 1 FROM pi_short_job
    WHERE state='processing' AND lease IS NULL LIMIT 1`).first();
  if (!pending) return;
  const response = await env.PI_SHORTS_ENCODER.getByName('pi-video-encoder')
    .fetch('https://container.internal/start',{method:'POST'});
  if (!response.ok) throw Error('Pi video encoder did not start');
}

export async function cleanPiShorts(env) {
  if (!enabled(env)) return;
  const db = env.PI_GIFTS_DB, bucket = env.PI_SHORTS_PRIVATE, time = now();
  await jobs(db);
  const {results} = await query(db, `SELECT * FROM pi_short_job WHERE
    (state='ready' AND original_deleted=0)
    OR (state='processing' AND lease IS NOT NULL AND expires<?)
    OR (state IN ('failed','uploading','preview_ready') AND original_deleted=0 AND changed<?)
    OR (state='uploading' AND original_deleted=0 AND changed<?
      AND EXISTS(SELECT 1 FROM pi_short_upload_reservation r WHERE r.id=pi_short_job.id))
    OR (state='initializing' AND expires<=?)
    OR state IN ('expired','cleaning') LIMIT 10`,time,time-retention,time-uploadIdleExpiry,time).all();
  for (const row of results) {
    try {
      if (row.state === 'initializing') {
        await query(db,`DELETE FROM pi_short_job WHERE id=? AND state='initializing' AND lease=? AND expires<=?`,
          row.id,row.lease,time).run();
        continue;
      }
      if (row.state === 'processing' || row.state === 'cleaning') {
        const owned = row.state === 'cleaning' || (await query(db, `UPDATE pi_short_job SET state='cleaning'
          WHERE id=? AND state='processing' AND lease=? AND expires<?`, row.id, row.lease, time).run()).meta.changes;
        if (!owned) continue;
        await clearAttempt(bucket, row, db);
        await query(db, `UPDATE pi_short_job SET state='failed',changed=?,output=NULL,expires=0
          WHERE id=? AND state='cleaning' AND lease=?`, time, row.id, row.lease).run();
        continue;
      }
      if (row.state === 'ready') {
        await removeOriginal(db, bucket, row);
        continue;
      }
      const expired = row.state === 'expired' || (await query(db, `UPDATE pi_short_job SET state='expired'
        WHERE id=? AND state=? AND (changed<? OR (state='uploading' AND changed<?
        AND EXISTS(SELECT 1 FROM pi_short_upload_reservation r WHERE r.id=pi_short_job.id)))`,
        row.id,row.state,time-retention,time-uploadIdleExpiry).run()).meta.changes;
      if (!expired) continue;
      if (row.upload) await bucket.resumeMultipartUpload(sourceKey(row.id), row.upload).abort().catch(() => {});
      await clearAttempt(bucket, row, db);
      await bucket.delete(sourceKey(row.id));
      // Retain a terminal upload tombstone so a concurrent/stale cleanup
      // never deletes a fresh upload reusing this raw storage key.
      const edit=await query(db,'SELECT 1 FROM pi_short_edit WHERE id=?',row.id).first();
      if(edit)await query(db,`UPDATE pi_short_job SET state='discarded',original_deleted=1,title='',overlay='',cues='[]',changed=?,upload=NULL,lease=NULL,expires=0,output=NULL WHERE id=? AND state='expired'`,time,row.id).run();
      else if (row.upload) await query(db,`UPDATE pi_short_job SET state='discarded',original_deleted=1,
        title='',overlay='',cues='[]',changed=?,upload=NULL,lease=NULL,expires=0,output=NULL
        WHERE id=? AND state='expired' AND upload=?`,time,row.id,row.upload).run();
      else await query(db, `UPDATE pi_short_job SET state='failed',original_deleted=1,output=NULL
        WHERE id=? AND state='expired'`, row.id).run();
    } catch (error) {
      // Preserve each row's existing state/lease/tombstone and retry later.
      // One unavailable R2 object must not prevent cleanup of other jobs.
      console.warn('Clipi Pi video cleanup row failed',error?.name);
    }
  }
  // Old published bytes remain available to in-flight requests for a full day.
  // Immutable keys are never reused; only delete keys no longer referenced.
  const retired=await query(db,`SELECT object_key FROM pi_short_retired r WHERE due<=?
    AND NOT EXISTS(SELECT 1 FROM short_clip c WHERE c.object_key=r.object_key) AND NOT EXISTS(SELECT 1 FROM viewer_zero_episode e WHERE e.object_key=r.object_key) AND NOT EXISTS(SELECT 1 FROM viewer_zero_retired_public v WHERE v.source_key=r.object_key) LIMIT 10`,time).all();
  for(const {object_key:key} of retired.results)try{
    if(key.startsWith(piDisplayPrefix)||key.startsWith(seriesPrefix))await bucket.delete([key,piPosterKey(key)]);
    else if(key.startsWith('cloud/')){const result=await removeVideo(env.CLIP_MEDIA,key);if(!result.ok&&result.status!==404)continue;}
    else if(env.SHORT_VIDEOS)await env.SHORT_VIDEOS.delete(key);
    else continue;
    await query(db,'DELETE FROM pi_short_retired WHERE object_key=?',key).run();
  }catch{}
  // Compact discarded upload markers are retained for the same seven-day
  // window as the old raw objects, then removed in bounded batches.
  await query(db,`DELETE FROM pi_short_job WHERE id IN (SELECT id FROM pi_short_job
    WHERE state='discarded' AND changed<? LIMIT 100)`,time-retention).run();
  // Retain replay tombstones for the existing raw retention window.
  await query(db,`DELETE FROM pi_short_upload_reservation WHERE (id,day) IN (
    SELECT id,day FROM pi_short_upload_reservation r WHERE day<? AND NOT EXISTS
      (SELECT 1 FROM pi_short_job j WHERE j.id=r.id AND j.state IN ('initializing','uploading')) LIMIT 100)`,utcDay(time)-8).run();
}

export const piProcessingPath = '/internal/pi-short-processing/';
async function processorAuthenticated(request, env) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-zA-Z0-9_-]{32,128})$/)?.[1];
  if (!token || typeof env.PI_SHORTS_PROCESSOR_TOKEN !== 'string') return false;
  const encode = value => new TextEncoder().encode(value);
  const [left,right] = await Promise.all([token, env.PI_SHORTS_PROCESSOR_TOKEN]
    .map(value => crypto.subtle.digest('SHA-256', encode(value))));
  const b = new Uint8Array(right);
  return new Uint8Array(left).reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

export async function piShortProcessor(request, env, path) {
  if (!enabled(env) || !await processorAuthenticated(request, env)) return fail('غير متاح', 404);
  const db = env.PI_GIFTS_DB, bucket = env.PI_SHORTS_PRIVATE, time = now();
  await jobs(db);
  if (path === 'health' && request.method === 'POST') {
    await bucket.head('pi-processor-health');
    return reply({storage:true,encoder:Boolean(env.PI_SHORTS_ENCODER)});
  }
  if (path === 'claim' && request.method === 'POST') {
    const lease = crypto.randomUUID();
    const claimed = await query(db, `UPDATE pi_short_job SET lease=?,expires=?
      WHERE id=(SELECT id FROM pi_short_job WHERE state='processing' AND lease IS NULL ORDER BY changed,rowid LIMIT 1)
      RETURNING id,size`, lease, time + leaseDuration).first();
    if(!claimed)return reply({job:null});
    const edit=await query(db,'SELECT sources,manifest FROM pi_short_edit WHERE id=?',claimed.id).first();
    return reply({job:{...claimed,lease,partSize,...(edit?{edit:{sources:JSON.parse(edit.sources),manifest:JSON.parse(edit.manifest)}}:{})}});
  }
  const [id, action, part, extra] = path.split('/');
  const lease = request.headers.get('X-Clipi-Job-Lease');
  if (extra !== undefined || !idPattern.test(id) || !idPattern.test(lease || '')) return invalid();
  const row = await getJob(db, id);
  if (['ready','preview_ready'].includes(row?.state) && row.lease === lease && action === 'publish' && request.method === 'POST')
    return reply({id,state:row.state});
  if (!row || row.state !== 'processing' || row.lease !== lease || row.expires <= time)
    return fail('مهمة التحويل غير متاحة', 409);
  if(action==='progress'&&part===undefined&&request.method==='POST'){
    let data;try{data=JSON.parse(await boundedRequestText(request,256));}catch{return invalid();}
    if(!data||!Object.hasOwn(data,'percent')||Object.keys(data).length!==1||
      (data.percent!==null&&(!Number.isInteger(data.percent)||data.percent<0||data.percent>99)))return invalid();
    // Current authorized lease only. Retrying the same/older measurement
    // never regresses or refreshes the rate-limit clock; publishing is final.
    await query(db,`INSERT INTO pi_short_progress(id,lease,percent,at)
      SELECT id,lease,?,? FROM pi_short_job WHERE id=? AND lease=? AND state='processing' AND expires>? AND output IS NULL
      ON CONFLICT(id) DO UPDATE SET percent=excluded.percent,at=excluded.at
      WHERE pi_short_progress.lease=excluded.lease AND excluded.percent IS NOT NULL
      AND (pi_short_progress.percent IS NULL OR (pi_short_progress.at<=? AND excluded.percent>pi_short_progress.percent))`,
      data.percent,time,id,lease,time,time-10).run();
    return reply({received:true});
  }
  const key = displayKey(id,lease,!!await query(db,'SELECT 1 FROM viewer_zero_job WHERE id=?',id).first()), poster = piPosterKey(key);
  if (action === 'source' && request.method === 'GET') {
    const object = await bucket.get(sourceKey(id));
    return object ? new Response(object.body, {headers:{'Content-Length':String(object.size), 'Cache-Control':'no-store'}})
      : fail('الملف الأصلي غير متاح', 404);
  }
  if (action === 'output' && request.method === 'POST') {
    const upload = await bucket.createMultipartUpload(key, {httpMetadata:{contentType:'video/mp4'}});
    const update = await query(db, `UPDATE pi_short_job SET output=? WHERE id=? AND state='processing'
      AND lease=? AND output IS NULL`, upload.uploadId, id, lease).run();
    if (update.meta.changes) return reply({upload:upload.uploadId});
    await upload.abort().catch(() => {});
    const current = await getJob(db, id);
    return current?.lease === lease && current?.output ? reply({upload:current.output}) : invalid();
  }
  if (action === 'part' && part && /^\d{1,5}$/.test(part) && request.method === 'PUT') {
    const size = Number(request.headers.get('X-Clipi-Output-Size'));
    return row.output && sizeOK(size, env) ? uploadPart(bucket, key, row.output, request, Number(part), size) : invalid();
  }
  if (action === 'poster' && request.method === 'PUT') {
    const image = await bytes(request, 1024 * 1024);
    if (!image || image.length < 4 || image[0] !== 255 || image[1] !== 216) return invalid();
    await bucket.put(poster,image,{httpMetadata:{contentType:'image/jpeg'}});
    return reply({stored:true});
  }
  if (action === 'failed' && request.method === 'POST') {
    await clearAttempt(bucket, row, db);
    await query(db, `UPDATE pi_short_job SET state='failed', changed=?, output=NULL, expires=0
      WHERE id=? AND lease=? AND state='processing'`, time, id, lease).run();
    return reply({id,state:'failed'});
  }
  if (action === 'publish' && request.method === 'POST') {
    const data = await metadata(request);
    if (!row.output || !sizeOK(data?.size, env) || !await bucket.head(poster) ||
        !await completeUpload(bucket, key, row.output, data.parts, data.size)) return invalid();
    const edit=await query(db,'SELECT 1 FROM pi_short_edit WHERE id=?',id).first();
    if(edit){
      if(data.size>64*1024*1024)return invalid();
      const [,update]=await db.batch([
        query(db,`UPDATE pi_short_edit SET preview_key=?,preview_size=? WHERE id=?
          AND EXISTS(SELECT 1 FROM pi_short_job j WHERE j.id=pi_short_edit.id AND j.lease=? AND j.state='processing' AND j.expires>?)`,key,data.size,id,lease,now()),
        query(db,`UPDATE pi_short_job SET state='preview_ready',changed=?,output=NULL,poster=?
          WHERE id=? AND lease=? AND state='processing' AND expires>?
          AND EXISTS(SELECT 1 FROM pi_short_edit e WHERE e.id=? AND e.preview_key=?)`,time,poster,id,lease,now(),id,key)
      ]);
      if(!update.meta.changes&&(await getJob(db,id))?.state!=='preview_ready')return fail('مهمة التحويل غير متاحة',409);
      return reply({id,state:'preview_ready'});
    }
    const statements = [
      query(db, `INSERT INTO short_clip(id,owner,title,object_key)
        SELECT id,owner,title,? FROM pi_short_job
        WHERE id=? AND lease=? AND state='processing' AND expires>?`, key,id,lease,now()),
      query(db, `UPDATE pi_short_job SET state='ready',changed=?,output=NULL,poster=?
        WHERE id=? AND lease=? AND state='processing'
        AND EXISTS (SELECT 1 FROM short_clip WHERE id=? AND object_key=?)`, time,poster,id,lease,id,key),
      query(db, `INSERT OR IGNORE INTO short_download_policy(clip,allow_download)
        SELECT j.id,COALESCE(p.allow_download,0) FROM pi_short_job j JOIN short_clip c ON c.id=j.id
        LEFT JOIN pi_short_download_pending p ON p.id=j.id WHERE j.id=? AND j.lease=? AND j.state='ready'`, id,lease),
      query(db, `DELETE FROM pi_short_download_pending WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND lease=? AND state='ready')`,id,id,lease),
      query(db, `INSERT OR IGNORE INTO short_captions(clip,cues)
        SELECT j.id,j.cues FROM pi_short_job j JOIN short_clip c ON c.id=j.id
        WHERE j.id=? AND j.lease=? AND j.state='ready' AND j.cues<>'[]'`, id,lease),
      query(db, `INSERT OR IGNORE INTO short_overlay(clip,body)
        SELECT j.id,j.overlay FROM pi_short_job j JOIN short_clip c ON c.id=j.id
        WHERE j.id=? AND j.lease=? AND j.state='ready' AND j.overlay<>''`, id,lease)
    ];
    const [,update] = await db.batch(statements);
    if (!update.meta.changes && (await getJob(db,id))?.state !== 'ready')
      return fail('مهمة التحويل غير متاحة', 409);
    await removeOriginal(db,bucket,{id,state:'ready'}).catch(() => {});
    return reply({id,state:'ready'});
  }
  return invalid();
}


const canonical=value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?
  '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}':JSON.stringify(value);

function editorStatusRecord(row){
  const queued=row.state==='processing'&&!row.lease;
  const previewReady=row.state==='preview_ready'&&Boolean(row.preview_key);
  const state=row.state==='cleaning'?'processing':row.state;
  const phase=previewReady?'preview':state==='ready'?'ready':state==='failed'?'failed':state==='uploading'?'uploading':
    queued?'queued':row.output?'publishing':row.tracked?'encoding':'preparing';
  return {id:row.id,title:row.title,seriesSlot:row.seriesSlot??null,replaceClip:row.replaceClip??null,state,phase,percent:state==='ready'?100:phase==='encoding'?row.percent:null,
    queuePosition:queued?row.queuePosition:null,previewReady,
    ...(previewReady?{previewUrl:'/shorts/editor-preview/'+row.id,posterUrl:'/shorts/editor-preview/'+row.id+'?poster=1'}:{}),
    canRetry:state==='failed'&&!row.original_deleted,
    canCancel:['uploading','preview_ready','failed','expired'].includes(row.state)||queued};
}
const editorStatusProjection=`j.*,(SELECT slot FROM viewer_zero_job WHERE id=j.id) AS seriesSlot,(SELECT clip FROM pi_short_replacement WHERE id=j.id) AS replaceClip,e.preview_key,p.id AS tracked,p.percent,
  CASE WHEN j.state='processing' AND j.lease IS NULL THEN 1+(
    SELECT count(*) FROM pi_short_job a WHERE a.state='processing' AND a.lease IS NULL
    AND (a.changed<j.changed OR (a.changed=j.changed AND a.rowid<j.rowid))
  ) ELSE NULL END AS queuePosition`;
const replacementRevision=async key=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,'0')).join('');
async function editablePublished(db,uid,edition,clip){
  if(typeof clip!=='string'||!idPattern.test(clip))return null;
  const row=await query(db,`SELECT c.id,c.owner,c.title,c.object_key,COALESCE(d.allow_download,1) AS allowDownload,
    (SELECT e.edition FROM pi_short_edit e WHERE e.id=c.id) AS originalEdition,
    (SELECT r.edition FROM pi_short_replacement r JOIN pi_short_job j ON j.id=r.id
      WHERE r.clip=c.id AND j.state='ready' AND c.object_key LIKE 'pi-display/'||r.id||'/%' LIMIT 1) AS editedEdition
    FROM visible_short_clips c LEFT JOIN short_download_policy d ON d.clip=c.id WHERE c.id=? AND c.owner=?`,clip,uid).first();
  if(!row?.object_key||row.object_key.startsWith('photos/')||((row.editedEdition||row.originalEdition)&& (row.editedEdition||row.originalEdition)!==edition))return null;
  if(edition==='android'&&uid.startsWith('pi:')||edition==='pi'&&!uid.startsWith('pi:'))return null;
  return row;
}
async function originalResponse(env,row,request){
  const key=row.object_key;
  if(key.startsWith(piDisplayPrefix))return progressiveBucketPlayback(request,env.PI_SHORTS_PRIVATE,key);
  if(key.startsWith('cloud/'))return env.CLIP_MEDIA?getVideo(env.CLIP_MEDIA,key,request):null;
  const bucket=env.SHORT_VIDEOS,head=await bucket?.head(key);
  if(!head)return null;
  const spec=playback(request,head.size);
  return spec instanceof Response?spec:bucketPlayback(request,bucket,key,head,spec);
}
export async function serveEditSource(env,uid,edition,clip,request){
  if(!enabled(env))return unavailable();
  const db=env.PI_GIFTS_DB;await jobs(db);
  const row=await editablePublished(db,uid,edition,clip);
  if(!row||new URL(request.url).searchParams.get('revision')!==await replacementRevision(row.object_key))return fail('الفيديو غير متاح أو تغير',404);
  const media=await originalResponse(env,row,request);
  if(!media)return fail('الفيديو غير متاح',404);
  const result=new Response(media.body,media);result.headers.set('Cache-Control','private,no-store');return result;
}
async function existingClipInfo(env,uid,edition,clip){
  const row=await editablePublished(env.PI_GIFTS_DB,uid,edition,clip);
  if(!row)return fail('الفيديو غير متاح',404);
  const revision=await replacementRevision(row.object_key);
  const url='/shorts/editor-source/'+clip+'?revision='+revision;
  const head=await originalResponse(env,row,new Request('https://clipi.internal'+url,{method:'HEAD'}));
  const size=Number(head?.headers.get('Content-Length'));
  if(!head?.ok||!sizeOK(size,env))return fail('ملف الفيديو غير متاح',409);
  const db=env.PI_GIFTS_DB;
  const overlay=(await query(db,'SELECT body FROM short_overlay WHERE clip=?',clip).first())?.body||'';
  let cues=[];try{cues=JSON.parse((await query(db,'SELECT cues FROM short_captions WHERE clip=?',clip).first())?.cues||'[]');}catch{}
  return reply({url,size,duration:null,revision,title:row.title,allowDownload:row.allowDownload!==0,overlay,cues});
}
export async function shortEditAccount(q,env,uid,input,edition){
  if(!enabled(env)||!['pi','android'].includes(edition))return unavailable();
  const {id,op}=input,db=env.PI_GIFTS_DB,bucket=env.PI_SHORTS_PRIVATE,time=now();
  await jobs(db);
  if(op==='shortEditSource')return existingClipInfo(env,uid,edition,input.clip);
  if(op==='shortEditList'){
    const {results}=await query(db,`SELECT ${editorStatusProjection}
      FROM pi_short_job j JOIN pi_short_edit e ON e.id=j.id LEFT JOIN pi_short_progress p ON p.id=j.id AND p.lease=j.lease
      WHERE j.owner=? AND e.edition=? AND (j.state IN ('uploading','processing','cleaning','preview_ready') OR (j.state='failed' AND j.original_deleted=0))
      ORDER BY j.changed DESC LIMIT 24`,uid,edition).all();
    return reply({items:results.filter(r=>r.seriesSlot==null||seriesFounder(env,uid)&&edition==='pi').map(editorStatusRecord)});
  }
  if(typeof id!=='string'||!idPattern.test(id))return invalid();
  const row=await getJob(db,id),edit=await query(db,'SELECT * FROM pi_short_edit WHERE id=?',id).first();
  if(row&&row.owner!==uid||edit&&edit.edition!==edition)return fail('الفيديو غير متاح',404);
  const replacement=await query(db,'SELECT * FROM pi_short_replacement WHERE id=?',id).first();
  const series=await query(db,'SELECT * FROM viewer_zero_job WHERE id=?',id).first();
  if(series&&(!seriesFounder(env,uid)||edition!=='pi'))return fail('غير متاح',404);
  const targetId=replacement?.clip||id;
  if(op==='shortEditBegin'){
    let replace=null,seriesContext=null;
    if(input.seriesSlot!==undefined||input.seriesRevision!==undefined){
      if(!seriesFounder(env,uid)||edition!=='pi'||!seriesSlotOK(input.seriesSlot)||input.replaceClip!==undefined||replacement)return fail('غير متاح',404);
      const current=await query(db,'SELECT job FROM viewer_zero_episode WHERE slot=?',input.seriesSlot).first();
      const base=input.seriesRevision??null;
      if(base!==null&&!idPattern.test(base))return invalid();
      if(series&&(series.slot!==input.seriesSlot||series.base_job!==base))return invalid();
      if(row?.state==='ready'&&series)return reply({id,state:'ready',partSize});
      if((current?.job??null)!==base||row&&edit&&!series)return staleEdit();
      seriesContext={slot:input.seriesSlot,base_job:base};input={...input,allowDownload:false};
    }else if(series)return invalid();

    if(input.replaceClip!==undefined||input.replaceRevision!==undefined){
      const target=await editablePublished(db,uid,edition,input.replaceClip);
      if(!target||input.replaceClip===id)return fail('الفيديو غير متاح',404);
      if(replacement&&replacement.clip!==target.id)return invalid();
      if(row?.state==='ready'&&replacement)return reply({id,state:'ready',partSize});
      if(input.replaceRevision!==await replacementRevision(target.object_key)||replacement&&replacement.base_key!==target.object_key)return staleEdit();
      if(row&&edit&&!replacement)return invalid();
      replace={clip:target.id,base_key:target.object_key};
    }else if(replacement)return invalid();
    if(!sizeOK(input.size,env)||!validateEditProject(input.sources,input.manifest,input.size))return invalid();
    if(['expired','discarded'].includes(row?.state))return uploadExpired();
    if(row?.state==='ready'&&edit)return await query(db,'SELECT 1 FROM visible_short_clips WHERE id=? AND owner=?',targetId,uid).first()?reply({id,state:'ready',partSize}):fail('الفيديو غير متاح',404);
    // Download permission is not part of the rendered image. A reopened
    // upload may select a different value at final publication; legacy clients
    // still retain a literal boolean selected at Begin when Publish omits it.
    if(input.allowDownload!==undefined&&typeof input.allowDownload!=='boolean')return invalid();
    return piShortAccount(q,env,uid,{...input,op:'shortPiBegin',overlay:'',cues:[]},
      {edition,sources:canonical(input.sources),manifest:canonical(input.manifest),replacement:replace,series:seriesContext});
  }
  if(!row||!edit)return fail('الفيديو غير متاح',404);
  if(op==='shortEditFinish'||op==='shortEditRetry')return piShortAccount(q,env,uid,
    {...input,op:op==='shortEditFinish'?'shortPiFinish':'shortPiRetry'},{edition});
  if(op==='shortEditStatus'){
    if(['expired','discarded','initializing'].includes(row.state))return row.state==='initializing'?reply({id,state:'uploading',phase:'uploading',percent:null,previewReady:false,canRetry:false,queuePosition:null}):uploadExpired();
    if(row.state==='ready'&&!series&&!await query(db,'SELECT 1 FROM visible_short_clips WHERE id=? AND owner=?',targetId,uid).first())return fail('الفيديو غير متاح',404);
    const record=await query(db,`SELECT ${editorStatusProjection} FROM pi_short_job j JOIN pi_short_edit e ON e.id=j.id
      LEFT JOIN pi_short_progress p ON p.id=j.id AND p.lease=j.lease WHERE j.id=? AND j.owner=? AND e.edition=?`,id,uid,edition).first();
    return record?reply(editorStatusRecord(record)):fail('الفيديو غير متاح',404);
  }
  if(op==='shortEditCancel'){
    if(row.state==='ready'||row.state==='processing'&&row.lease||row.state==='cleaning'||row.state==='initializing')return fail('انتظر اكتمال المعالجة أولاً',409);
    if(row.state==='discarded')return reply({cancelled:true});
    const claimed=await query(db,`UPDATE pi_short_job SET state='expired' WHERE id=? AND owner=?
      AND (state IN ('uploading','preview_ready','failed','expired') OR (state='processing' AND lease IS NULL))`,id,uid).run();
    if(!claimed.meta.changes)return fail('تغيّرت حالة الفيديو',409);
    if(row.upload)await bucket.resumeMultipartUpload(sourceKey(id),row.upload).abort().catch(()=>{});
    await clearAttempt(bucket,row,db);
    await bucket.delete(sourceKey(id));
    await query(db,`UPDATE pi_short_job SET state='discarded',original_deleted=1,title='',overlay='',cues='[]',changed=?,upload=NULL,lease=NULL,expires=0,output=NULL WHERE id=? AND state='expired'`,time,id).run();
    return reply({cancelled:true});
  }
  if(op==='shortEditPublish'){
    if(input.allowDownload!==undefined&&typeof input.allowDownload!=='boolean')return invalid();
    if(row.state==='ready'&&series)return reply({id,clip:{id},seriesSlot:series.slot,state:'ready'});
    if(row.state==='ready')return await query(db,'SELECT 1 FROM visible_short_clips WHERE id=? AND owner=?',targetId,uid).first()?reply({id,clip:{id:targetId},state:'ready'}):fail('الفيديو غير متاح',404);
    if(row.state!=='preview_ready'||!edit.preview_key||!row.poster||!await bucket.head(edit.preview_key)||!await bucket.head(row.poster))return fail('المعاينة غير جاهزة للنشر',409);
    if(series){
      if(!edit.preview_key.startsWith(seriesPrefix)||!seriesFounder(env,uid))return fail('غير متاح',404);
      const current=await query(db,'SELECT job,object_key FROM viewer_zero_episode WHERE slot=?',series.slot).first();
      if((current?.job??null)!==series.base_job)return (await getJob(db,id))?.state==='ready'?reply({id,clip:{id},seriesSlot:series.slot,state:'ready'}):staleEdit();
      const title=row.title||'Viewer Zero · '+Math.ceil(series.slot/20)+' / '+(((series.slot-1)%20)+1);
      const [updated]=await db.batch([
        current?query(db,`UPDATE viewer_zero_episode SET job=?,title=?,object_key=?,poster_key=? WHERE slot=? AND job=? AND owner=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND owner=? AND state='preview_ready')`,id,title,edit.preview_key,row.poster,series.slot,current.job,uid,id,uid):
          query(db,`INSERT OR IGNORE INTO viewer_zero_episode(slot,job,owner,title,object_key,poster_key) SELECT ?,id,owner,?,?,poster FROM pi_short_job WHERE id=? AND owner=? AND state='preview_ready'`,series.slot,title,edit.preview_key,id,uid),
        query(db,`UPDATE pi_short_job SET state='ready',changed=? WHERE id=? AND owner=? AND state='preview_ready' AND EXISTS(SELECT 1 FROM viewer_zero_episode WHERE slot=? AND job=? AND object_key=?)`,time,id,uid,series.slot,id,edit.preview_key),
        query(db,`INSERT OR IGNORE INTO pi_short_retired(object_key,clip,due) SELECT ?,?,? WHERE ? IS NOT NULL AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,current?.object_key??null,id,time+86400,current?.object_key??null,id),
        query(db,`UPDATE pi_short_edit SET sources='[]',manifest='{}',preview_key=NULL,preview_size=NULL WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,id,id),
        query(db,`DELETE FROM pi_short_download_pending WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,id,id)
      ]);
      if(!updated.meta.changes&&(await getJob(db,id))?.state!=='ready')return staleEdit();
      await removeOriginal(db,bucket,{id,state:'ready'}).catch(()=>{});
      return reply({id,clip:{id},seriesSlot:series.slot,state:'ready'});
    }
    if(replacement){
      const current=await editablePublished(db,uid,edition,replacement.clip);
      if(!current||current.object_key!==replacement.base_key)return (await getJob(db,id))?.state==='ready'?reply({id,clip:{id:targetId},state:'ready'}):staleEdit();
      const [updated]=await db.batch([
        query(db,`UPDATE short_clip SET object_key=? WHERE id=? AND owner=? AND object_key=?
          AND EXISTS(SELECT 1 FROM pi_short_job j JOIN pi_short_edit e ON e.id=j.id WHERE j.id=? AND j.owner=? AND j.state='preview_ready' AND e.edition=? AND e.preview_key=?)
          AND EXISTS(SELECT 1 FROM visible_short_clips WHERE id=short_clip.id)`,edit.preview_key,targetId,uid,replacement.base_key,id,uid,edition,edit.preview_key),
        query(db,`UPDATE pi_short_job SET state='ready',changed=? WHERE id=? AND owner=? AND state='preview_ready'
          AND EXISTS(SELECT 1 FROM short_clip WHERE id=? AND owner=? AND object_key=?)`,time,id,uid,targetId,uid,edit.preview_key),
        query(db,`UPDATE short_stream SET due=? WHERE clip=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,time+86400,targetId,id),
        query(db,`INSERT OR IGNORE INTO pi_short_retired(object_key,clip,due) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,replacement.base_key,targetId,time+86400,id),
        query(db,`UPDATE pi_short_edit SET sources='[]',manifest='{}',preview_key=NULL,preview_size=NULL WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,id,id),
        query(db,`DELETE FROM pi_short_download_pending WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job WHERE id=? AND state='ready')`,id,id)
      ]);
      if(!updated.meta.changes&&(await getJob(db,id))?.state!=='ready')return staleEdit();
      await removeOriginal(db,bucket,{id,state:'ready'}).catch(()=>{});
      return reply({id,clip:{id:targetId},state:'ready'});
    }
    // The catalog and creator's download policy become visible atomically,
    // only after explicit approval of the actual rendered private preview.
    const [,changed]=await db.batch([
      query(db,`INSERT INTO short_clip(id,owner,title,object_key)
        SELECT j.id,j.owner,j.title,e.preview_key FROM pi_short_job j JOIN pi_short_edit e ON e.id=j.id
        WHERE j.id=? AND j.owner=? AND j.state='preview_ready' AND e.edition=?`,id,uid,edition),
      query(db,`UPDATE pi_short_job SET state='ready',changed=? WHERE id=? AND owner=? AND state='preview_ready'
        AND EXISTS(SELECT 1 FROM short_clip c WHERE c.id=pi_short_job.id AND c.owner=?)`,time,id,uid,uid),
      query(db,`INSERT OR IGNORE INTO short_download_policy(clip,allow_download)
        SELECT j.id,COALESCE(?,p.allow_download,0) FROM pi_short_job j LEFT JOIN pi_short_download_pending p ON p.id=j.id WHERE j.id=? AND j.owner=? AND j.state='ready'`,typeof input.allowDownload==='boolean'?Number(input.allowDownload):null,id,uid),
      query(db,`DELETE FROM pi_short_download_pending WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job j WHERE j.id=? AND j.owner=? AND j.state='ready')`,id,id,uid),
      query(db,`UPDATE pi_short_edit SET sources='[]',manifest='{}',preview_key=NULL,preview_size=NULL
        WHERE id=? AND EXISTS(SELECT 1 FROM pi_short_job j WHERE j.id=? AND j.owner=? AND j.state='ready')`,id,id,uid)
    ]);
    if(!changed.meta.changes&&(await getJob(db,id))?.state!=='ready')return fail('تعذّر نشر المعاينة',409);
    await removeOriginal(db,bucket,{id,state:'ready'}).catch(()=>{});
    return reply({id,clip:{id:targetId},state:'ready'});
  }
  return invalid();
}

export async function serveEditPreview(env,uid,edition,id,request){
  if(!enabled(env)||!idPattern.test(id))return fail('غير متاح',404);
  const db=env.PI_GIFTS_DB,bucket=env.PI_SHORTS_PRIVATE;
  await jobs(db);
  if(await query(db,'SELECT 1 FROM viewer_zero_job WHERE id=?',id).first()&&(!seriesFounder(env,uid)||edition!=='pi'))return fail('غير متاح',404);
  const row=await query(db,`SELECT e.preview_key,j.poster FROM pi_short_edit e JOIN pi_short_job j ON j.id=e.id
    WHERE j.id=? AND j.owner=? AND e.edition=? AND j.state='preview_ready'`,id,uid,edition).first();
  if(!row?.preview_key)return fail('المعاينة غير متاحة',404);
  const params=new URL(request.url).searchParams;
  if(params.get('poster')==='1'){
    const image=await(request.method==='HEAD'?bucket.head(row.poster):bucket.get(row.poster));
    return image?new Response(request.method==='HEAD'?null:image.body,{headers:{'Content-Type':'image/jpeg','Content-Length':String(image.size),'Cache-Control':'private,no-store'}}):fail('المعاينة غير متاحة',404);
  }
  return await progressiveBucketPlayback(request,bucket,row.preview_key)||fail('المعاينة غير متاحة',404);
}

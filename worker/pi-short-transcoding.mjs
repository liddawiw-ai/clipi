import {boundedRequestText, readBoundedBytes, RequestBodyTooLarge} from './http-safety.mjs';
import {saveShortProfile} from './short-social.mjs';

const partSize = 8 * 1024 * 1024;
// Keep each chunk below Worker request limits and the final ETag list below 1 MiB.
const maxPartCount = 3840;
const uploadLimit = partSize * maxPartCount;
const retention = 7 * 86400;
const leaseDuration = 2 * 3600;
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const piShortPartPath = /^\/shorts\/pi-upload\/([0-9a-f-]{36})\/(\d{1,5})$/;
export const piDisplayPrefix = 'pi-display/';
const sourceKey = id => 'pi-original/' + id;
const displayKey = (id, lease) => piDisplayPrefix + id + '/' + lease + '.mp4';
export const piPosterKey = key => key.replace(/\.mp4$/, '.jpg');
const now = () => Math.floor(Date.now() / 1000);
const reply = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const fail = (error, status) => reply({error}, status);
const invalid = () => fail('طلب رفع الفيديو غير صالح', 400);
const unavailable = () => fail('معالجة الفيديو غير متاحة مؤقتًا', 503);

const stores = new WeakMap();
function jobs(db) {
  if (!stores.has(db)) {
    stores.set(db, db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_job (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, overlay TEXT NOT NULL, cues TEXT NOT NULL,
        size INTEGER NOT NULL, upload TEXT, state TEXT NOT NULL, changed INTEGER NOT NULL,
        lease TEXT, expires INTEGER NOT NULL DEFAULT 0, output TEXT, poster TEXT, original_deleted INTEGER NOT NULL DEFAULT 0
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_pending ON pi_short_job(state, changed)'),
      db.prepare('CREATE INDEX IF NOT EXISTS pi_short_owner ON pi_short_job(owner, changed DESC)')
    ]).catch(error => {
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
async function uploadPart(bucket, key, uploadId, request, number, size) {
  const length = Math.min(partSize, size - (number - 1) * partSize);
  if (!Number.isInteger(number) || number < 1 || length < 1) return invalid();
  const body = await bytes(request, length);
  if (body?.length !== length) return invalid();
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

export async function receivePiShortPart(env, uid, request, [, id, part]) {
  if (!enabled(env)) return unavailable();
  if (!idPattern.test(id)) return invalid();
  const db = env.PI_GIFTS_DB;
  await jobs(db);
  const row = await getJob(db, id);
  if (!row || row.owner !== uid || row.state !== 'uploading') return fail('رفع الفيديو غير متاح', 404);
  return uploadPart(env.PI_SHORTS_PRIVATE, sourceKey(id), row.upload, request, Number(part), row.size);
}

export async function piShortAccount(q, env, uid, input) {
  if (!enabled(env)) return input.op === 'shortPiStatus' ? reply({items:[]}) : unavailable();
  const db = env.PI_GIFTS_DB, bucket = env.PI_SHORTS_PRIVATE, time = now();
  await jobs(db);
  if (input.op === 'shortPiStatus') {
    const {results} = await query(db, `SELECT j.id,j.title,j.state,j.original_deleted
      FROM pi_short_job j WHERE j.owner=? AND (
        j.state IN ('processing','cleaning','failed') OR (j.state='ready' AND j.changed>=?
        AND EXISTS (SELECT 1 FROM visible_short_clips c WHERE c.id=j.id)))
      ORDER BY j.changed DESC LIMIT 30`, uid, time - 86400).all();
    return reply({items: results.map(({id,title,state,original_deleted}) =>
      ({id,title,state:state==='cleaning'?'processing':state,canRetry: state === 'failed' && !original_deleted}))});
  }
  const {id} = input;
  if (typeof id !== 'string' || !idPattern.test(id)) return invalid();
  let row = await getJob(db, id);
  if (row && row.owner !== uid) return fail('الفيديو غير متاح', 404);
  if (input.op === 'shortPiBegin') {
    if (!sizeOK(input.size, env)) return fail('حجم الفيديو يتجاوز الحد المسموح للرفع', 413);
    const title = typeof input.title === 'string' ? input.title.trim().slice(0, 100) : '';
    const overlay = input.overlay ?? '', cues = input.cues ?? [];
    if (typeof overlay !== 'string' || overlay.length > 160 ||
        !Array.isArray(cues) || cues.length > 80 || cues.some((cue,index) =>
          !cue || !Number.isFinite(cue.at) || cue.at < 0 || cue.at > 86400 ||
          (index > 0 && cue.at <= cues[index - 1].at) ||
          typeof cue.text !== 'string' || !cue.text.trim() || cue.text.length > 160)) return invalid();
    if (!row) {
      await saveShortProfile(q, uid, input.profile);
      const upload = await bucket.createMultipartUpload(sourceKey(id));
      try {
        await query(db, `INSERT OR IGNORE INTO pi_short_job(id,owner,title,overlay,cues,size,upload,state,changed)
          VALUES (?,?,?,?,?,?,?,'uploading',?)`, id, uid, title, overlay.trim(),
          JSON.stringify(cues.map(({at,text}) => ({at,text:text.trim()}))), input.size, upload.uploadId, time).run();
        row = await getJob(db, id);
      } finally {
        if (row?.upload !== upload.uploadId) await upload.abort().catch(() => {});
      }
    }
    return row?.owner === uid && row.size === input.size
      ? reply({id, state: row.state, partSize}) : invalid();
  }
  if (!row) return fail('الفيديو غير متاح', 404);
  if (input.op === 'shortPiFinish') {
    if (['processing','ready','failed'].includes(row.state)) return reply({id,state:row.state});
    if (row.state !== 'uploading' ||
        !await completeUpload(bucket, sourceKey(id), row.upload, input.parts, row.size)) return invalid();
    await query(db, `UPDATE pi_short_job SET state='processing', changed=?, upload=NULL
      WHERE id=? AND state='uploading'`, time, id).run();
    return reply({id, state: 'processing'}, 202);
  }
  if (input.op === 'shortPiRetry') {
    if (row.state === 'processing') return reply({id,state:row.state});
    if (row.state !== 'failed' || row.original_deleted || !await bucket.head(sourceKey(id)))
      return fail('الملف الأصلي غير متاح. ارفع الفيديو من جديد.', 409);
    const result = await query(db, `UPDATE pi_short_job SET state='processing',changed=?,lease=NULL,expires=0
      WHERE id=? AND state='failed' AND original_deleted=0`, time, id).run();
    return result.meta.changes ? reply({id,state:'processing'}, 202) : fail('تغيّرت حالة الفيديو. حدّث الصفحة.', 409);
  }
  return invalid();
}

async function removeOriginal(db, bucket, row) {
  await bucket.delete(sourceKey(row.id));
  await query(db, 'UPDATE pi_short_job SET original_deleted=1 WHERE id=? AND state=?', row.id, row.state).run();
}

async function clearAttempt(bucket, row) {
  if (!row.lease) return;
  const key = displayKey(row.id, row.lease);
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
    OR (state IN ('failed','uploading') AND original_deleted=0 AND changed<?)
    OR state IN ('expired','cleaning') LIMIT 10`, time, time - retention).all();
  for (const row of results) {
    if (row.state === 'processing' || row.state === 'cleaning') {
      const owned = row.state === 'cleaning' || (await query(db, `UPDATE pi_short_job SET state='cleaning'
        WHERE id=? AND state='processing' AND lease=? AND expires<?`, row.id, row.lease, time).run()).meta.changes;
      if (!owned) continue;
      await clearAttempt(bucket, row);
      await query(db, `UPDATE pi_short_job SET state='failed',changed=?,output=NULL,expires=0
        WHERE id=? AND state='cleaning' AND lease=?`, time, row.id, row.lease).run();
      continue;
    }
    if (row.state === 'ready') {
      await removeOriginal(db, bucket, row);
      continue;
    }
    const expired = row.state === 'expired' || (await query(db, `UPDATE pi_short_job SET state='expired'
      WHERE id=? AND state=? AND changed<?`, row.id, row.state, time - retention).run()).meta.changes;
    if (!expired) continue;
    if (row.upload) await bucket.resumeMultipartUpload(sourceKey(row.id), row.upload).abort().catch(() => {});
    await clearAttempt(bucket, row);
    await bucket.delete(sourceKey(row.id));
    if (row.upload) await query(db, "DELETE FROM pi_short_job WHERE id=? AND state='expired'", row.id).run();
    else await query(db, `UPDATE pi_short_job SET state='failed',original_deleted=1,output=NULL
      WHERE id=? AND state='expired'`, row.id).run();
  }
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
      WHERE id=(SELECT id FROM pi_short_job WHERE state='processing' AND lease IS NULL ORDER BY changed LIMIT 1)
      RETURNING id,size`, lease, time + leaseDuration).first();
    return reply({job: claimed ? {...claimed, lease, partSize} : null});
  }
  const [id, action, part, extra] = path.split('/');
  const lease = request.headers.get('X-Clipi-Job-Lease');
  if (extra !== undefined || !idPattern.test(id) || !idPattern.test(lease || '')) return invalid();
  const row = await getJob(db, id);
  if (row?.state === 'ready' && row.lease === lease && action === 'publish' && request.method === 'POST')
    return reply({id,state:'ready'});
  if (!row || row.state !== 'processing' || row.lease !== lease || row.expires <= time)
    return fail('مهمة التحويل غير متاحة', 409);
  const key = displayKey(id, lease), poster = piPosterKey(key);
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
    await clearAttempt(bucket, row);
    await query(db, `UPDATE pi_short_job SET state='failed', changed=?, output=NULL, expires=0
      WHERE id=? AND lease=? AND state='processing'`, time, id, lease).run();
    return reply({id,state:'failed'});
  }
  if (action === 'publish' && request.method === 'POST') {
    const data = await metadata(request);
    if (!row.output || !sizeOK(data?.size, env) || !await bucket.head(poster) ||
        !await completeUpload(bucket, key, row.output, data.parts, data.size)) return invalid();
    const statements = [
      query(db, `INSERT INTO short_clip(id,owner,title,object_key)
        SELECT id,owner,title,? FROM pi_short_job
        WHERE id=? AND lease=? AND state='processing' AND expires>?`, key,id,lease,now()),
      query(db, `UPDATE pi_short_job SET state='ready',changed=?,output=NULL,poster=?
        WHERE id=? AND lease=? AND state='processing'
        AND EXISTS (SELECT 1 FROM short_clip WHERE id=? AND object_key=?)`, time,poster,id,lease,id,key),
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

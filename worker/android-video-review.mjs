import {timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {boundedRequestText} from './http-safety.mjs';
import {hasVideoReviewEvidence} from './video-review-evidence.mjs';

export const androidVideoReviewSchema=[
  `CREATE TABLE IF NOT EXISTS android_video_review (
    clip TEXT PRIMARY KEY, object_key TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()),
    state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','held')), reason TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS android_video_review_queue ON android_video_review(state,created,clip)`,
  `CREATE TRIGGER IF NOT EXISTS android_video_review_publish AFTER UPDATE OF state ON android_video_review
    WHEN OLD.state='pending' AND NEW.state='approved' BEGIN
      UPDATE short_clip SET object_key=NEW.object_key WHERE id=NEW.clip AND object_key IS NULL;
    END`,
  `CREATE TRIGGER IF NOT EXISTS android_video_review_cleanup AFTER DELETE ON short_clip BEGIN
    DELETE FROM android_video_review WHERE clip=OLD.id;
  END`,
];

const reasons=new Set(['nudity','smoking','suspectedMinor']);
const validId=/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
export const reviewPath='/internal/android-video-review';

export function hasVideoReviewer(env){
  return typeof env.ANDROID_VIDEO_REVIEW_KEY==='string'&&env.ANDROID_VIDEO_REVIEW_KEY.length>=32;
}

export async function trustedVideoReview(request,loadStore,env,json,serveReviewMedia){
  const supplied=Buffer.from(request.headers.get('Authorization')||'');
  const expected=Buffer.from('Bearer '+env.ANDROID_VIDEO_REVIEW_KEY);
  if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))
    return json({error:'غير مصرح'},403);

  const q=await loadStore();
  const id=new URL(request.url).pathname.slice(reviewPath.length+1);
  if(request.method==='GET'){
    if(id){
      if(!validId.test(id))return json({error:'الفيديو غير موجود'},404);
      const row=await q("SELECT object_key FROM android_video_review WHERE clip=? AND state='pending'",id).first();
      return row?serveReviewMedia(row.object_key):json({error:'الفيديو غير موجود'},404);
    }
    const jobs=await q("SELECT clip,created FROM android_video_review WHERE state='pending' ORDER BY created,clip LIMIT 20").all();
    return json({jobs:jobs.results});
  }
  if(request.method!=='POST'||!validId.test(id))return json({error:'طلب غير صالح'},400);
  let verdict;
  try{verdict=JSON.parse(await boundedRequestText(request,16_384));}
  catch{return json({error:'طلب غير صالح'},400);}
  const {state,reason=null}=verdict||{};
  if(!(state==='approved'&&reason===null)&&!(state==='held'&&reasons.has(reason)))
    return json({error:'نتيجة فحص غير صالحة'},400);
  if(state==='held'&&!hasVideoReviewEvidence(reason,verdict.samples))
    return json({error:'أدلة المخالفة غير كافية'},422);
  await q("UPDATE android_video_review SET state=?,reason=? WHERE clip=? AND state='pending'",state,reason,id).run();
  const saved=await q('SELECT state,reason FROM android_video_review WHERE clip=?',id).first();
  if(!saved)return json({error:'الفيديو غير موجود'},404);
  return saved.state===state&&saved.reason===reason?json(saved):json({error:'تم تسجيل نتيجة أخرى لهذا الفيديو'},409);
}

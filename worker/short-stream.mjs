const sourceOrigin='https://clipi-mainnet.liddawiw.workers.dev';
const streamId=/^[a-f0-9]{32}$/;
const clipId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const testedClip='840715e8-739e-401c-824d-059ca0b8e210';
const testedStream='45f6d6c58bde0277353e1e3f9cec7882';

export const shortStreamSchema=[
  `CREATE TABLE IF NOT EXISTS viewer_zero_retired_public(clip TEXT PRIMARY KEY,slot INTEGER NOT NULL CHECK(slot BETWEEN 3 AND 60),job TEXT UNIQUE NOT NULL,source_key TEXT NOT NULL,owner TEXT NOT NULL,retired INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS short_stream(
    clip TEXT PRIMARY KEY, video TEXT UNIQUE, host TEXT,
    state TEXT NOT NULL DEFAULT 'waiting', due INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0
  )`,
  'CREATE INDEX IF NOT EXISTS short_stream_due ON short_stream(state,due)',
  'CREATE TABLE IF NOT EXISTS short_stream_progress(clip TEXT PRIMARY KEY, video TEXT NOT NULL, percent INTEGER CHECK(percent BETWEEN 0 AND 100), failed INTEGER NOT NULL DEFAULT 0 CHECK(failed IN (0,1)))',
  'CREATE TRIGGER IF NOT EXISTS short_stream_progress_cleanup AFTER DELETE ON short_stream BEGIN DELETE FROM short_stream_progress WHERE clip=OLD.clip; END',
  'CREATE TRIGGER IF NOT EXISTS short_stream_progress_reset AFTER UPDATE OF video ON short_stream WHEN NEW.video IS NOT OLD.video BEGIN DELETE FROM short_stream_progress WHERE clip=OLD.clip; END'
];

// Cloudflare Stream's documented status.pctComplete may be a numeric string.
// Never infer completeness from upload bytes or elapsed wall-clock time.
export function streamPercent(details){
  const raw=details?.status?.pctComplete;
  if(typeof raw!=='number'&&(typeof raw!=='string'||!/^\d+(?:\.\d+)?$/.test(raw)))return null;
  const number=Number(raw);
  if(!Number.isFinite(number)||number<0||number>100)return null;
  if(number===100&&details.readyToStream&&details.status.state==='ready')return 100;
  if(['queued','pendingupload','downloading','error'].includes(details.status.state))return null;
  return Math.min(99,Math.floor(number));
}
export async function shortAndroidStatus(q,uid,id,json,configured){
  if(typeof id!=='string'||!clipId.test(id))return json({error:'طلب غير صالح'},400);
  const row=await q(`SELECT c.object_key,s.state,p.percent,p.failed,
    EXISTS(SELECT 1 FROM visible_short_clips v WHERE v.id=c.id) AS visible
    FROM short_clip c LEFT JOIN short_stream s ON s.clip=c.id
    LEFT JOIN short_stream_progress p ON p.clip=c.id AND p.video=s.video
    WHERE c.id=? AND c.owner=?`,id,uid).first();
  if(!row||await q('SELECT 1 FROM viewer_zero_retired_public WHERE clip=?',id).first()||row.object_key?.startsWith('photos/')||row.object_key?.startsWith('pi-display/')||
    (row.object_key&&!row.visible))return json({error:'الفيديو غير متاح'},404);
  const published=Boolean(row.object_key&&row.visible);
  let phase='uploading',percent=null;
  if(published){
    if(!configured)phase='unavailable';
    else if(!row.state||row.state==='waiting')phase='queued';
    else if(row.state==='error'||row.failed===1)phase='error';
    else if(row.state==='ready'&&(row.percent==null||row.percent===100)){phase='ready';percent=row.percent??null;}
    else {phase='processing';percent=Number.isInteger(row.percent)&&row.percent>=0&&row.percent<=99?row.percent:null;}
  }
  return json({published,phase,percent,queuePosition:null});
}

function streamHost(video) {
  const url=new URL(video.hlsPlaybackUrl);
  if(url.protocol!=='https:'||!/^customer-[a-z0-9]+\.cloudflarestream\.com$/.test(url.hostname))
    throw Error('Unexpected Stream playback hostname');
  return url.hostname;
}

async function importVideo(q,stream,row,now){
  const {clip}=row;
  if(!clipId.test(clip))return;
  const owned=await q(`UPDATE short_stream SET due=?,attempts=attempts+1
    WHERE clip=? AND state='waiting' AND due<=?`,now+900,clip,now).run();
  if(!owned.meta.changes)return;
  try{
    // Recover a previously submitted upload if the job ended before recording its ID.
    const after=new Date((now-86400)*1000).toISOString();
    let video=row.attempts>0
      ? (await stream.videos.list({after,limit:100})).find(item=>item.creator===clip&&item.meta?.source==='clipi-shorts')
      : null;
    if(!video&&clip===testedClip&&row.attempts===0){
      try{
        await stream.video(testedStream).update({requireSignedURLs:true,creator:clip,meta:{source:'clipi-shorts'}});
        video=await stream.video(testedStream).details();
      }catch(error){if(error.name!=='NotFoundError')throw error;}
    }
    if(!video)video=await stream.upload(sourceOrigin+'/shorts/media/'+clip+'?playback=android',{
      creator:clip,meta:{source:'clipi-shorts',name:'Clipi '+clip},requireSignedURLs:true
    });
    if(!streamId.test(video.id))throw Error('Invalid Stream video ID');
    const saved=await q("UPDATE short_stream SET video=?,state='processing',due=? WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",
      video.id,now+45,clip).run();
    if(!saved.meta.changes){
      // Replacement may commit while the external upload is in flight. Retain
      // the returned ID under its old row, without moving the retirement date.
      await q("UPDATE short_stream SET video=? WHERE clip=? AND video IS NULL AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key LIKE 'pi-display/%')",video.id,clip).run();
    }
  }catch(error){
    const delay=error.name==='QuotaReachedError'?3600:Math.min(7200,60*2**Math.min(row.attempts,7));
    await q("UPDATE short_stream SET due=? WHERE clip=? AND state='waiting' AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",now+delay,clip).run();
    console.warn('Clipi Stream import postponed',clip,error.name);
  }
}

export async function syncShortStream(q,stream,now=Math.floor(Date.now()/1000)){
  if(!stream)return;
  // Discover both existing published videos and new uploads, never photo albums or
  // moderation-hidden clips. The original is what old clients keep playing.
  await q(`INSERT OR IGNORE INTO short_stream(clip)
    SELECT id FROM visible_short_clips
    WHERE object_key NOT LIKE 'photos/%' AND object_key NOT LIKE 'pi-display/%' AND length(id)=36
      AND NOT EXISTS(SELECT 1 FROM short_stream WHERE clip=id)
    ORDER BY rowid DESC LIMIT 60`).run();
  const removed=await q(`SELECT clip,video FROM short_stream
    WHERE due<=? AND NOT EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%') LIMIT 10`,now).all();
  for(const {clip,video} of removed.results){
    try{
      if(video)await stream.video(video).delete();
      await q('DELETE FROM short_stream WHERE clip=?',clip).run();
    }catch(error){
      if(error.name==='NotFoundError')await q('DELETE FROM short_stream WHERE clip=?',clip).run();
      else await q('UPDATE short_stream SET due=? WHERE clip=?',now+900,clip).run();
    }
  }
  const pending=await q(`SELECT clip,video,state FROM short_stream WHERE
    (state='processing' OR (state='ready' AND EXISTS(SELECT 1 FROM short_stream_progress p
      WHERE p.clip=short_stream.clip AND p.video=short_stream.video AND p.percent<100))) AND due<=?
    AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%') ORDER BY due LIMIT 15`,now).all();
  for(const {clip,video,state} of pending.results){
    try{
      const details=await stream.video(video).details();
      const percent=streamPercent(details);
      if(percent!==null)try{await q(`INSERT INTO short_stream_progress(clip,video,percent)
        SELECT clip,video,? FROM short_stream WHERE clip=? AND video=?
        ON CONFLICT(clip) DO UPDATE SET video=excluded.video,percent=excluded.percent,failed=0`,percent,clip,video).run();}catch{}
      if(details.status?.state==='error'&&state==='ready'){
        // Once a playable rendition was available, an optimization failure
        // must not revoke existing playback. Status reports the error separately.
        try{await q(`INSERT INTO short_stream_progress(clip,video,percent,failed)
          SELECT clip,video,NULL,1 FROM short_stream WHERE clip=? AND video=?
          ON CONFLICT(clip) DO UPDATE SET percent=NULL,failed=1`,clip,video).run();}catch{}
        await q("UPDATE short_stream SET state='ready',due=0 WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",clip).run();
      }else if(details.readyToStream){
        if(percent===null)try{await q('DELETE FROM short_stream_progress WHERE clip=? AND video=?',clip,video).run();}catch{}
        await q("UPDATE short_stream SET host=?,state='ready',due=? WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",streamHost(details),percent!==null&&percent<100?now+60:0,clip).run();
      }else if(details.status?.state==='error'){
        console.warn('Clipi Stream encoding failed',clip,details.status.errReasonCode);
        await q("UPDATE short_stream SET state='error',due=0 WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",clip).run();
      }else await q("UPDATE short_stream SET due=? WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",now+60,clip).run();
    }catch(error){
      if(error.name==='NotFoundError'&&state!=='ready')
        await q("UPDATE short_stream SET video=NULL,state='waiting',due=? WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",now+120,clip).run();
      else await q("UPDATE short_stream SET due=? WHERE clip=? AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip AND object_key NOT LIKE 'pi-display/%')",now+180,clip).run();
    }
  }
  const queued=await q(`SELECT s.clip,s.attempts FROM short_stream s JOIN visible_short_clips c ON c.id=s.clip
    WHERE s.state='waiting' AND c.object_key NOT LIKE 'pi-display/%' AND s.due<=? ORDER BY s.due,c.rowid DESC LIMIT 8`,now).all();
  for(const row of queued.results)await importVideo(q,stream,row,now);
}

export async function shortStreamPlayback(q,stream,id){
  if(!stream)return null;
  const row=await q(`SELECT s.video,s.host FROM short_stream s JOIN visible_short_clips c ON c.id=s.clip
    WHERE s.clip=? AND s.state='ready' AND c.object_key NOT LIKE 'pi-display/%'`,id).first();
  if(!row)return null;
  const token=await stream.video(row.video).generateToken({expiresAt:Math.floor(Date.now()/1000)+900});
  return new Response(null,{status:302,headers:{
    Location:'https://'+row.host+'/'+encodeURIComponent(token)+'/manifest/video.m3u8',
    'Cache-Control':'private, no-store'
  }});
}

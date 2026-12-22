const sourceOrigin='https://clipi-mainnet.liddawiw.workers.dev';
const streamId=/^[a-f0-9]{32}$/;
const clipId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const testedClip='840715e8-739e-401c-824d-059ca0b8e210';
const testedStream='45f6d6c58bde0277353e1e3f9cec7882';

export const shortStreamSchema=[
  `CREATE TABLE IF NOT EXISTS short_stream(
    clip TEXT PRIMARY KEY, video TEXT UNIQUE, host TEXT,
    state TEXT NOT NULL DEFAULT 'waiting', due INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0
  )`,
  'CREATE INDEX IF NOT EXISTS short_stream_due ON short_stream(state,due)'
];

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
    await q("UPDATE short_stream SET video=?,state='processing',due=? WHERE clip=?",
      video.id,now+45,clip).run();
  }catch(error){
    const delay=error.name==='QuotaReachedError'?3600:Math.min(7200,60*2**Math.min(row.attempts,7));
    await q("UPDATE short_stream SET due=? WHERE clip=? AND state='waiting'",now+delay,clip).run();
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
    WHERE due<=? AND NOT EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip) LIMIT 10`,now).all();
  for(const {clip,video} of removed.results){
    try{
      if(video)await stream.video(video).delete();
      await q('DELETE FROM short_stream WHERE clip=?',clip).run();
    }catch(error){
      if(error.name==='NotFoundError')await q('DELETE FROM short_stream WHERE clip=?',clip).run();
      else await q('UPDATE short_stream SET due=? WHERE clip=?',now+900,clip).run();
    }
  }
  const pending=await q(`SELECT clip,video FROM short_stream WHERE state='processing' AND due<=?
    AND EXISTS(SELECT 1 FROM short_clip WHERE id=short_stream.clip) ORDER BY due LIMIT 15`,now).all();
  for(const {clip,video} of pending.results){
    try{
      const details=await stream.video(video).details();
      if(details.readyToStream){
        await q("UPDATE short_stream SET host=?,state='ready',due=0 WHERE clip=?",streamHost(details),clip).run();
      }else if(details.status?.state==='error'){
        console.warn('Clipi Stream encoding failed',clip,details.status.errReasonCode);
        await q("UPDATE short_stream SET state='error',due=0 WHERE clip=?",clip).run();
      }else await q('UPDATE short_stream SET due=? WHERE clip=?',now+60,clip).run();
    }catch(error){
      if(error.name==='NotFoundError')
        await q("UPDATE short_stream SET video=NULL,state='waiting',due=? WHERE clip=?",now+120,clip).run();
      else await q('UPDATE short_stream SET due=? WHERE clip=?',now+180,clip).run();
    }
  }
  const queued=await q(`SELECT s.clip,s.attempts FROM short_stream s JOIN visible_short_clips c ON c.id=s.clip
    WHERE s.state='waiting' AND s.due<=? ORDER BY s.due,c.rowid DESC LIMIT 8`,now).all();
  for(const row of queued.results)await importVideo(q,stream,row,now);
}

export async function shortStreamPlayback(q,stream,id){
  if(!stream)return null;
  const row=await q(`SELECT s.video,s.host FROM short_stream s JOIN visible_short_clips c ON c.id=s.clip
    WHERE s.clip=? AND s.state='ready'`,id).first();
  if(!row)return null;
  const token=await stream.video(row.video).generateToken({expiresAt:Math.floor(Date.now()/1000)+900});
  return new Response(null,{status:302,headers:{
    Location:'https://'+row.host+'/'+encodeURIComponent(token)+'/manifest/video.m3u8',
    'Cache-Control':'private, no-store'
  }});
}

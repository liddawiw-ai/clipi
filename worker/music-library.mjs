import {isAppOwner} from './app-owners.mjs';

export const musicSchema='CREATE TABLE IF NOT EXISTS clipi_music(id TEXT PRIMARY KEY,title TEXT NOT NULL,created INTEGER NOT NULL)';
export const androidMusicSchema=[
  'CREATE TABLE IF NOT EXISTS android_music(id TEXT PRIMARY KEY, uid TEXT NOT NULL, created INTEGER NOT NULL, ready INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS android_music_uploads ON android_music(uid,created)'
];
export const androidMusicId=/^\/android-music\/audio\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
export const musicId=/^\/music-library\/audio\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
export async function validMusic(q,id,uid){
  if(['olive','morning','amber'].includes(id))return true;
  if(typeof id!=='string')return false;
  if(musicId.test('/music-library/audio/'+id))
    return !!await q('SELECT 1 FROM clipi_music WHERE id=?',id).first();
  const device=id.startsWith('device:')?androidMusicId.exec('/android-music/audio/'+id.slice(7)):null;
  return !!device&&!!await q('SELECT 1 FROM android_music WHERE id=? AND uid=? AND ready=1',device[1],uid??'').first();
}
export async function musicList(q,uid,env,json){
  const {results}=await q('SELECT id,title FROM clipi_music ORDER BY created DESC,id LIMIT 100').all();
  return json({tracks:results,owner:await isAppOwner(q,uid,env.CLIPI_OWNER_UID),storage:!!env.CLIP_MEDIA});
}
export async function putMusic(request,q,uid,env,id,json){
  if(!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
  if(!env.CLIP_MEDIA)return json({error:'التخزين غير متاح'},503);
  let title;
  try{title=decodeURIComponent(request.headers.get('X-Music-Title')||'').trim().slice(0,80)}catch{}
  if(!title)return json({error:'أدخل اسم المقطع'},400);
  const headers=new Headers();
  headers.set('Content-Length',request.headers.get('Content-Length')||'0');
  const stored=await musicObject(env,id).fetch('https://video.internal/music',{method:'PUT',headers,body:request.body});
  if(!stored.ok)return stored;
  await q('INSERT OR IGNORE INTO clipi_music VALUES(?,?,?)',id,title,Date.now()).run();
  return json({id});
}
export const musicObject=(env,id)=>env.CLIP_MEDIA.getByName('music/'+id);

export async function putAndroidMusic(request,q,uid,env,id,json){
  if(!env.CLIP_MEDIA)return json({error:'التخزين غير متاح'},503);
  const now=Math.floor(Date.now()/1000);
  const insert=await q(`INSERT OR IGNORE INTO android_music(id,uid,created)
    SELECT ?,?,? WHERE (SELECT COUNT(*) FROM android_music WHERE uid=? AND created>=?)<8`,
    id,uid,now,uid,now-86400).run();
  if(!insert.meta.changes){
    const track=await q('SELECT uid,ready FROM android_music WHERE id=?',id).first();
    if(track?.uid===uid&&track.ready===1)return json({id});
    return json({error:'تعذّر حفظ المقطع الصوتي الآن'},429);
  }
  let stored;
  try{
    stored=await musicObject(env,'android/'+id).fetch('https://video.internal/music',{
      method:'PUT',headers:{'Content-Length':request.headers.get('Content-Length')||'0'},body:request.body
    });
  }catch{
    await q('DELETE FROM android_music WHERE id=? AND uid=? AND ready=0',id,uid).run();
    return json({error:'تعذّر حفظ المقطع الصوتي الآن'},503);
  }
  if(!stored.ok){
    await q('DELETE FROM android_music WHERE id=? AND uid=? AND ready=0',id,uid).run();
    return stored;
  }
  await q('UPDATE android_music SET ready=1 WHERE id=? AND uid=?',id,uid).run();
  return json({id});
}
export async function serveAndroidMusic(request,q,env,id,json){
  const visible=await q(`SELECT 1 FROM android_music a WHERE a.id=? AND a.ready=1 AND (
    EXISTS(SELECT 1 FROM short_music s JOIN visible_short_clips c ON c.id=s.clip WHERE s.track='device:'||a.id)
    OR EXISTS(SELECT 1 FROM room_music r JOIN room_member m ON m.room=r.room AND m.uid=a.uid
      WHERE r.id='device:'||a.id AND m.seen>=unixepoch()-45 AND m.banned=0))`,id).first();
  if(!visible||!env.CLIP_MEDIA)return json({error:'المقطع الصوتي غير متاح'},404);
  const headers=new Headers();
  if(request.headers.has('Range'))headers.set('Range',request.headers.get('Range'));
  return musicObject(env,'android/'+id).fetch('https://video.internal/music',{method:request.method,headers});
}

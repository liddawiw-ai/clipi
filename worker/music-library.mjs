import {isAppOwner} from './app-owners.mjs';

export const musicSchema='CREATE TABLE IF NOT EXISTS clipi_music(id TEXT PRIMARY KEY,title TEXT NOT NULL,created INTEGER NOT NULL)';
export const musicId=/^\/music-library\/audio\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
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

import {profileTables} from './profile-tables.mjs';
import {roomStore} from './room-controls.mjs';

const allowed=new Set(['tableList','tableMatch','tableCreate','tableJoin','tableLeave','tableStart','tableMove','tableRematch']);
const cookie='__Host-clipi-play';
async function guestId(key){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return 'guest:'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function publicPlay(request,env,path,json){
  if(path==='/play-api/clips'&&request.method==='GET'){
    const q=await roomStore(env.PI_GIFTS_DB);
    const {results}=await q('SELECT id,title FROM short_clip WHERE object_key IS NOT NULL ORDER BY rowid DESC LIMIT 12').all();
    return json({clips:results});
  }
  if(request.method!=='POST'||request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Forbidden'},403);
  const key=(request.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-clipi-play=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(path==='/play-api/session'){
    const value=key||Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
    const result=json({uid:await guestId(value)});
    result.headers.append('Set-Cookie',cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800');
    return result;
  }
  if(path!=='/play-api/table')return json({error:'Not found'},404);
  if(!key)return json({error:'Start a guest session'},401);
  const input=await request.json().catch(()=>null);
  if(!allowed.has(input?.op))return json({error:'Guest play only'},403);
  const uid=await guestId(key);
  return profileTables(await roomStore(env.PI_GIFTS_DB),uid,{...input,name:(input.language==='ar'?'ضيف ':'Guest ')+uid.slice(6,12)},json);
}

import {serveShort} from './short-videos.mjs';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const HEX=/^[a-f0-9]{64}$/;
const known=new Map([['1d3282d2-e8eb-417a-bb1c-6588fdb5b28a',4]]);
const ar=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة','الحادية عشرة','الثانية عشرة','الثالثة عشرة','الرابعة عشرة','الخامسة عشرة','السادسة عشرة','السابعة عشرة','الثامنة عشرة','التاسعة عشرة','العشرون'];
const founder=(env,uid)=>env.PI_GIFTS_NETWORK==='mainnet'&&typeof env.VIEWER_ZERO_FOUNDER_UID==='string'&&env.VIEWER_ZERO_FOUNDER_UID.startsWith('pi:')&&uid===env.VIEWER_ZERO_FOUNDER_UID;
const part=n=>Math.ceil(n/20);
const ep=n=>(n-1)%20+1;
export const dramaUrl=slot=>'https://dramazivo6856.pinet.com/?series=viewer-zero&episode=viewer-zero-'+part(slot)+'-'+ep(slot);
function n(text){return Number(text.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)))}
export function seriesSlot(env,row){
 if(!row||!founder(env,row.owner)||row.photoCount>0||row.object_key?.startsWith('photos/'))return null;
 if(Number.isInteger(row.retiredSlot)&&row.retiredSlot>=3&&row.retiredSlot<=60)return row.retiredSlot;
 if(known.has(row.id))return known.get(row.id);
 const title=String(row.title||'').normalize('NFKC').replace(/ـ/g,'').trim();
 // Exact approved episode titles are scoped to the immutable founder UID.
 if(title==='أمر المحو')return 3;
 if(title==='إيفا الأخرى')return 5;
 if(!/(المشاهد رقم صفر|أثر دانيال|viewer[ -]zero|daniel['’]?s trace)/iu.test(title))return null;
 let number=(title.match(/(?:الحلقة|episode|ep\.?)\s*[#:]?\s*([0-9٠-٩۰-۹]{1,2})(?![0-9٠-٩۰-۹])/iu)||[])[1];
 let num=number?n(number):null;
 if(num===null){const normalized=title.replace(/[أإآ]/g,'ا');const a=ar.map((word,index)=>({word:word.replace(/[أإآ]/g,'ا'),index})).sort((a,b)=>b.word.length-a.word.length).find(({word})=>new RegExp('الحلقة\\s+'+word+'(?:\\s|$|[|:–—-])','u').test(normalized));if(a)num=a.index+1}
 if(!Number.isInteger(num)||num<1||num>60)return null;
 const partMatch=(title.match(/(?:الجزء|part)\s*([0-9٠-٩۰-۹]|الأول|الاول|الثاني|الثالث)/iu)||[])[1];
 const p=partMatch?({'الأول':1,'الاول':1,'الثاني':2,'الثالث':3}[partMatch]??n(partMatch)):null;
 if(p!==null){if(p<1||p>3||num>20)return null;num=(p-1)*20+num;}
 return num>=3?num:null;
}
export const seriesCard=(env,row,uid=null,slot=seriesSlot(env,row))=>{
 if(!slot)return row;
 const ownerPlayback=founder(env,uid);
 const {poster,mediaRevision,streamReady,progressiveReady,object_key,objectKey,url,source,sourceUrl,photoCount,canDelete,allowDownload,...safe}=row;
 return {...safe,kind:ownerPlayback?'viewer-zero-founder':'viewer-zero-redirect',seriesSlot:slot,seriesPart:part(slot),seriesEpisode:ep(slot),redirectUrl:dramaUrl(slot),ownerPlayback,allowDownload:false,canDelete:ownerPlayback&&canDelete===true};
};
export async function seriesClipInfo(q,env,id){
 if(env.PI_GIFTS_NETWORK!=='mainnet'||!env.VIEWER_ZERO_FOUNDER_UID||!UUID.test(id||''))return null;
 const row=await q(`SELECT c.id,c.owner,c.title,c.object_key,(SELECT slot FROM viewer_zero_retired_public WHERE clip=c.id) AS retiredSlot,
  (SELECT source_key FROM viewer_zero_retired_public WHERE clip=c.id) AS retiredKey,
  (SELECT COUNT(*) FROM short_visit WHERE clip=c.id) AS views
  FROM short_clip c WHERE c.id=?`,id).first();
 const slot=seriesSlot(env,row);return slot?{...row,slot}:null;
}
export async function seriesCardVisible(q,info,uid){
 if(!info||(!info.object_key&&!info.retiredSlot))return false;
 return !!await q(`SELECT 1 FROM short_clip c WHERE c.id=?
  AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.action='hide' AND a.clip=c.id AND a.nonce IS NULL AND a.lifted_by IS NULL)
  AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=c.owner)
  AND NOT EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=c.owner AND (f.expires IS NULL OR f.expires>unixepoch()))
  AND NOT EXISTS(SELECT 1 FROM direct_block b WHERE b.blocked=1 AND ((b.uid=? AND b.peer=c.owner) OR (b.uid=c.owner AND b.peer=?)))`,info.id,uid??'',uid??'').first();
}
export async function seriesCatalogResponse(q,env,uid,input,response){
 if(env.PI_GIFTS_NETWORK!=='mainnet'||!env.VIEWER_ZERO_FOUNDER_UID||!response.ok||!['shortList','shortProfileList','shortSearch','shortLookup','shortRandom','shortHistory'].includes(input.op))return response;
 const body=await response.json();
 const map=row=>seriesCard(env,row,uid);
 if(Array.isArray(body.clips))body.clips=body.clips.map(map);
 if(Array.isArray(body.items))body.items=body.items.map(row=>row.id?map(row):row);
 if(body.clip)body.clip=map(body.clip);
 // Explicitly retired sources are no longer in the public playback view.
 // Expose only their metadata, with the original ID and view count.
 if(!input.before&&!input.offset&&['shortList','shortProfileList'].includes(input.op)&&input.mode!=='following'&&
   (input.op!=='shortProfileList'||input.owner===env.VIEWER_ZERO_FOUNDER_UID||(!input.owner&&founder(env,uid)))&&env.VIEWER_ZERO_FOUNDER_UID){
   const {results}=await q(`SELECT c.id,c.owner,c.title,c.rowid cursor,r.slot retiredSlot,
     (SELECT COUNT(*) FROM short_visit WHERE clip=c.id) views FROM viewer_zero_retired_public r JOIN short_clip c ON c.id=r.clip
     WHERE c.owner=? AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.action='hide' AND a.clip=c.id AND a.nonce IS NULL AND a.lifted_by IS NULL)
     AND NOT EXISTS(SELECT 1 FROM short_hidden h WHERE h.clip=c.id AND h.viewer=?)
     AND NOT EXISTS(SELECT 1 FROM direct_block b WHERE b.blocked=1 AND ((b.uid=? AND b.peer=c.owner) OR (b.uid=c.owner AND b.peer=?)))
     ORDER BY c.rowid DESC LIMIT 60`,env.VIEWER_ZERO_FOUNDER_UID,uid,uid,uid).all();
   const clips=body.clips||[];const seen=new Set(clips.map(c=>c.id));
   body.clips=[...results.filter(c=>!seen.has(c.id)).map(map),...clips];
 }
 if(!input.before&&!input.offset&&((input.op==='shortSearch'&&input.kind==='videos')||input.op==='shortHistory')){
   const where=input.op==='shortHistory'?'EXISTS(SELECT 1 FROM short_visit v WHERE v.clip=c.id AND v.uid=?)':'instr(lower(c.title),lower(?))>0';
   const value=input.op==='shortHistory'?uid:String(input.query||'').slice(0,100);
   const {results}=await q(`SELECT c.id,c.owner,c.title,c.rowid cursor,r.slot retiredSlot,c.object_key,
    (SELECT COUNT(*) FROM short_visit WHERE clip=c.id) views FROM viewer_zero_retired_public r JOIN short_clip c ON c.id=r.clip
    WHERE c.owner=? AND ${where} ORDER BY c.rowid DESC LIMIT 60`,env.VIEWER_ZERO_FOUNDER_UID,value).all();
   const extras=[];for(const row of results)if(await seriesCardVisible(q,row,uid))extras.push(map(row));
   const items=body.items||[],seen=new Set(items.map(c=>c.id));body.items=[...extras.filter(c=>!seen.has(c.id)),...items];
 }
 if(input.op==='shortLookup'&&!body.clip){
   const info=await seriesClipInfo(q,env,input.clip);
   if(info&&info.retiredSlot&&await seriesCardVisible(q,info,uid))
     body.clip=map({id:info.id,owner:info.owner,title:info.title,retiredSlot:info.slot,views:info.views});
 }
 return Response.json(body,{status:response.status,headers:{'Cache-Control':'no-store'}});
}
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const token=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
const now=()=>Math.floor(Date.now()/1000);
export async function openSeriesClip(q,env,uid,input){
 if(!founder(env,uid))return Response.json({error:'Not found'},{status:404});
 const info=await seriesClipInfo(q,env,input.clip);
 if(!info||info.slot!==input.seriesSlot||!info.owner||!await seriesCardVisible(q,info,uid))return Response.json({error:'Not found'},{status:404});
 const grant=token(),session=token(),expires=now()+600;
 await q('CREATE TABLE IF NOT EXISTS clipi_series_clip_grant(grant TEXT PRIMARY KEY,session TEXT NOT NULL,clip TEXT NOT NULL,uid TEXT NOT NULL,expires INTEGER NOT NULL)').run();
 await q('DELETE FROM clipi_series_clip_grant WHERE grant IN (SELECT grant FROM clipi_series_clip_grant WHERE expires<=? LIMIT 100)',now()).run();
 await q('INSERT INTO clipi_series_clip_grant VALUES(?,?,?,?,?)',grant,await hash(session),info.id,uid,expires).run();
 return Response.json({playbackUrl:'/shorts/series-private/'+info.id+'/'+grant,expires},{headers:{'Cache-Control':'private,no-store','Set-Cookie':'clipi_series_clip='+session+'; Path=/shorts/series-private/; Max-Age=600; Secure; HttpOnly; SameSite=Strict'}});
}
export const privateSeriesPath=/^\/shorts\/series-private\/([a-f0-9-]{36})\/([a-f0-9]{64})$/;
export async function serveSeriesClip(request,env,q,id,grant,json,verifiedBearerUid=null){
 if(!UUID.test(id)||!HEX.test(grant)||new URL(request.url).search)return json({error:'Not found'},404);
 const cookie=(request.headers.get('Cookie')||'').split(/;\s*/).find(s=>s.startsWith('clipi_series_clip='))?.slice(18);
 const withCookie=!!cookie&&HEX.test(cookie);
 if(!withCookie&&!founder(env,verifiedBearerUid))return json({error:'Not found'},404);
 let g;try{g=withCookie?await q('SELECT uid FROM clipi_series_clip_grant WHERE grant=? AND session=? AND clip=? AND expires>?',grant,await hash(cookie),id,now()).first():await q('SELECT uid FROM clipi_series_clip_grant WHERE grant=? AND uid=? AND clip=? AND expires>?',grant,verifiedBearerUid,id,now()).first()}catch(e){if(/no such table/.test(e.message))return json({error:'Not found'},404);throw e}
 if(!g||!founder(env,g.uid))return json({error:'Not found'},404);
 const info=await seriesClipInfo(q,env,id);
 if(!info||!await seriesCardVisible(q,info,g.uid))return json({error:'Not found'},404);
 const key=info.object_key||info.retiredKey;
 if(!key)return json({error:'Not found'},404);
 const r=await serveShort(request,env.SHORT_VIDEOS,q,id,json,env.CLIP_MEDIA,env.PI_SHORTS_PRIVATE,{object_key:key});
 const out=new Response(r.body,r);out.headers.set('Cache-Control','private,no-store');out.headers.set('Referrer-Policy','no-referrer');return out;
}

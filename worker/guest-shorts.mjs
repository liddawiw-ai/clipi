// Read-only Pi guest surface: no account context, writes, tracking or owner IDs.
import {serveShort} from './short-videos.mjs';
const idPattern='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const mediaPath=new RegExp('^/guest/shorts/('+idPattern+')$');
const eligible=`object_key IS NOT NULL AND (object_key LIKE 'pi-display/%' OR object_key LIKE 'cloud/%' OR object_key LIKE 'shorts/%')
 AND length(owner) BETWEEN 1 AND 128 AND owner=trim(owner) AND instr(owner,char(0))=0
 AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=visible_short_clips.owner)
 AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.target=visible_short_clips.owner AND a.action='suspend' AND a.lifted_by IS NULL)
 AND NOT EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=visible_short_clips.owner AND (f.expires IS NULL OR f.expires>unixepoch()))
 AND NOT EXISTS(SELECT 1 FROM short_album a WHERE a.clip=visible_short_clips.id)`;
export async function guestShorts(request,env,json){
  const url=new URL(request.url), match=mediaPath.exec(url.pathname);
  if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'Not found'},404);
  if(!['GET','HEAD'].includes(request.method))return json({error:'Sign in to Clipi'},401);
  const q=(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args);
  if(url.pathname==='/guest/shorts'){
    const before=url.searchParams.get('before')??String(Number.MAX_SAFE_INTEGER);
    if([...url.searchParams].some(([k])=>k!=='before')||url.searchParams.getAll('before').length>1||!/^\d+$/.test(before)||!Number.isSafeInteger(Number(before))||Number(before)<1)
      return json({error:'Invalid request'},400);
    const {results}=await q(`SELECT id,title,rowid AS cursor FROM visible_short_clips WHERE ${eligible} AND length(id)=36 AND rowid<? ORDER BY rowid DESC LIMIT 21`,Number(before)).all();
    const clips=results.slice(0,20).map(({id,title})=>({id,title}));
    return json({clips,next:results.length>20?results[19].cursor:null});
  }
  if(!match)return json({error:'Not found'},404);
  if(url.search)return json({error:'Sign in to Clipi'},401);
  if(!await q(`SELECT 1 FROM visible_short_clips WHERE id=? AND ${eligible}`,match[1]).first())return json({error:'Not found'},404);
  return serveShort(request,env.SHORT_VIDEOS,q,match[1],json,env.CLIP_MEDIA,env.PI_SHORTS_PRIVATE);
}

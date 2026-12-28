import {piDisplayPrefix,piPosterKey} from './pi-short-transcoding.mjs';
import {managedGiftEligibility} from './owner-admin.mjs';
import {shortStreamSchema} from './short-stream.mjs';
import {profileByPublicNumber,profileDisplayNumber} from './pi-number-store.mjs';
import {bucketPlayback, progressiveBucketPlayback} from './bucket-playback.mjs';
import {getVideo,putVideo,removeVideo,readMp4,playback} from './video-storage.mjs';
import {authorState,profilePeople,profileSocial,saveShortProfile,socialComments,socialSchema} from './short-social.mjs';
import {diamondBalance,walletScope,giftWalletScope} from './diamond-wallet.mjs';
import {giftUnitCost} from './custom-gifts.mjs';
import {giftQuantities} from '../room-gift-presentation.mjs';

import {validMusic} from './music-library.mjs';
import {moderationSchema} from './moderation.mjs';
import {isAppOwner} from './app-owners.mjs';
import {differentAccountOwners} from './pi-account-link.mjs';
import {shortDiscoverySchema,validDiscoveryInput,shortDiscoveryPage,shortDiscoveryLookup} from './short-discovery.mjs';
import {normalizedReactionName} from './reaction-public-names.mjs';
const compatibleClipId='840715e8-739e-401c-824d-059ca0b8e210';
const compatibleClipKey='android-h264-v1/'+compatibleClipId;

function useAndroidPlayback(request) {
  const agent=request.headers.get('User-Agent')??'';
  return new URL(request.url).searchParams.get('playback')==='android' ||
    (!/^Mozilla\//i.test(agent) && /Android|ExoPlayer|Media3|ExpoVideo/i.test(agent));
}

const photoPath=(key,index)=>key+'/'+index+'.jpg';
const photoObject=(videos,key,index)=>videos.getByName(photoPath(key,index));
async function removeAlbum(videos,bucket,key,count){
  if(videos){
    const removed=await Promise.all(Array.from({length:count},(_,i)=>photoObject(videos,key,i)
      .fetch('https://video.internal/file',{method:'DELETE'})));
    if(removed.some(result=>!result.ok))throw Error('Album cleanup failed');
  }else if(bucket)await bucket.delete(Array.from({length:count},(_,i)=>photoPath(key,i)));
  else throw Error('Album storage unavailable');
}
async function readAlbumBody(request){
  if(!request.body)return null;
  const reader=request.body.getReader(),decoder=new TextDecoder();
  let size=0,body='';
  while(true){
    const {value,done}=await reader.read();
    if(done)return body+decoder.decode();
    size+=value.length;
    if(size>8000000){await reader.cancel();return null;}
    body+=decoder.decode(value,{stream:true});
  }
}
export const reactionTypes=['like','love','laugh','wow','sad','angry'];
const reactionKind="COALESCE(r.kind,'like')";
async function reactionState(q,uid,clip){
  const reactionCounts=Object.fromEntries(reactionTypes.map(key=>[key,0]));
  let reaction=null,reactions=0;
  const totals=await q(`SELECT COUNT(*) reactions,MAX(CASE WHEN l.uid=? THEN ${reactionKind} END) reaction,(SELECT public FROM short_reaction_preference WHERE uid=?) reactionPreference,
    ${reactionTypes.map(kind=>`SUM(CASE WHEN ${reactionKind}='${kind}' THEN 1 ELSE 0 END) AS '${kind}'`).join(',')}
    FROM short_like l LEFT JOIN short_reaction r ON r.clip=l.clip AND r.uid=l.uid WHERE l.clip=?
    AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=l.uid)`,uid,uid,clip).first();
  reactions=totals.reactions;reaction=totals.reaction??null;
  for(const key of reactionTypes)reactionCounts[key]=totals[key]??0;
  return {reaction,reactionCounts,reactions,likes:reactions,liked:reaction!==null,reactionPreference:totals.reactionPreference==null?null:!!totals.reactionPreference};
}
const publishedId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const shortSchema = [
  ...shortStreamSchema,
  'CREATE TABLE IF NOT EXISTS short_clip(id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, object_key TEXT)',
  'CREATE INDEX IF NOT EXISTS published_shorts_by_owner ON short_clip(owner) WHERE object_key IS NOT NULL',
  'CREATE TABLE IF NOT EXISTS short_like(clip TEXT NOT NULL, uid TEXT NOT NULL, PRIMARY KEY(clip,uid))',
  ...shortDiscoverySchema,
  'CREATE TABLE IF NOT EXISTS short_download_policy(clip TEXT PRIMARY KEY,allow_download INTEGER NOT NULL CHECK(allow_download IN (0,1)))',
  'CREATE TRIGGER IF NOT EXISTS short_download_policy_cleanup AFTER DELETE ON short_clip BEGIN DELETE FROM short_download_policy WHERE clip=OLD.id; END',
  `CREATE TABLE IF NOT EXISTS short_reaction(clip TEXT NOT NULL,uid TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('like','love','laugh','wow','sad','angry')),PRIMARY KEY(clip,uid))`,
  'CREATE TABLE IF NOT EXISTS short_reaction_public(clip TEXT NOT NULL,uid TEXT NOT NULL,PRIMARY KEY(clip,uid))',
  'CREATE TABLE IF NOT EXISTS short_reaction_preference(uid TEXT PRIMARY KEY,public INTEGER NOT NULL CHECK(public IN (0,1)))',
  `CREATE TRIGGER IF NOT EXISTS short_reaction_public_cleanup AFTER DELETE ON short_like BEGIN DELETE FROM short_reaction_public WHERE clip=OLD.clip AND uid=OLD.uid; END`,
  `CREATE TRIGGER IF NOT EXISTS short_reaction_like AFTER INSERT ON short_reaction BEGIN
    INSERT OR IGNORE INTO short_like(clip,uid) VALUES(NEW.clip,NEW.uid); END`,
  `CREATE TRIGGER IF NOT EXISTS short_like_remove_reaction AFTER DELETE ON short_like BEGIN
    DELETE FROM short_reaction WHERE clip=OLD.clip AND uid=OLD.uid; END`,

  'CREATE TABLE IF NOT EXISTS short_comment(clip TEXT NOT NULL, uid TEXT NOT NULL, nonce TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(uid,nonce))',
  'CREATE INDEX IF NOT EXISTS short_comment_by_clip ON short_comment(clip)',
  'CREATE TABLE IF NOT EXISTS short_captions(clip TEXT PRIMARY KEY,cues TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS short_album(clip TEXT PRIMARY KEY, notes TEXT NOT NULL, count INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS short_music(clip TEXT PRIMARY KEY, track TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS short_hidden(viewer TEXT NOT NULL, clip TEXT NOT NULL, PRIMARY KEY(viewer,clip))',
  'CREATE TABLE IF NOT EXISTS short_visit(clip TEXT NOT NULL, uid TEXT NOT NULL, visit TEXT NOT NULL, finished INTEGER NOT NULL, PRIMARY KEY(clip,uid,visit))',
  `CREATE TRIGGER IF NOT EXISTS remove_clip_media_metadata AFTER DELETE ON short_clip BEGIN
    DELETE FROM short_album WHERE clip=OLD.id;
    DELETE FROM short_music WHERE clip=OLD.id;
    DELETE FROM short_hidden WHERE clip=OLD.id;
    DELETE FROM short_visit WHERE clip=OLD.id;
  END`,
  'CREATE TABLE IF NOT EXISTS short_overlay(clip TEXT PRIMARY KEY,body TEXT NOT NULL)',
  'CREATE TRIGGER IF NOT EXISTS remove_clip_overlay AFTER DELETE ON short_clip BEGIN DELETE FROM short_overlay WHERE clip=OLD.id; END',
  'CREATE TRIGGER IF NOT EXISTS remove_clip_captions AFTER DELETE ON short_clip BEGIN DELETE FROM short_captions WHERE clip=OLD.id; END',
  ...socialSchema,...moderationSchema,
  `CREATE VIEW IF NOT EXISTS visible_short_clips AS SELECT s.rowid AS rowid,s.* FROM short_clip s
    WHERE s.object_key IS NOT NULL AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.action='hide' AND a.clip=s.id AND a.nonce IS NULL AND a.lifted_by IS NULL)`,
  `CREATE VIEW IF NOT EXISTS visible_short_comments AS SELECT c.rowid AS rowid,c.* FROM short_comment c
    WHERE NOT EXISTS(SELECT 1 FROM case_action a WHERE a.action='hide' AND a.clip=c.clip AND a.target=c.uid AND a.nonce=c.nonce AND a.lifted_by IS NULL)
    AND NOT EXISTS(SELECT 1 FROM short_comment_meta m JOIN short_comment parent ON parent.rowid=m.parent AND parent.clip=m.clip
      JOIN case_action a ON a.action='hide' AND a.clip=parent.clip AND a.target=parent.uid AND a.nonce=parent.nonce AND a.lifted_by IS NULL
      WHERE m.uid=c.uid AND m.nonce=c.nonce)`,
  `CREATE TRIGGER IF NOT EXISTS short_clip_cleanup AFTER DELETE ON short_clip BEGIN
    DELETE FROM short_comment_heart WHERE comment_id IN (SELECT rowid FROM short_comment WHERE clip=OLD.id);
    DELETE FROM short_comment_meta WHERE clip=OLD.id;
    DELETE FROM short_comment WHERE clip=OLD.id;
    DELETE FROM short_like WHERE clip=OLD.id;
  END`
];
export async function shortAccount(q, uid, input, json, hasStorage, mobile=false, piNumbers=false, adaptive=false, reactionIdentity={}) {
  const {op,clip} = input;
  if(op==='shortIndexProfile'){
    if(typeof input.name!=='string'||!input.name.trim())return json({error:'اسم غير صالح'},400);
    await saveShortProfile(q,uid,{name:input.name});
    return json({updated:true});
  }
  const stream=mobile||adaptive
    ? "CASE WHEN object_key NOT LIKE 'pi-display/%' THEN EXISTS(SELECT 1 FROM short_stream WHERE clip=visible_short_clips.id AND state='ready') ELSE 0 END AS streamReady,"
    : '';
  const poster=piNumbers||mobile
    ? "CASE WHEN object_key LIKE 'pi-display/%' THEN '/shorts/media/' || id || '?poster=1' END AS poster,"
    : '';
  const progressive=piNumbers?
    "CASE WHEN object_key LIKE 'pi-display/%' THEN 1 ELSE 0 END AS progressiveReady,":'';
  const policy="(SELECT COUNT(*) FROM short_visit WHERE clip=visible_short_clips.id) AS views,CASE WHEN object_key LIKE 'pi-display/%' THEN substr(object_key,49,36) END AS mediaRevision,"+'COALESCE((SELECT allow_download FROM short_download_policy WHERE clip=visible_short_clips.id),1) AS allowDownload,';
  const wire=row=>({...row,allowDownload:row.allowDownload!==0});
  const photos=input.includePhotos===true
    ? '(SELECT count FROM short_album WHERE clip=visible_short_clips.id) AS photoCount,'
    : '';
  const mediaFilter=input.includePhotos===true?"":"AND object_key NOT LIKE 'photos/%'";
  if(op==='shortHistory'){
    const before=input.before??Number.MAX_SAFE_INTEGER;
    if(!Number.isSafeInteger(before)||before<1)return json({error:'طلب غير صالح'},400);
    const {results}=await q(`SELECT s.id,s.title,s.owner,v.cursor,(SELECT COUNT(*) FROM short_visit WHERE clip=s.id) AS views,COALESCE((SELECT allow_download FROM short_download_policy WHERE clip=s.id),1) AS allowDownload FROM visible_short_clips s
      JOIN (SELECT clip,MAX(rowid) AS cursor FROM short_visit WHERE uid=? GROUP BY clip) v ON v.clip=s.id
      WHERE v.cursor<? ORDER BY v.cursor DESC LIMIT 21`,uid,before).all();
    return json({items:results.slice(0,20).map(wire),next:results.length>20?results[19].cursor:null});
  }
  if(op==='shortSearch'){
    const query=typeof input.query==='string'?input.query.trim().slice(0,100):'';
    const offset=input.offset??0;
    if(!query||!Number.isSafeInteger(offset)||offset<0||offset>10000||
      !['accounts','videos'].includes(input.kind))return json({error:'طلب غير صالح'},400);
    const term=query.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
    if(input.kind==='accounts'&&/^\d+$/.test(term)){
      const profile=offset?null:await profileByPublicNumber(q,term,piNumbers);
      return json({items:profile?[profile]:[],next:null});
    }
    const number=profileDisplayNumber('p.uid',piNumbers);
    const result=input.kind==='accounts'?
      await q(`SELECT p.uid,p.name,p.avatar,${number} AS number
        FROM short_profile p WHERE instr(lower(p.name),lower(?))>0
        ORDER BY p.name,p.uid LIMIT 21 OFFSET ?`,query,offset).all():
      await q(`SELECT ${policy} id,title,owner FROM visible_short_clips WHERE instr(lower(title),lower(?))>0 ${mediaFilter}
        ORDER BY rowid DESC LIMIT 21 OFFSET ?`,query,offset).all();
    return json({items:result.results.slice(0,20).map(row=>input.kind==='videos'?wire(row):row),next:result.results.length>20?offset+20:null});
  }
  if(op==='shortProfilePeople')return profilePeople(q,uid,input,json,piNumbers);
  if(op==='shortFriend'||op==='shortProfileSocial'||op==='shortProfileFollow')return profileSocial(q,uid,input,json,piNumbers);
  if (op === 'shortProfileList') {
    const owner = input.owner ?? uid;
    const before = input.before ?? Number.MAX_SAFE_INTEGER;
    if (typeof owner !== 'string' || !owner || owner.length > 128 ||
        !Number.isSafeInteger(before) || before < 1) return json({error:'طلب غير صالح'},400);
    const {results} = await q(
      `SELECT ${photos}${stream}${poster}${progressive}${policy} rowid AS cursor,id,title,owner FROM visible_short_clips WHERE owner=? AND object_key IS NOT NULL ${mediaFilter} AND length(id)=36 AND rowid<? ORDER BY rowid DESC LIMIT 31`,
      owner,before
    ).all();
    const clips = results.slice(0,30).map(wire);
    return json({clips,canDelete:uid === owner,nextCursor:results.length > 30 ? clips.at(-1).cursor : null});
  }
  if (op === 'shortList') {
    if(input.mode!==undefined){
      if(!validDiscoveryInput(input,true))return json({error:'طلب غير صالح'},400);
      return json(await shortDiscoveryPage(q,uid,input,`${photos}${stream}${poster}${progressive}${policy}`,mediaFilter));
    }
    const before = Number(input.before) || Number.MAX_SAFE_INTEGER;
    const rows = await q(`SELECT ${photos}${stream}${poster}${progressive}${policy} rowid AS cursor,id,title,owner FROM visible_short_clips
      WHERE object_key IS NOT NULL ${mediaFilter} AND length(id)=36 AND rowid<?
        AND NOT EXISTS(SELECT 1 FROM short_hidden WHERE viewer=? AND clip=visible_short_clips.id)
      ORDER BY rowid DESC LIMIT 30`, before,uid).all();
    return json({clips: rows.results.map(row => ({...wire(row),canDelete:row.owner === uid}))});
  }
  if (op === 'shortRandom') {
    const exclude = input.exclude ?? '';
    if (exclude !== '' && (typeof exclude !== 'string' || !publishedId.test(exclude)))
      return json({error:'طلب غير صالح'},400);
    const row = await q(`SELECT * FROM (
      SELECT ${photos}${stream}${poster}${progressive}${policy} rowid AS cursor,id,title,owner FROM visible_short_clips
      WHERE object_key IS NOT NULL ${mediaFilter} AND length(id)=36 AND id<>?
        AND NOT EXISTS(SELECT 1 FROM short_hidden WHERE viewer=? AND clip=visible_short_clips.id)
      ORDER BY rowid DESC LIMIT 30
    ) ORDER BY RANDOM() LIMIT 1`, exclude,uid).first();
    return json({clip:row ? {...wire(row),canDelete:row.owner === uid} : null});
  }
  if (op === 'shortLookup') {
    if(input.mode!==undefined){
      if(!validDiscoveryInput(input))return json({error:'طلب غير صالح'},400);
      const row=typeof clip==='string'&&publishedId.test(clip)&&await shortDiscoveryLookup(q,uid,input,
        `${photos}${stream}${poster}${progressive}${policy}`,mediaFilter);
      return json({clip:row?{...wire(row),canDelete:row.owner===uid}:null});
    }
    const row = publishedId.test(clip) && await q(`SELECT ${photos}${stream}${poster}${progressive}${policy} id,title,owner FROM visible_short_clips WHERE id=? AND object_key IS NOT NULL ${mediaFilter}`,clip).first();
    return json({clip: row ? {...wire(row),canDelete:row.owner === uid} : null});
  }
  if (op === 'shortPrepare') {
    if (!hasStorage) return json({error:'تخزين الفيديوهات غير مفعّل بعد'},503);
    const cues=input.cues??[], overlay=input.overlay??'';
    if(typeof overlay!=='string'||overlay.length>160)return json({error:'نص الفيديو غير صالح'},400);
    if(!Array.isArray(cues)||cues.length>80||cues.some((c,i)=>!c||!Number.isFinite(c.at)||c.at<0||c.at>3600||(i>0&&c.at<=cues[i-1].at)||typeof c.text!=='string'||!c.text.trim()||c.text.length>160))return json({error:'تحقّق من توقيت النص'},400);
    if(input.allowDownload!==undefined&&typeof input.allowDownload!=='boolean')return json({error:'اختيار غير صالح'},400);
    const notes=input.photos;
    if(notes!=null&&(!input.includePhotos||!Array.isArray(notes)||notes.length<1||notes.length>10||
      notes.some(note=>typeof note!=='string'||note.length>160)))return json({error:'صور غير صالحة'},400);
    if(input.music!=null&&!await validMusic(q,input.music,uid))return json({error:'المقطع الصوتي غير متاح'},400);
    await saveShortProfile(q,uid,input.profile);
    const id = crypto.randomUUID();
    const title = String(input.title || '').trim().slice(0,100);
    await q('INSERT INTO short_clip(id,owner,title) VALUES(?,?,?)',id,uid,title).run();
    if(!notes)await q('INSERT INTO short_download_policy VALUES(?,?)',id,Number(input.allowDownload===true)).run();
    if(notes)await q('INSERT INTO short_album VALUES(?,?,?)',id,JSON.stringify(notes),notes.length).run();
    if(input.music)await q('INSERT INTO short_music VALUES(?,?)',id,input.music).run();
    if(cues.length)await q('INSERT INTO short_captions VALUES(?,?)',id,JSON.stringify(cues.map(c=>({at:c.at,text:c.text.trim()})))).run();
    if(overlay.trim())await q('INSERT INTO short_overlay VALUES(?,?)',id,overlay.trim()).run();
    return json({id});
  }
  // Allow an authenticated owner to reset an unfinished ordinary video draft,
  // never a published post, photo album, or another account's draft.
  if(op==='shortDraftDownloadPolicy'){
    if(typeof input.allowDownload!=='boolean')return json({error:'اختيار غير صالح'},400);
    if(!publishedId.test(clip)||await q('SELECT 1 FROM viewer_zero_retired_public WHERE clip=?',clip).first())return json({error:'الفيديو غير متاح'},404);
    const saved=await q(`INSERT INTO short_download_policy(clip,allow_download)
      SELECT id,? FROM short_clip WHERE id=? AND owner=? AND object_key IS NULL
      AND NOT EXISTS(SELECT 1 FROM short_album WHERE clip=short_clip.id)
      AND NOT EXISTS(SELECT 1 FROM viewer_zero_retired_public WHERE clip=short_clip.id)
      ON CONFLICT(clip) DO UPDATE SET allow_download=excluded.allow_download`,Number(input.allowDownload),clip,uid).run();
    if(!saved.meta.changes){
      const existing=await q('SELECT object_key FROM short_clip WHERE id=? AND owner=?',clip,uid).first();
      return existing?.object_key?json({error:'الفيديو منشور بالفعل',code:'SHORT_ALREADY_PUBLISHED'},409):json({error:'الفيديو غير متاح'},404);
    }
    return json({allowDownload:input.allowDownload});
  }
  const owner=publishedId.test(clip)?(await q('SELECT owner FROM visible_short_clips WHERE id=? AND object_key IS NOT NULL',clip).first())?.owner:null;
  if(!owner)return json({error:'الفيديو غير متاح'},404);
  if(op==='shortDownloadPolicy'){
    if(owner!==uid)return json({error:'غير مصرح'},403);
    if(typeof input.allowDownload!=='boolean')return json({error:'اختيار غير صالح'},400);
    const saved=await q(`INSERT INTO short_download_policy(clip,allow_download)
      SELECT id,? FROM visible_short_clips WHERE id=? AND owner=? AND object_key NOT LIKE 'photos/%'
      ON CONFLICT(clip) DO UPDATE SET allow_download=excluded.allow_download`,Number(input.allowDownload),clip,uid).run();
    if(!saved.meta.changes)return json({error:'الفيديو غير متاح'},404);
    return json({allowDownload:input.allowDownload});
  }
  if(op==='shortHide'){
    await q('INSERT OR IGNORE INTO short_hidden(viewer,clip) VALUES(?,?)',uid,clip).run();
    return json({hidden:true});
  }
  if(op==='shortWatch'){
    if(typeof input.visit!=='string'||!publishedId.test(input.visit)||typeof input.finished!=='boolean')
      return json({error:'طلب غير صالح'},400);
    await q(`INSERT INTO short_visit VALUES(?,?,?,?) ON CONFLICT(clip,uid,visit)
      DO UPDATE SET finished=MAX(short_visit.finished,excluded.finished)`,clip,uid,input.visit,Number(input.finished)).run();
    return json({recorded:true,views:(await q('SELECT COUNT(*) views FROM short_visit WHERE clip=?',clip).first()).views});
  }
  if(op==='shortInsights'){
    if(owner!==uid)return json({error:'غير مصرح'},403);
    return json(await q('SELECT COUNT(*) views, COUNT(DISTINCT uid) viewers, COALESCE(SUM(finished),0) completed FROM short_visit WHERE clip=?',clip).first());
  }
  if(op==='shortReactions'){
    if(await q(`SELECT 1 WHERE EXISTS(SELECT 1 FROM short_hidden WHERE viewer=? AND clip=?)
      OR EXISTS(SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer=?) OR (uid=? AND peer=?)))`,uid,clip,uid,owner,owner,uid).first())return json({error:'غير مصرح'},403);
    const before=input.before??Number.MAX_SAFE_INTEGER,kind=input.kind??null;
    if(!Number.isSafeInteger(before)||before<1||(kind!==null&&!reactionTypes.includes(kind)))return json({error:'طلب غير صالح'},400);
    const own=owner===uid;
    const {results}=await q(`SELECT l.rowid cursor,l.uid,p.name,p.avatar, g.avatar AS roomAvatar,
      EXISTS(SELECT 1 FROM pi_profile_photo WHERE uid=l.uid) AS managedAvatar,
      (SELECT NULLIF(trim(m.name),'') FROM room_member m WHERE m.uid=l.uid
        AND trim(COALESCE(m.name,''))<>'' ORDER BY m.seen DESC LIMIT 1) AS roomName,
      ${reactionKind} reaction,
      EXISTS(SELECT 1 FROM visible_short_follow f WHERE f.viewer=? AND f.owner=l.uid) AS following,
      ${differentAccountOwners('l.uid','?')} AS canFollow,
      EXISTS(SELECT 1 FROM short_reaction_public s WHERE s.clip=l.clip AND s.uid=l.uid) AS publicReaction
      FROM short_like l LEFT JOIN short_reaction r ON r.clip=l.clip AND r.uid=l.uid LEFT JOIN short_profile p ON p.uid=l.uid
      LEFT JOIN gift_avatar g ON g.uid=l.uid
      WHERE l.clip=? AND l.rowid<? AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=l.uid)
      AND NOT EXISTS(SELECT 1 FROM direct_block b WHERE b.blocked=1 AND ((b.uid=? AND b.peer=l.uid) OR (b.uid=l.uid AND b.peer=?)))
      AND (?=1 OR l.uid=? OR EXISTS(SELECT 1 FROM short_reaction_public s WHERE s.clip=l.clip AND s.uid=l.uid))
      ${kind===null?'':'AND '+reactionKind+'=?'} ORDER BY l.rowid DESC LIMIT 21`,
      uid,uid,uid,uid,clip,before,uid,uid,Number(own),uid,...(kind===null?[]:[kind])).all();
    const page=results.slice(0,20),missing=page.filter(row=>!normalizedReactionName(row.name)).map(row=>row.uid);
    const names=missing.length&&reactionIdentity.resolveNames
      ?await Promise.resolve().then(()=>reactionIdentity.resolveNames(missing)).catch(()=>new Map()):new Map();
    const items=page.map(({cursor,roomAvatar,managedAvatar,roomName,...person})=>({
      ...person,
      name:normalizedReactionName(person.name)||normalizedReactionName(names?.get?.(person.uid))||(own?normalizedReactionName(roomName):'')||'',
      avatar:(person.avatar&&person.avatar!=='👤'?person.avatar:(!managedAvatar&&typeof roomAvatar==='string'&&roomAvatar.length<=36000?roomAvatar:person.avatar))||''
    }));
    return json({items:items.map(p=>({...p,following:!!p.following,canFollow:!!p.canFollow,publicReaction:!!p.publicReaction})),nextCursor:results.length>20?page.at(-1).cursor:null,ownPublic:!!await q('SELECT 1 FROM short_reaction_public WHERE clip=? AND uid=?',clip,uid).first()});
  }
  async function reactionVisibility(){
    if(typeof input.publicPreference==='boolean')await q('INSERT INTO short_reaction_preference VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET public=excluded.public',uid,Number(input.publicPreference)).run();
    if(input.publicReaction===true)await q('INSERT OR IGNORE INTO short_reaction_public SELECT clip,uid FROM short_like WHERE clip=? AND uid=?',clip,uid).run();
    else await q('DELETE FROM short_reaction_public WHERE clip=? AND uid=?',clip,uid).run();
  }
  async function indexReactionProfile(){
    if(normalizedReactionName(input.profile?.name)){
      await saveShortProfile(q,uid,input.profile);
    }else if(normalizedReactionName(reactionIdentity.actorName)){
      // Legacy clients had no profile payload. Do not overwrite a real profile
      // with a login name, but preserve a verified public displayName if absent.
      const previous=await q('SELECT name FROM short_profile WHERE uid=?',uid).first();
      if(!normalizedReactionName(previous?.name))await saveShortProfile(q,uid,{name:reactionIdentity.actorName});
    }
  }
  if(op==='shortReaction'){
    const value=input.reaction;
    if(value!==null&&!reactionTypes.includes(value))return json({error:'اختيار غير صالح'},400);
    if(value===null)await q('DELETE FROM short_like WHERE clip=? AND uid=?',clip,uid).run();
    else {
      await q(`INSERT INTO short_reaction(clip,uid,kind) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM visible_short_clips WHERE id=?)
       ON CONFLICT(clip,uid) DO UPDATE SET kind=excluded.kind`,clip,uid,value,clip).run();
      await indexReactionProfile();await reactionVisibility();
    }
    return json(await reactionState(q,uid,clip));
  }
  if (op === 'shortLike' || op === 'shortState') {
    if (op === 'shortLike') {
      if (typeof input.liked !== 'boolean') return json({error:'اختيار غير صالح'},400);
      if (input.liked) {
        await q('INSERT OR IGNORE INTO short_like(clip,uid) SELECT ?,? WHERE EXISTS(SELECT 1 FROM visible_short_clips WHERE id=? AND object_key IS NOT NULL)',clip,uid,clip).run();
        await indexReactionProfile();await reactionVisibility();
      }
      else await q('DELETE FROM short_like WHERE clip=? AND uid=?',clip,uid).run();
    }
    const state=await reactionState(q,uid,clip);
    if(op==='shortLike' && input.likeOnly===true)return json(input.withReactions===true?state:{likes:state.likes,liked:Boolean(state.liked)});
    const captions=op==='shortState'?await q('SELECT cues FROM short_captions WHERE clip=?',clip).first():null;
    const overlay=op==='shortState'?await q('SELECT body FROM short_overlay WHERE clip=?',clip).first():null;
    const album=op==='shortState'&&input.includePhotos?await q('SELECT notes FROM short_album WHERE clip=?',clip).first():null;
    const music=op==='shortState'&&input.includePhotos?await q('SELECT track FROM short_music WHERE clip=?',clip).first():null;
    const download=op==='shortState'?await q('SELECT allow_download FROM short_download_policy WHERE clip=?',clip).first():null;
    return json({...state,...(op==='shortState'?{allowDownload:download?.allow_download!==0,views:(await q('SELECT COUNT(*) views FROM short_visit WHERE clip=?',clip).first()).views}:{}),...(album?{photos:JSON.parse(album.notes)}:{}),...(music?{music:music.track}:{}),...(overlay?{overlay:overlay.body}:{}),...(captions?{cues:JSON.parse(captions.cues)}:{}),canDelete:owner===uid,canViewReactions:true,liked:Boolean(state.liked),...await authorState(q,uid,clip,owner)});
  }
  if (['shortComment','shortComments','shortCommentLike','shortFollow'].includes(op))return socialComments(q,uid,input,json,owner);
  if (op === 'shortGift') {
    const unitCost=await giftUnitCost(q,input.gift,mobile),{quantity=1}=input;
    if (unitCost===undefined || !giftQuantities.includes(quantity) || !publishedId.test(input.nonce)) return json({error:'هدية غير صالحة'},400);
    // Video support uses the sender's platform wallet and does not earn host points.
    const room='short/'+clip,cost=unitCost*quantity;
    const availability=managedGiftEligibility(input.gift,mobile,unitCost);
    if(input.gift.startsWith('managed-gift:')&&input.quotedUnitPrice!==unitCost)
      return json({error:'تغيّر سعر الهدية. أعد فتح صندوق الهدايا.'},409);
    await q(`INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits,wallet_scope) SELECT ?,?,?,'',?,?,0,? WHERE (${diamondBalance(mobile)})>=? AND ${availability.sql} AND EXISTS(SELECT 1 FROM visible_short_clips WHERE id=? AND object_key IS NOT NULL) ON CONFLICT(sender,nonce) DO NOTHING`,
      uid,input.nonce,room,input.gift,cost,walletScope(mobile),uid,uid,cost,...availability.args,clip).run();
    const receipt=await q(`SELECT room,gift,cost FROM paid_room_gift g WHERE sender=? AND nonce=? AND (${giftWalletScope})=?`,uid,input.nonce,walletScope(mobile)).first();
    if (receipt?.room!==room || receipt?.gift!==input.gift || receipt?.cost!==cost) return json({error:'تعذّر إرسال الهدية. تحقّق من رصيد الماس المشترى'},409);
    return json({sent:true});
  }
  return json({error:'طلب غير صالح'},400);
}

export async function deleteShort(q, uid, id, json, bucket, videos, {mobile=false, allowAppOwner=mobile, configuredOwnerUid,piBucket}={}) {
  if (typeof id !== 'string' || !publishedId.test(id)) return json({error:'لا يمكن حذف هذا الفيديو'},403);
  const row = await q('SELECT owner,object_key FROM short_clip WHERE id=?',id).first();
  if (!row) return json({deleted:true});
  if (row.owner !== uid && !(allowAppOwner && await isAppOwner(q,uid,configuredOwnerUid)))
    return json({error:mobile?'غير مصرح':'يمكن لصاحب الفيديو فقط حذفه'},403);
  if (!row.object_key) return json({error:'الفيديو غير منشور'},409);
  try {
    if(row.object_key.startsWith('photos/')){
      const album=await q('SELECT count FROM short_album WHERE clip=?',id).first();
      if(album)await removeAlbum(videos,bucket,row.object_key,album.count);
    }else if (row.object_key.startsWith(piDisplayPrefix)) {
      if (!piBucket) return json({error:'التخزين غير متاح'},503);
      await piBucket.delete([row.object_key,piPosterKey(row.object_key)]);
    }else if (row.object_key.startsWith('cloud/')) {
      if (!videos) return json({error:'التخزين غير متاح'},503);
      if (id===compatibleClipId) {
        const compatible=await removeVideo(videos,compatibleClipKey);
        if (!compatible.ok) return json({error:'تعذّر حذف الفيديو. حاول مجددًا'},503);
      }
      const result = await removeVideo(videos, row.object_key);
      if (!result.ok) return json({error:'تعذّر حذف الفيديو. حاول مجددًا'},503);
    } else {
      if (!bucket) return json({error:'التخزين غير متاح'},503);
      await bucket.delete(row.object_key);
    }
    await q('DELETE FROM short_clip WHERE id=? AND owner=? AND object_key=?',id,row.owner,row.object_key).run();
    return json({deleted:true});
  } catch {
    return json({error:'تعذّر حذف الفيديو. حاول مجددًا'},503);
  }
}

export async function receiveShort(request, bucket, q, uid, id, json, videos) {
  if(await q('SELECT 1 FROM viewer_zero_retired_public WHERE clip=?',id).first())return json({error:'الفيديو غير متاح'},404);
  if (!bucket && !videos) return json({error:'تخزين الفيديوهات غير مفعّل بعد'},503);
  const row=await q('SELECT object_key FROM short_clip WHERE owner=? AND id=?',uid,id).first();
  if (!row) return json({error:'الفيديو غير موجود'},404);
  if (row.object_key) return json({id});
  let key;
  const album=await q('SELECT count FROM short_album WHERE clip=?',id).first();
  if(album){
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'صور غير صالحة'},400);
    const body=await readAlbumBody(request);
    if(body===null)return json({error:'حجم الصور أكبر من الحد المسموح'},413);
    let images;
    try{images=JSON.parse(body);}catch{return json({error:'صور غير صالحة'},400);}
    if(!Array.isArray(images)||images.length!==album.count||images.some(value=>
      typeof value!=='string'||value.length>800000||!/^\/9j\/[a-zA-Z0-9+/]*={0,2}$/.test(value)))
      return json({error:'صور غير صالحة'},400);
    let bytes;
    try{bytes=images.map(value=>Uint8Array.from(atob(value),ch=>ch.charCodeAt(0)));}catch{return json({error:'صور غير صالحة'},400);}
    key='photos/'+id+'/'+crypto.randomUUID();
    const results=await Promise.allSettled(bytes.map(async(data,i)=>{
      if(videos){
        const stored=await photoObject(videos,key,i).fetch('https://video.internal/photo',{method:'PUT',body:data});
        if(!stored.ok)throw Error('Could not store photo');
      }else await bucket.put(photoPath(key,i),data,{httpMetadata:{contentType:'image/jpeg'}});
    }));
    if(results.some(result=>result.status==='rejected')){
      await removeAlbum(videos,bucket,key,album.count);
      return json({error:'تعذّر رفع الصور'},503);
    }
  }else if (videos) {
    key = 'cloud/' + id;
    const stored = await putVideo(videos, key, request);
    if (!stored.ok) return stored;
  } else {
    const bytes = await readMp4(request);
    if (bytes instanceof Response) return bytes;
    key = 'shorts/' + crypto.randomUUID() + '.mp4';
    await bucket.put(key, bytes, {httpMetadata: {contentType: 'video/mp4'}});
  }
  const outcome=await q('UPDATE short_clip SET object_key=? WHERE id=? AND owner=? AND object_key IS NULL AND NOT EXISTS(SELECT 1 FROM viewer_zero_retired_public WHERE clip=short_clip.id)',key,id,uid).run();
  if(album&&!outcome.meta.changes)await removeAlbum(videos,bucket,key,album.count);
  if (!album && !videos && !outcome.meta.changes) await bucket.delete(key);
  return json({id});
}

export async function serveShort(request, bucket, q, id, json, videos, piBucket, authorizedRow=null) {
  if (!bucket && !videos && !piBucket) return json({error:'التخزين غير متاح'},503);
  const row=authorizedRow??await q('SELECT object_key FROM visible_short_clips WHERE id=? AND object_key IS NOT NULL',id).first();
  if (!row) return json({error:'الفيديو غير موجود'},404);
  const officialDownload=new URL(request.url).searchParams.get('download')==='1'&&!row.object_key.startsWith('photos/');
  if(officialDownload&&(await q('SELECT allow_download FROM short_download_policy WHERE clip=?',id).first())?.allow_download===0)
    return new Response(JSON.stringify({error:'صاحب الفيديو لا يسمح بالتنزيل'}),{status:403,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  const downloadable=response=>{
    if(!officialDownload||!response.ok)return response;
    const result=new Response(response.body,response);
    result.headers.set('Content-Disposition','attachment; filename="Clipi-'+id+'.mp4"');
    result.headers.set('Cache-Control','private, no-store');
    return result;
  };
  if (row.object_key.startsWith(piDisplayPrefix)) {
    if (!piBucket) return json({error:'التخزين غير متاح'},503);
    if (new URL(request.url).searchParams.get('poster') === '1') {
      const key = piPosterKey(row.object_key);
      const image = await (request.method === 'HEAD' ? piBucket.head(key) : piBucket.get(key));
      return image ? new Response(image.body ?? null, {headers:{
        'Content-Type':'image/jpeg','Content-Length':String(image.size),'Cache-Control':'private, no-store'
      }}) : json({error:'الصورة غير متاحة'},404);
    }
    // Only trusted processor outputs use this direct path. The catalog row
    // is checked above on every request, so hidden/deleted media stay private.
    return downloadable(await progressiveBucketPlayback(request,piBucket,row.object_key)||json({error:'الفيديو غير موجود'},404));
  }
  if(row.object_key.startsWith('photos/')){
    const index=new URL(request.url).searchParams.get('photo')??'0';
    if(!/^[0-9]$/.test(index))return json({error:'الصورة غير متاحة'},404);
    if(videos)return photoObject(videos,row.object_key,index)
      .fetch('https://video.internal/photo',{method:request.method});
    const image=await bucket?.get(photoPath(row.object_key,index));
    if(!image)return json({error:'الصورة غير متاحة'},404);
    return new Response(request.method==='HEAD'?null:image.body,{headers:{
      'Content-Type':'image/jpeg','Content-Length':String(image.size),'Cache-Control':'private, no-store'
    }});
  }
  if (row.object_key.startsWith('cloud/')) {
    if (!videos) return json({error:'التخزين غير متاح'},503);
    if (id===compatibleClipId && useAndroidPlayback(request)) {
      const compatible=await getVideo(videos,compatibleClipKey,request);
      if (compatible.ok || compatible.status===416) {
        const response=new Response(compatible.body,compatible);
        response.headers.set('Cache-Control','private, no-store');
        response.headers.set('X-Clipi-Video-Codec','avc1');
        return downloadable(response);
      }
    }
    const stored = await getVideo(videos, row.object_key, request);
    const response = new Response(stored.body, stored);
    response.headers.set('Cache-Control', 'private, no-store');
    return downloadable(response);
  }
  if (!bucket) return json({error:'التخزين غير متاح'},503);
  const head = await bucket.head(row.object_key);
  if (!head) return json({error:'الفيديو غير موجود'},404);
  const spec = playback(request, head.size);
  if (spec instanceof Response) return spec;
  spec.headers.set('Cache-Control', 'private, no-store');
  const response = await bucketPlayback(request,bucket,row.object_key,head,spec);
  return downloadable(response || json({error:'الفيديو غير موجود'},404));
}

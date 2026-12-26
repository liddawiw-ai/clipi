import {managedGiftEventSql,ownerManagedGiftCost} from './owner-admin.mjs';
import {giftCategories} from '../pi-web/owner-admin-catalog.mjs';
import {shortVideoDuration} from '../pi-web/short-upload-limits.mjs';
import {giftWebmMime,hasEbmlHeader,webmGiftDuration} from './gift-webm.mjs';
import {roomLuckGifts,roomVideoGifts,roomVideoGiftCost} from '../room-video-gifts.mjs';
import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {readBoundedBytes,RequestBodyTooLarge} from './http-safety.mjs';
import {wealthGateId,wealthGateVersion,wealthGateVersionedPath,wealthGateAssetPath,isOriginalWealthGate} from '../wealth-gate-media.mjs';
import {faresId,faresVersion,faresVersionedPath,faresAssetPath,isOriginalFares} from '../fares-media.mjs';
import {serveEntranceFilm} from './entrance-film.mjs';

export const customGiftSchema=`CREATE TABLE IF NOT EXISTS custom_gift(
  id TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,name_key TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,pi_price INTEGER,phone_price INTEGER,mime TEXT NOT NULL,created_by TEXT NOT NULL
)`;
export const customGiftPath=/^\/custom-gift-media\/([0-9a-f-]{36})$/;
const categories=['هدايا صغيرة','فاخر'];
const maxGifts=200;
const sizeLimit=12*1024*1024;
const nameKey=name=>name.normalize('NFKC').toLowerCase();
export const dreamShipGiftPath='/entrance-cinema/dream-ship-gift.mp4';
const dreamShipGift={id:'dream-ship-gift',name:'سفينة الأحلام',category:'فاخر',mime:'video/mp4',
  piPrice:1000000,phonePrice:200000,path:dreamShipGiftPath};
const builtInNames=new Set([...roomLuckGifts,...roomVideoGifts].map(gift=>nameKey(gift[1])));
builtInNames.add(nameKey(dreamShipGift.name));
const priceColumn=mobile=>mobile?'phone_price':'pi_price';
const dreamShipPrice=mobile=>mobile?dreamShipGift.phonePrice:dreamShipGift.piPrice;

export const customGiftVisibilitySchema=[
  `CREATE TABLE IF NOT EXISTS custom_gift_visibility(
    revision INTEGER PRIMARY KEY, gift_id TEXT NOT NULL,
    target TEXT NOT NULL CHECK(target IN ('pi','phone','both')),
    hidden INTEGER NOT NULL CHECK(hidden IN (0,1)), owner TEXT NOT NULL, changed_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS custom_gift_visibility_current ON custom_gift_visibility(gift_id,revision DESC)',
  `CREATE TABLE IF NOT EXISTS custom_gift_pi_media(
    gift_id TEXT NOT NULL, revision INTEGER NOT NULL, media_id TEXT NOT NULL UNIQUE,
    mime TEXT NOT NULL, owner TEXT NOT NULL, changed_at INTEGER NOT NULL, PRIMARY KEY(gift_id,revision)
  )`
];

const giftHiddenSql=(id,mobile)=>`COALESCE((SELECT hidden FROM custom_gift_visibility
  WHERE gift_id=${id} AND target IN ('both','${mobile?'phone':'pi'}') ORDER BY revision DESC LIMIT 1),0)`;

// Media revisions are Pi-only; legacy media and every price/identity row stay unchanged.
const piMediaRevision=id=>`COALESCE((SELECT MAX(revision) FROM custom_gift_pi_media WHERE gift_id=${id}),0)`;
const piMediaMime=id=>`(SELECT mime FROM custom_gift_pi_media WHERE gift_id=${id} ORDER BY revision DESC LIMIT 1)`;
const piMediaPath=(id,revision)=>'/custom-gift-media/'+id+(revision?'?piRev='+revision:'');
async function ownerGiftCatalog(q){
  const {results:gifts}=await q(`WITH catalog(id,name,category,piPrice,phonePrice,mime,editable,piRevision) AS (
    SELECT id,name,category,pi_price,phone_price,COALESCE(${piMediaMime('custom_gift.id')},mime),pi_price IS NOT NULL,${piMediaRevision('custom_gift.id')} FROM custom_gift
    UNION ALL SELECT ?,?,?,?,?,?,0,0
  ) SELECT c.*, ${giftHiddenSql('c.id',false)} AS piHidden, ${giftHiddenSql('c.id',true)} AS phoneHidden
    FROM catalog c ORDER BY c.category,c.name`,
    dreamShipGift.id,dreamShipGift.name,dreamShipGift.category,dreamShipGift.piPrice,dreamShipGift.phonePrice,dreamShipGift.mime).all();
  const {results:history}=await q(`SELECT v.revision,COALESCE(g.name,?) AS name,v.target,
    v.hidden,v.changed_at AS changedAt FROM custom_gift_visibility v
    LEFT JOIN custom_gift g ON g.id=v.gift_id ORDER BY v.revision DESC LIMIT 20`,dreamShipGift.name).all();
  return {gifts:gifts.map(gift=>({...gift,previewPath:gift.editable?piMediaPath(gift.id,gift.piRevision):null})),history};
}

export async function manageCustomGift(q,uid,owner,input,json){
  if(!await isAppOwner(q,uid,owner))return json({error:'هذا الإجراء متاح لمالك التطبيق فقط'},403);
  if(input.op==='ownerGiftCatalog')return json(await ownerGiftCatalog(q));
  const {id,target,hidden}=input;
  if(typeof id!=='string'||id.length>36||!['pi','phone','both'].includes(target)||typeof hidden!=='boolean')
    return json({error:'اختيار الهدية أو النسخة غير صالح'},400);
  const gift=id===dreamShipGift.id?dreamShipGift:
    await q('SELECT pi_price AS piPrice,phone_price AS phonePrice FROM custom_gift WHERE id=?',id).first();
  if(!gift||(target==='pi'&&gift.piPrice==null)||(target==='phone'&&gift.phonePrice==null))
    return json({error:'الهدية غير متاحة في النسخة المختارة'},404);
  const result=await q(`INSERT INTO custom_gift_visibility(gift_id,target,hidden,owner,changed_at)
    SELECT ?,?,?,?,? WHERE ${appOwnerSql('?')}`,id,target,Number(hidden),uid,Date.now(),uid,owner??null,uid).run();
  if(result.meta.changes!==1)return json({error:'هذا الإجراء متاح لمالك التطبيق فقط'},403);
  return json(await ownerGiftCatalog(q));
}


export function customGiftTile({id,key,name,category,price,mime,path='/custom-gift-media/'+id,piRevision=0,image,video,videoMime,audio,size,seconds,nameEn}){
  if(key)return ['🎁',key,price,id,giftCategories[category],null,image,
    {path:video||image,mime:video?(videoMime??'video/mp4'):'image/png',audio,size,seconds,nameAr:name,nameEn}];
  if(piRevision>0)path=piMediaPath(id,piRevision);
  else if(id===wealthGateId&&mime==='video/mp4')path=wealthGateVersionedPath;
  else if(id===faresId&&mime==='video/mp4')path=faresVersionedPath;
  return [id===dreamShipGift.id?'🚢':'🎁',name,price,id,category,null,mime.startsWith('image/')?path:null,{path,mime}];
}

export async function customGiftCatalog(q,mobile){
  const price=priceColumn(mobile);
  const {results}=await q(`SELECT id,name,category,${price} AS price,${mobile?'mime':`COALESCE(${piMediaMime('custom_gift.id')},mime)`} AS mime,${mobile?'0':piMediaRevision('custom_gift.id')} AS piRevision
    FROM custom_gift WHERE ${price} IS NOT NULL AND NOT ${giftHiddenSql('custom_gift.id',mobile)} ORDER BY rowid DESC LIMIT ?`,maxGifts).all();
  const catalog=results.map(customGiftTile);
  const dreamShip=await q(`SELECT ${giftHiddenSql('?',mobile)} AS hidden`,dreamShipGift.id).first();
  if(!dreamShip?.hidden)catalog.push(customGiftTile({...dreamShipGift,price:dreamShipPrice(mobile)}));
  return catalog;
}

export async function giftUnitCost(q,name,mobile){
  if(typeof name==='string'&&name.startsWith('managed-gift:'))return ownerManagedGiftCost(q,name,mobile);
  if(name===dreamShipGift.name){
    const state=await q(`SELECT ${giftHiddenSql('?',mobile)} AS hidden`,dreamShipGift.id).first();
    return state?.hidden?undefined:dreamShipPrice(mobile);
  }
  const builtIn=roomVideoGiftCost(name,mobile);
  if(builtIn!==undefined||typeof name!=='string'||name.length>50)return builtIn;
  return (await q(`SELECT ${priceColumn(mobile)} AS price FROM custom_gift WHERE name=? AND NOT ${giftHiddenSql('custom_gift.id',mobile)}`,name).first())?.price??undefined;
}

export function customGiftEventSql(gift,mobile,sender,source,nonce){
  const price=priceColumn(mobile);
  const dreamShip=JSON.stringify({...dreamShipGift,price:dreamShipPrice(mobile)});
  return `CASE WHEN ${gift} LIKE 'managed-gift:%' THEN ${managedGiftEventSql(gift,sender,source,nonce)} WHEN ${gift}='${dreamShipGift.name}' THEN '${dreamShip}' ELSE
    (SELECT json_object('id',id,'name',name,'category',category,'price',${price},'mime',${mobile?'mime':`COALESCE(${piMediaMime('custom_gift.id')},mime)`},'piRevision',${mobile?'0':piMediaRevision('custom_gift.id')})
    FROM custom_gift WHERE name=${gift} AND ${price} IS NOT NULL) END AS customGift`;
}

function mimeOf(bytes){
  const text=(start,end)=>String.fromCharCode(...bytes.subarray(start,end));
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.length>4)return 'image/jpeg';
  if(text(0,8)==='\x89PNG\r\n\x1a\n'&&text(12,16)==='IHDR')return 'image/png';
  if(text(0,4)==='RIFF'&&text(8,12)==='WEBP')return 'image/webp';
  if(text(4,8)==='ftyp'&&bytes.length>=24&&['isom','iso2','mp41','mp42','avc1','M4V ','iso5','iso6'].includes(text(8,12)))return 'video/mp4';
  if(hasEbmlHeader(bytes))return giftWebmMime;
  return null;
}

async function invalidGiftVideo(mime,bytes){
  if(!mime.startsWith('video/'))return false;
  const seconds=await (mime===giftWebmMime?webmGiftDuration(bytes):shortVideoDuration(bytes));
  return seconds===null||seconds>20;
}

const parsePrice=value=>value===null||value===''?null:/^\d{1,7}$/.test(value)&&+value>0&&+value<=1000000?+value:NaN;
const mediaStub=(media,id)=>media.get(media.idFromName('custom-gift:'+id));
const internal='https://video.internal/custom-gift';

export async function publishCustomGift(q,media,request,uid,owner,json,mobile=false){
  if(!await isAppOwner(q,uid,owner))return json({error:'غير مصرح'},403);
  if(!media)return json({error:'التخزين غير متاح'},503);
  const fields=new URL(request.url).searchParams;
  if(fields.has('replace')){
    if(mobile||!uid.startsWith('pi:'))return json({error:'غير مصرح'},403);
    return replacePiGift(q,media,request,uid,owner,json,fields);
  }
  const name=(fields.get('name')??'').trim().normalize('NFC');
  const category=fields.get('category'),pi=parsePrice(fields.get('pi')),phone=parsePrice(fields.get('phone'));
  if(!name||name.length>50||/[\p{Cc}\p{Cf}]/u.test(name)||!categories.includes(category)||
    Number.isNaN(pi)||Number.isNaN(phone)||(pi===null&&phone===null))
    return json({error:'أدخل اسم الهدية ونوعها وسعرًا صحيحًا'},400);
  const key=nameKey(name);
  if(builtInNames.has(key)||await q('SELECT 1 FROM custom_gift WHERE name_key=?',key).first())
    return json({error:'اسم الهدية مستخدم بالفعل'},409);
  let bytes;
  try{bytes=await readBoundedBytes(request,sizeLimit);}
  catch(error){if(error instanceof RequestBodyTooLarge)return json({error:'حجم ملف الهدية يجب ألا يتجاوز 12 ميغابايت'},413);throw error;}
  const mime=mimeOf(bytes);
  if(!mime)return json({error:'اختر صورة JPEG أو PNG أو WebP أو فيديو MP4 أو WebM'},415);
  if(mime===giftWebmMime&&(mobile||pi===null||phone!==null))
    return json({error:'فيديو WebM متاح لهدايا Pi Browser فقط'},415);
  if(await invalidGiftVideo(mime,bytes))return json({error:'اختر فيديو صالحًا مدته 20 ثانية أو أقل'},422);
  const id=crypto.randomUUID(),stub=mediaStub(media,id);
  const uploaded=await stub.fetch(internal,{method:'PUT',headers:{'Content-Type':mime},body:bytes});
  if(!uploaded.ok)return json({error:'تعذّر حفظ ملف الهدية'},503);
  try{
    const result=await q(`INSERT INTO custom_gift(id,name,name_key,category,pi_price,phone_price,mime,created_by)
      SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM custom_gift)<? AND ${appOwnerSql('?')}
      ON CONFLICT(name_key) DO NOTHING`,id,name,key,category,pi,phone,mime,uid,maxGifts,uid,owner??null,uid).run();
    if(result.meta.changes)return json({id,name},201);
  }catch(error){
    // D1 may have committed despite a transient connection failure. Keep media in that case.
    const saved=await q('SELECT 1 FROM custom_gift WHERE id=?',id).first();
    if(saved)return json({id,name},201);
    await stub.fetch(internal,{method:'DELETE'}).catch(()=>{});
    throw error;
  }
  await stub.fetch(internal,{method:'DELETE'}).catch(()=>{});
  return json({error:'تعذّرت الإضافة. تحقّق من الاسم ومن عدد الهدايا المنشورة.'},409);
}

async function replacePiGift(q,media,request,uid,owner,json,fields){
  const id=fields.get('replace'),expected=fields.get('revision');
  if(!customGiftPath.test('/custom-gift-media/'+id)||!/^\d{1,9}$/.test(expected??'')||Array.from(fields.keys()).some(k=>!['replace','revision'].includes(k)))return json({error:'طلب غير صالح'},400);
  const revision=Number(expected);
  const current=await q(`SELECT ${piMediaRevision('custom_gift.id')} AS revision FROM custom_gift WHERE id=? AND pi_price IS NOT NULL`,id).first();
  if(!current)return json({error:'الهدية غير متاحة في النسخة المختارة'},404);
  if(current.revision!==revision)return json({error:'تغيّر السجل أو حُذف. أعد التحميل.'},409);
  let bytes;
  try{bytes=await readBoundedBytes(request,sizeLimit);}
  catch(error){if(error instanceof RequestBodyTooLarge)return json({error:'حجم ملف الهدية يجب ألا يتجاوز 12 ميغابايت'},413);throw error;}
  const mime=mimeOf(bytes);
  if(!mime)return json({error:'اختر صورة JPEG أو PNG أو WebP أو فيديو MP4 أو WebM'},415);
  if(await invalidGiftVideo(mime,bytes))return json({error:'اختر فيديو صالحًا مدته 20 ثانية أو أقل'},422);
  const mediaId=crypto.randomUUID(),stub=mediaStub(media,mediaId);
  const uploaded=await stub.fetch(internal,{method:'PUT',headers:{'Content-Type':mime},body:bytes});
  if(!uploaded.ok)return json({error:'تعذّر حفظ ملف الهدية'},503);
  const savedResponse=()=>json({id,revision:revision+1,previewPath:piMediaPath(id,revision+1),mime});
  try{
    const result=await q(`INSERT INTO custom_gift_pi_media(gift_id,revision,media_id,mime,owner,changed_at)
      SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM custom_gift WHERE id=? AND pi_price IS NOT NULL)
      AND ${piMediaRevision('?')}=? AND ${appOwnerSql('?')}
      ON CONFLICT(gift_id,revision) DO NOTHING`,id,revision+1,mediaId,mime,uid,Date.now(),id,id,revision,uid,owner??null,uid).run();
    if(result.meta.changes)return savedResponse();
  }catch(e){
    // Never destroy bytes if D1 may have committed despite a connection error.
    if(await q('SELECT 1 FROM custom_gift_pi_media WHERE media_id=?',mediaId).first())return savedResponse();
    await stub.fetch(internal,{method:'DELETE'}).catch(()=>{});
    throw e;
  }
  await stub.fetch(internal,{method:'DELETE'}).catch(()=>{});
  return json({error:'تغيّر السجل أو حُذف. أعد التحميل.'},409);
}

export async function serveCustomGift(q,media,request,id,json,assets){
  const query=new URL(request.url).searchParams;
  const piRev=query.get('piRev');
  if(piRev!==null){
    if(!media||!/^\d{1,9}$/.test(piRev)||+piRev<1)return json({error:'الهدية غير متاحة'},404);
    const replacement=await q('SELECT p.media_id FROM custom_gift_pi_media p JOIN custom_gift g ON g.id=p.gift_id WHERE p.gift_id=? AND p.revision=? AND g.pi_price IS NOT NULL',id,+piRev).first();
    if(!replacement)return json({error:'الهدية غير متاحة'},404);
    return mediaStub(media,replacement.media_id).fetch(internal,{method:request.method,headers:request.headers});
  }
  const version=query.get('v');
  const remux=id===wealthGateId&&version===wealthGateVersion?{asset:wealthGateAssetPath,eligible:isOriginalWealthGate}:
    id===faresId&&version===faresVersion?{asset:faresAssetPath,eligible:isOriginalFares}:null;
  const wantsRemux=!!remux;
  const row=await q(wantsRemux?'SELECT * FROM custom_gift WHERE id=?':'SELECT 1 FROM custom_gift WHERE id=?',id).first();
  if(!media||!row)return json({error:'الهدية غير متاحة'},404);
  // Versioned clients receive original H.264 plus safely normalized native
  // AAC, preserving range/HEAD support. A later owner upload or a missing
  // static asset always falls through to the actual current media store.
  if(remux&&assets&&remux.eligible(row)){
    try{
      const response=await serveEntranceFilm(new Request(new URL(remux.asset,request.url),{method:request.method,headers:request.headers}),assets);
      if([200,206,304,416].includes(response.status)){
        const headers=new Headers(response.headers);
        headers.set('Cache-Control','no-cache');
        return new Response(response.body,{status:response.status,headers});
      }
    }catch{ /* Existing original media remains available. */ }
  }
  const original=await mediaStub(media,id).fetch(internal,{method:request.method,headers:request.headers});
  if(!wantsRemux)return original;
  const headers=new Headers(original.headers);headers.set('Cache-Control','no-cache');
  return new Response(original.body,{status:original.status,headers});
}


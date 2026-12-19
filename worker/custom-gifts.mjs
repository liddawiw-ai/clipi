import {shortVideoDuration} from '../pi-web/short-upload-limits.mjs';
import {roomLuckGifts,roomVideoGifts,roomVideoGiftCost} from '../room-video-gifts.mjs';
import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {readBoundedBytes,RequestBodyTooLarge} from './http-safety.mjs';
import {mp4EditedDuration} from './mp4-fast-start.mjs';

export const customGiftSchema=`CREATE TABLE IF NOT EXISTS custom_gift(
  id TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,name_key TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,pi_price INTEGER,phone_price INTEGER,mime TEXT NOT NULL,created_by TEXT NOT NULL
)`;
const giftRevisionSchema=[
  `CREATE TABLE IF NOT EXISTS custom_gift_previous(
    id TEXT NOT NULL, revision INTEGER NOT NULL, name TEXT NOT NULL, name_key TEXT NOT NULL,
    category TEXT NOT NULL, pi_price INTEGER, phone_price INTEGER, mime TEXT NOT NULL, media_id TEXT,
    paid_through INTEGER, trial_through INTEGER, moral_through INTEGER,
    PRIMARY KEY(id,revision)
  )`,
  'CREATE INDEX IF NOT EXISTS custom_gift_previous_name ON custom_gift_previous(name_key)',
  'CREATE INDEX IF NOT EXISTS custom_gift_previous_event ON custom_gift_previous(name,revision)',
  'CREATE INDEX IF NOT EXISTS custom_gift_previous_media ON custom_gift_previous(media_id)',
  `CREATE TRIGGER IF NOT EXISTS custom_gift_save_previous BEFORE UPDATE ON custom_gift
    BEGIN INSERT INTO custom_gift_previous(id,revision,name,name_key,category,pi_price,phone_price,mime,media_id,
      paid_through,trial_through,moral_through)
    VALUES(OLD.id,OLD.revision,OLD.name,OLD.name_key,OLD.category,OLD.pi_price,OLD.phone_price,OLD.mime,OLD.media_id,
      (SELECT MAX(rowid) FROM paid_room_gift),(SELECT MAX(rowid) FROM phone_trial_gift),
      (SELECT MAX(rowid) FROM moral_support_activity)); END`,
];

export async function upgradeCustomGifts(db,q){
  const columns=async()=>new Set((await q('PRAGMA table_info(custom_gift)').all()).results.map(row=>row.name));
  const existing=await columns();
  const additions={revision:'INTEGER NOT NULL DEFAULT 0',media_id:'TEXT'};
  const missing=Object.entries(additions).filter(([name])=>!existing.has(name));
  try{
    await db.batch([...missing.map(([name,type])=>`ALTER TABLE custom_gift ADD COLUMN ${name} ${type}`),
      ...giftRevisionSchema].map(sql=>db.prepare(sql)));
  }catch(error){
    if(!/duplicate column name/i.test(error.message))throw error;
    const current=await columns();
    if(!Object.keys(additions).every(name=>current.has(name)))throw error;
    await db.batch(giftRevisionSchema.map(sql=>db.prepare(sql)));
  }
}
export const customGiftPath=/^\/custom-gift-media\/([0-9a-f-]{36})$/;
const categories=['هدايا صغيرة','فاخر'];
const maxGifts=200;
const sizeLimit=12*1024*1024;
const durationLimit=20;
const sizeError='حجم ملف الهدية يجب ألا يتجاوز 12 ميغابايت';
const durationError='مدة فيديو الهدية تتجاوز 20 ثانية. قصّر الفيديو ثم حاول مجددًا.';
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
  'CREATE INDEX IF NOT EXISTS custom_gift_visibility_current ON custom_gift_visibility(gift_id,revision DESC)'
];

const giftHiddenSql=(id,mobile)=>`COALESCE((SELECT hidden FROM custom_gift_visibility
  WHERE gift_id=${id} AND target IN ('both','${mobile?'phone':'pi'}') ORDER BY revision DESC LIMIT 1),0)`;

async function ownerGiftCatalog(q){
  const {results:gifts}=await q(`WITH catalog(id,name,category,piPrice,phonePrice,revision) AS (
    SELECT id,name,category,pi_price,phone_price,revision FROM custom_gift
    UNION ALL SELECT ?,?,?,?,?,NULL
  ) SELECT c.*, ${giftHiddenSql('c.id',false)} AS piHidden, ${giftHiddenSql('c.id',true)} AS phoneHidden
    FROM catalog c ORDER BY c.category,c.name`,
    dreamShipGift.id,dreamShipGift.name,dreamShipGift.category,dreamShipGift.piPrice,dreamShipGift.phonePrice).all();
  const {results:history}=await q(`SELECT v.revision,COALESCE(g.name,?) AS name,v.target,
    v.hidden,v.changed_at AS changedAt FROM custom_gift_visibility v
    LEFT JOIN custom_gift g ON g.id=v.gift_id ORDER BY v.revision DESC LIMIT 20`,dreamShipGift.name).all();
  return {gifts,history};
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


export function customGiftTile({id,name,category,price,mime,path='/custom-gift-media/'+id}){
  return [id===dreamShipGift.id?'🚢':'🎁',name,price,id,category,null,mime.startsWith('image/')?path:null,{path,mime}];
}

export async function customGiftCatalog(q,mobile){
  const price=priceColumn(mobile);
  const {results}=await q(`SELECT id,name,category,${price} AS price,mime,'/custom-gift-media/'||COALESCE(media_id,id) AS path
    FROM custom_gift WHERE ${price} IS NOT NULL AND NOT ${giftHiddenSql('custom_gift.id',mobile)} ORDER BY rowid DESC LIMIT ?`,maxGifts).all();
  const catalog=results.map(customGiftTile);
  const dreamShip=await q(`SELECT ${giftHiddenSql('?',mobile)} AS hidden`,dreamShipGift.id).first();
  if(!dreamShip?.hidden)catalog.push(customGiftTile({...dreamShipGift,price:dreamShipPrice(mobile)}));
  return catalog;
}

export async function giftUnitCost(q,name,mobile){
  if(name===dreamShipGift.name){
    const state=await q(`SELECT ${giftHiddenSql('?',mobile)} AS hidden`,dreamShipGift.id).first();
    return state?.hidden?undefined:dreamShipPrice(mobile);
  }
  const builtIn=roomVideoGiftCost(name,mobile);
  if(builtIn!==undefined||typeof name!=='string'||name.length>50)return builtIn;
  return (await q(`SELECT ${priceColumn(mobile)} AS price FROM custom_gift WHERE name=? AND NOT ${giftHiddenSql('custom_gift.id',mobile)}`,name).first())?.price??undefined;
}

export function customGiftEventSql(gift,mobile,ledger){
  const price=priceColumn(mobile);
  const dreamShip=JSON.stringify({...dreamShipGift,price:dreamShipPrice(mobile)});
  const tile=`json_object('id',id,'name',name,'category',category,'price',${price},'mime',mime,
    'path','/custom-gift-media/'||COALESCE(media_id,id))`;
  // Use the version that was active when the gift was sent, even after a price or media edit.
  const previous=ledger?`(SELECT ${tile} FROM custom_gift_previous WHERE name=${gift}
    AND ${ledger}_through>=g.rowid AND ${price} IS NOT NULL ORDER BY revision LIMIT 1),`:'';
  return `CASE WHEN ${gift}='${dreamShipGift.name}' THEN '${dreamShip}' ELSE
    COALESCE(${previous}(SELECT ${tile} FROM custom_gift WHERE name=${gift} AND ${price} IS NOT NULL),NULL) END AS customGift`;
}

function mimeOf(bytes){
  const text=(start,end)=>String.fromCharCode(...bytes.subarray(start,end));
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.length>4)return 'image/jpeg';
  if(text(0,8)==='\x89PNG\r\n\x1a\n'&&text(12,16)==='IHDR')return 'image/png';
  if(text(0,4)==='RIFF'&&text(8,12)==='WEBP')return 'image/webp';
  if(text(4,8)==='ftyp'&&bytes.length>=24){
    const brand=text(8,12);
    if(brand==='qt  ')return 'video/quicktime';
    if(['isom','iso2','mp41','mp42','avc1','M4V ','iso5','iso6'].includes(brand))return 'video/mp4';
  }
  return null;
}

async function giftVideoError(bytes,quickTime=false){
  const seconds=await shortVideoDuration(bytes,quickTime);
  if(seconds===null)return {error:'تعذّرت قراءة مدة الفيديو. اختر ملف MP4 أو MOV صالحًا.',status:415};
  if(seconds>durationLimit&&(mp4EditedDuration(bytes)??seconds)>durationLimit)
    return {error:durationError,status:422};
  return null;
}

const parsePrice=value=>value===null||value===''?null:/^\d{1,7}$/.test(value)&&+value>0&&+value<=1000000?+value:NaN;
const mediaStub=(media,id)=>media.get(media.idFromName('custom-gift:'+id));
const internal='https://video.internal/custom-gift';

export async function publishCustomGift(q,media,request,uid,owner,json){
  if(!await isAppOwner(q,uid,owner))return json({error:'غير مصرح'},403);
  const fields=new URL(request.url).searchParams;
  const editing=fields.has('id');
  const id=editing?fields.get('id'):crypto.randomUUID();
  const revision=fields.get('revision');
  const editConflict=()=>json({error:'تغيّرت الهدية. أغلق نموذج التعديل وافتحه من جديد.'},409);
  if(editing&&(!/^[0-9a-f-]{36}$/.test(id)||!/^\d+$/.test(revision??'')||!Number.isSafeInteger(Number(revision))))
    return json({error:'اختيار الهدية أو النسخة غير صالح'},400);
  if(editing){
    const gift=await q('SELECT revision FROM custom_gift WHERE id=?',id).first();
    if(!gift)return json({error:'الهدية غير متاحة'},404);
    if(gift.revision!==Number(revision))return editConflict();
  }
  const hasFile=!editing||fields.get('replace')==='1';
  if(hasFile&&!media)return json({error:'التخزين غير متاح'},503);
  const name=(fields.get('name')??'').trim().normalize('NFC');
  const category=fields.get('category'),pi=parsePrice(fields.get('pi')),phone=parsePrice(fields.get('phone'));
  if(!name||name.length>50||/[\p{Cc}\p{Cf}]/u.test(name)||!categories.includes(category)||
    Number.isNaN(pi)||Number.isNaN(phone)||(pi===null&&phone===null))
    return json({error:'أدخل اسم الهدية ونوعها وسعرًا صحيحًا'},400);
  const key=nameKey(name);
  const nameTaken=`EXISTS(SELECT 1 FROM custom_gift WHERE name_key=? AND id<>?) OR
    EXISTS(SELECT 1 FROM custom_gift_previous WHERE name_key=? AND id<>?)`;
  const nameArgs=[key,id,key,id];
  if(builtInNames.has(key)||(await q(`SELECT (${nameTaken}) AS taken`,...nameArgs).first()).taken)
    return json({error:'اسم الهدية مستخدم بالفعل'},409);
  if(!hasFile){
    const saved=await q(`UPDATE custom_gift SET name=?,name_key=?,category=?,pi_price=?,phone_price=?,revision=revision+1
      WHERE id=? AND revision=? AND NOT (${nameTaken}) AND ${appOwnerSql('?')}`,
      name,key,category,pi,phone,id,Number(revision),...nameArgs,uid,owner??null,uid).run();
    return saved.meta.changes===1?json({id,name}):editConflict();
  }
  let bytes;
  try{bytes=await readBoundedBytes(request,sizeLimit);}
  catch(error){if(error instanceof RequestBodyTooLarge)return json({error:sizeError},413);throw error;}
  let mime=mimeOf(bytes);
  if(!mime)return json({error:'اختر صورة JPEG أو PNG أو WebP أو فيديو MP4 أو MOV'},415);
  if(mime==='video/mp4'||mime==='video/quicktime'){
    const quickTime=mime==='video/quicktime';
    const problem=await giftVideoError(bytes,quickTime);
    if(problem)return json({error:problem.error},problem.status);
    if(quickTime){
      const {convertQuickTimeGift}=await import('../pi-web/gift-video.mjs');
      const converted=await convertQuickTimeGift(bytes);
      if(!converted)return json({error:'تعذّر تحويل هذا الفيديو من MOV. اختر نسخة MP4 من «الملفات».'},415);
      if(converted.byteLength>sizeLimit)return json({error:sizeError},413);
      const outputProblem=await giftVideoError(converted);
      if(outputProblem)return json({error:outputProblem.error},outputProblem.status);
      bytes=converted;
      mime='video/mp4';
    }
  }
  const mediaId=editing?crypto.randomUUID():id;
  const stub=mediaStub(media,mediaId);
  const uploaded=await stub.fetch(internal,{method:'PUT',headers:{'Content-Type':mime},body:bytes});
  if(!uploaded.ok)return json({error:'تعذّر حفظ ملف الهدية'},503);
  try{
    const statement=editing
      ?q(`UPDATE custom_gift SET name=?,name_key=?,category=?,pi_price=?,phone_price=?,mime=?,media_id=?,revision=revision+1
        WHERE id=? AND revision=? AND NOT (${nameTaken}) AND ${appOwnerSql('?')}`,
        name,key,category,pi,phone,mime,mediaId,id,Number(revision),...nameArgs,uid,owner??null,uid)
      :q(`INSERT INTO custom_gift(id,name,name_key,category,pi_price,phone_price,mime,created_by)
        SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM custom_gift)<? AND NOT (${nameTaken}) AND ${appOwnerSql('?')}
        ON CONFLICT(name_key) DO NOTHING`,id,name,key,category,pi,phone,mime,uid,maxGifts,...nameArgs,uid,owner??null,uid);
    const result=await statement.run();
    if(result.meta.changes)return json({id,name},editing?200:201);
  }catch(error){
    // D1 may have committed despite a transient connection failure. Keep media in that case.
    const saved=editing?await q(`SELECT 1 FROM custom_gift WHERE id=? AND media_id=?
      UNION ALL SELECT 1 FROM custom_gift_previous WHERE id=? AND media_id=? LIMIT 1`,id,mediaId,id,mediaId).first()
      :await q('SELECT 1 FROM custom_gift WHERE id=?',id).first();
    if(saved)return json({id,name},editing?200:201);
    await stub.fetch(internal,{method:'DELETE'}).catch(()=>{});
    throw error;
  }
  await stub.fetch(internal,{method:'DELETE'}).catch(()=>{});
  if(editing)return editConflict();
  return json({error:'تعذّرت الإضافة. تحقّق من الاسم ومن عدد الهدايا المنشورة.'},409);
}

export async function serveCustomGift(q,media,request,id,json){
  if(!media||!await q(`SELECT 1 FROM custom_gift WHERE id=? OR media_id=?
    UNION ALL SELECT 1 FROM custom_gift_previous WHERE media_id=? LIMIT 1`,id,id,id).first())return json({error:'الهدية غير متاحة'},404);
  return mediaStub(media,id).fetch(internal,{method:request.method,headers:request.headers});
}


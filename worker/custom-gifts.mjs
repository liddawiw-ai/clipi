import {shortVideoDuration} from '../pi-web/short-upload-limits.mjs';
import {roomLuckGifts,roomVideoGifts,roomVideoGiftCost} from '../room-video-gifts.mjs';
import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {readBoundedBytes,RequestBodyTooLarge} from './http-safety.mjs';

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

export function customGiftTile({id,name,category,price,mime,path='/custom-gift-media/'+id}){
  return [id===dreamShipGift.id?'🚢':'🎁',name,price,id,category,null,mime.startsWith('image/')?path:null,{path,mime}];
}

export async function customGiftCatalog(q,mobile){
  const price=priceColumn(mobile);
  const {results}=await q(`SELECT id,name,category,${price} AS price,mime
    FROM custom_gift WHERE ${price} IS NOT NULL ORDER BY rowid DESC LIMIT ?`,maxGifts).all();
  return [...results.map(customGiftTile),customGiftTile({...dreamShipGift,price:dreamShipPrice(mobile)})];
}

export async function giftUnitCost(q,name,mobile){
  if(name===dreamShipGift.name)return dreamShipPrice(mobile);
  const builtIn=roomVideoGiftCost(name,mobile);
  if(builtIn!==undefined||typeof name!=='string'||name.length>50)return builtIn;
  return (await q(`SELECT ${priceColumn(mobile)} AS price FROM custom_gift WHERE name=?`,name).first())?.price??undefined;
}

export function customGiftEventSql(gift,mobile){
  const price=priceColumn(mobile);
  const dreamShip=JSON.stringify({...dreamShipGift,price:dreamShipPrice(mobile)});
  return `CASE WHEN ${gift}='${dreamShipGift.name}' THEN '${dreamShip}' ELSE
    (SELECT json_object('id',id,'name',name,'category',category,'price',${price},'mime',mime)
    FROM custom_gift WHERE name=${gift} AND ${price} IS NOT NULL) END AS customGift`;
}

function mimeOf(bytes){
  const text=(start,end)=>String.fromCharCode(...bytes.subarray(start,end));
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.length>4)return 'image/jpeg';
  if(text(0,8)==='\x89PNG\r\n\x1a\n'&&text(12,16)==='IHDR')return 'image/png';
  if(text(0,4)==='RIFF'&&text(8,12)==='WEBP')return 'image/webp';
  if(text(4,8)==='ftyp'&&bytes.length>=24&&['isom','iso2','mp41','mp42','avc1','M4V ','iso5','iso6'].includes(text(8,12)))return 'video/mp4';
  return null;
}

const parsePrice=value=>value===null||value===''?null:/^\d{1,7}$/.test(value)&&+value>0&&+value<=1000000?+value:NaN;
const mediaStub=(media,id)=>media.get(media.idFromName('custom-gift:'+id));
const internal='https://video.internal/custom-gift';

export async function publishCustomGift(q,media,request,uid,owner,json){
  if(!await isAppOwner(q,uid,owner))return json({error:'غير مصرح'},403);
  if(!media)return json({error:'التخزين غير متاح'},503);
  const fields=new URL(request.url).searchParams;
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
  if(!mime)return json({error:'اختر صورة JPEG أو PNG أو WebP أو فيديو MP4'},415);
  if(mime==='video/mp4'){
    const seconds=await shortVideoDuration(bytes);
    if(seconds===null||seconds>20)return json({error:'اختر فيديو MP4 صالحًا مدته 20 ثانية أو أقل'},422);
  }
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

export async function serveCustomGift(q,media,request,id,json){
  if(!media||!await q('SELECT 1 FROM custom_gift WHERE id=?',id).first())return json({error:'الهدية غير متاحة'},404);
  return mediaStub(media,id).fetch(internal,{method:request.method,headers:request.headers});
}

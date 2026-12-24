export const maxChatPhotoBytes=300*1024;
export const maxChatPhotoDimension=1280;
export const chatPhotoId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const photoInputError='اختر صورة JPEG صالحة وأصغر';
export const photoQuotaError='وصلت إلى الحد اليومي لإرسال الصور';
export const photoUnavailable='الصورة غير متاحة';
export const chatPhotoSchema=[
  `CREATE TABLE IF NOT EXISTS chat_photo(
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, scope TEXT NOT NULL, kind TEXT NOT NULL,
    bytes INTEGER NOT NULL, sha TEXT NOT NULL, created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0)`,
  'CREATE INDEX IF NOT EXISTS chat_photo_quota ON chat_photo(owner,scope,created)',
];
export const photoScope=mobile=>mobile?'phone':'pi';
export const validPhotoAccount=(uid,scope)=>typeof uid==='string'&&(scope==='pi'?uid.startsWith('pi:'):!uid.startsWith('pi:'));
const prefix='data:image/jpeg;base64,';
// Parse JPEG segment bounds + actual SOF dimensions; accept baseline/progressive
// JPEG only. Strip all EXIF/IPTC/XMP/comments and reject trailing payloads.
// JPEG entropy is never decompressed in the Worker; client decoders re-encode
// the picked image before upload, removing local metadata and bounding pixels.
export function parseChatPhoto(value){
  if(typeof value!=='string'||!value.startsWith(prefix)||value.length>prefix.length+4*Math.ceil(maxChatPhotoBytes/3))return null;
  const b64=value.slice(prefix.length);
  if(b64.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))return null;
  let bytes;
  try{bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));}catch{return null;}
  if(bytes.length<30||bytes.length>maxChatPhotoBytes||bytes[0]!==255||bytes[1]!==216)return null;
  const parts=[bytes.subarray(0,2)];let pos=2,dimensions=null,scan=false,quant=false,huffman=false,inScan=false,entropy=0;
  const read16=at=>bytes[at]*256+bytes[at+1];
  while(pos<bytes.length){
    if(inScan){
      const start=pos;
      while(pos<bytes.length){
        if(bytes[pos++]!==255)continue;
        const marker=pos-1;
        while(bytes[pos]===255)pos++;
        const type=bytes[pos];
        if(type===0||(type>=0xd0&&type<=0xd7)){pos++;continue;}
        pos=marker;break;
      }
      if(pos===start)return null;
      parts.push(bytes.subarray(start,pos));entropy+=pos-start;inScan=false;continue;
    }
    const start=pos;
    if(bytes[pos++]!==255)return null;
    while(bytes[pos]===255)pos++;
    const type=bytes[pos++];
    if(type===0xd9){
      if(!dimensions||!scan||!quant||!huffman||!entropy||pos!==bytes.length)return null;
      parts.push(bytes.subarray(start,pos));
      const total=parts.reduce((n,p)=>n+p.length,0),clean=new Uint8Array(total);
      let off=0;for(const part of parts){clean.set(part,off);off+=part.length;}
      return {bytes:clean,width:dimensions[0],height:dimensions[1]};
    }
    if(type===undefined||type===0||type===0xd8||(type>=0xd0&&type<=0xd7)||type===1||pos+2>bytes.length)return null;
    const length=read16(pos),end=pos+length;
    if(length<2||end>bytes.length)return null;
    if([0xc0,0xc2].includes(type)){
      if(dimensions||length<8||bytes[pos+2]!==8)return null;
      const height=read16(pos+3),width=read16(pos+5),components=bytes[pos+7];
      if(!width||!height||width>maxChatPhotoDimension||height>maxChatPhotoDimension||![1,3].includes(components)||length!==8+components*3)return null;
      dimensions=[width,height];
    }else if(type===0xda){
      if(!dimensions||length<6)return null;
      const components=bytes[pos+2];
      if(components<1||components>3||length!==6+2*components)return null;
      scan=true;inScan=true;
    }else if(type===0xdb)quant=true;
    else if(type===0xc4)huffman=true;
    else if(type!==0xdd&&type!==0xfe&&!(type>=0xe0&&type<=0xef))return null;
    // Preserve JFIF APP0 for display compatibility, remove all other APP and COM.
    if(type!==0xfe&&(!(type>=0xe0&&type<=0xef)||type===0xe0&&length===16&&String.fromCharCode(...bytes.subarray(pos+2,pos+7))==='JFIF\0'))
      parts.push(bytes.subarray(start,end));
    pos=end;
  }
  return null;
}
const internal='https://video.internal/photo';
const object=(env,id)=>env.CLIP_MEDIA.getByName('chat-photo/'+id);
const maxDaily=25,maxDailyBytes=6*1024*1024;
export async function photoQuotaAvailable(q,owner,scope,bytes,now=Date.now()){
  const quota=await q('SELECT COUNT(*) AS count, COALESCE(SUM(bytes),0) AS bytes FROM chat_photo WHERE owner=? AND scope=? AND created>=?',owner,scope,now-86400000).first();
  return quota.count<maxDaily&&quota.bytes+bytes<=maxDailyBytes;
}
export function reservePhoto(q,{id,owner,scope,kind,bytes,sha,now}){
  return q(`INSERT INTO chat_photo(id,owner,scope,kind,bytes,sha,created)
    SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM chat_photo WHERE owner=? AND scope=? AND created>=?)<?
      AND (SELECT COALESCE(SUM(bytes),0) FROM chat_photo WHERE owner=? AND scope=? AND created>=?)+?<=?`,
    id,owner,scope,kind,bytes,sha,now,owner,scope,now-86400000,maxDaily,owner,scope,now-86400000,bytes,maxDailyBytes);
}
export async function storeChatPhoto(env,photo){
  if(!env?.CLIP_MEDIA)throw Error(photoUnavailable);
  const id=crypto.randomUUID(),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',photo.bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  try{
    const stored=await object(env,id).fetch(internal,{method:'PUT',body:photo.bytes,headers:{'Content-Type':'image/jpeg'}});
    if(!stored.ok)throw Error(photoUnavailable);
    return {id,sha,bytes:photo.bytes.length};
  }catch(error){await deleteChatPhoto(env,id).catch(()=>{});throw error;}
}
export async function deleteChatPhoto(env,id){
  if(!env?.CLIP_MEDIA||!chatPhotoId.test(id))return;
  // Generic private object DELETE tombstones and removes its parts.
  const response=await object(env,id).fetch('https://video.internal/file',{method:'DELETE'});
  if(!response.ok)throw Error(photoUnavailable);
}
export async function getChatPhoto(env,id){
  if(!env?.CLIP_MEDIA||!chatPhotoId.test(id))return null;
  const response=await object(env,id).fetch(internal);
  if(!response.ok)return null;
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length>maxChatPhotoBytes||bytes.length<30)return null;
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return prefix+btoa(binary);
}
export async function upgradeChatPhotos(db,q){
  for(const table of ['direct_message','room_chat']){
    const has=async()=>(await q(`PRAGMA table_info(${table})`).all()).results.some(c=>c.name==='photoId');
    if(!await has())try{await db.batch([db.prepare(`ALTER TABLE ${table} ADD COLUMN photoId TEXT`)]);}
    catch(error){if(!/duplicate column name: photoId/i.test(error.message)||!await has())throw error;}
    await db.batch([db.prepare(`CREATE INDEX IF NOT EXISTS ${table}_photo ON ${table}(photoId) WHERE photoId IS NOT NULL`)]);
  }
}

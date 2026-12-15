import {fileExtension,fileFormats,marketMaxFileBytes,marketMaxUploadBytes} from '../pi-web/market-file-formats.mjs';
import {readBoundedBytes,RequestBodyTooLarge} from './http-safety.mjs';
import {marketplace} from './marketplace.mjs';

const fileFormatsError='صيغة الملف غير مدعومة أو الملف تالف';
export const marketFileSizeError='حجم الملف يجب ألا يتجاوز 10 ميغابايت';
const fileUnavailable='الملف غير متاح لهذا الحساب';
const objectFor=(env,id)=>env.CLIP_MEDIA.getByName('market-file/'+id);
const internal='https://video.internal/market-file';
export const marketFilePath=/^\/market-files\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;

function zipEntries(bytes){
  // Look only at ZIP metadata and never decompress a seller's document on the server.
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end=bytes.length-22;
  const lower=Math.max(0,end-65535);
  while(end>=lower&&(view.getUint32(end,true)!==0x06054b50||end+22+view.getUint16(end+20,true)!==bytes.length))end--;
  if(end<lower||view.getUint32(end+4,true)!==0)return new Set();
  const count=view.getUint16(end+10,true),start=view.getUint32(end+16,true);
  if(count>4096||start+view.getUint32(end+12,true)!==end)return new Set();
  const names=new Set(), decoder=new TextDecoder();
  let offset=start;
  for(let index=0;index<count;index++){
    if(offset+46>end||view.getUint32(offset,true)!==0x02014b50||(view.getUint16(offset+8,true)&1))return new Set();
    const length=view.getUint16(offset+28,true),next=offset+46+length+view.getUint16(offset+30,true)+view.getUint16(offset+32,true);
    if(next>end)return new Set();
    const name=decoder.decode(bytes.subarray(offset+46,offset+46+length));
    if(/(^|\/)vbaproject\.bin$/i.test(name))return new Set();
    names.add(name);
    offset=next;
  }
  return names;
}

export function marketFileType(bytes,name){
  const ext=fileExtension(name);
  if(!Object.hasOwn(fileFormats,ext)||!bytes.length)return null;
  const starts=(...prefix)=>prefix.every((byte,index)=>bytes[index]===byte);
  const text=new TextDecoder();
  const container={docx:'word/document.xml',pptx:'ppt/presentation.xml',xlsx:'xl/workbook.xml'};
  let valid=false;
  if(ext==='pdf')valid=text.decode(bytes.subarray(0,5))==='%PDF-';
  else if(ext==='png')valid=starts(137,80,78,71,13,10,26,10);
  else if(ext==='jpg'||ext==='jpeg')valid=starts(255,216,255);
  else if(ext==='txt'){
    try{valid=!new TextDecoder('utf-8',{fatal:true}).decode(bytes).includes('\0');}catch{}
  }else if(starts(80,75,3,4)&&bytes.length>=22){
    const entries=zipEntries(bytes);
    if(container[ext])valid=entries.has('[Content_Types].xml')&&entries.has(container[ext]);
    else if(entries.has('mimetype')&&entries.has('content.xml')&&bytes.length>=38+fileFormats[ext].length){
      const local=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      valid=local.getUint16(8,true)===0&&local.getUint16(26,true)===8&&local.getUint16(28,true)===0&&
        text.decode(bytes.subarray(30,38))==='mimetype'&&text.decode(bytes.subarray(38,38+fileFormats[ext].length))===fileFormats[ext];
    }
  }
  return valid?fileFormats[ext]:null;
}

export async function marketFileRequest(request,route,db,q,uid,identity,env,json){
  if(!env.CLIP_MEDIA)return json({error:'رفع وتنزيل الملفات غير متاح حاليًا'},503);
  if(request.method==='GET'){
    const file=await q(`SELECT f.name,f.mime,f.size FROM market_file f JOIN market_product p ON p.id=f.product
      WHERE p.id=? AND (p.seller=? OR EXISTS(SELECT 1 FROM market_order o JOIN market_file_checkout c ON c.order_id=o.id
        WHERE o.product=p.id AND o.buyer=? AND c.paid IS NOT NULL))`,route[1],uid,uid).first();
    if(!file)return json({error:fileUnavailable},404);
    const response=await objectFor(env,route[1]).fetch(internal);
    if(!response.ok)return json({error:fileUnavailable},404);
    const disposition="attachment; filename=\"clipi."+fileExtension(file.name)+"\"; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16));
    return new Response(response.body,{headers:{'Content-Type':file.mime,'Content-Disposition':disposition,
      'Content-Length':String(file.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  const type=request.headers.get('Content-Type')||'';
  if(!/^multipart\/form-data;\s*boundary=/i.test(type))return json({error:'طلب غير صالح'},400);
  let form,input;
  try{
    const bytes=await readBoundedBytes(request,marketMaxUploadBytes);
    form=await new Response(bytes,{headers:{'Content-Type':type}}).formData();
    input=JSON.parse(form.get('listing')||'null');
  }catch(error){
    return error instanceof RequestBodyTooLarge?json({error:marketFileSizeError},413):json({error:'طلب غير صالح'},400);
  }
  const file=form.get('file');
  if(!input||typeof input!=='object'||Array.isArray(input)||!file||typeof file==='string')return json({error:'اختر الملف الأصلي'},400);
  if(file.size>marketMaxFileBytes)return json({error:marketFileSizeError},413);
  const name=file.name.replace(/[\u0000-\u001f\u007f/\\\u202a-\u202e\u2066-\u2069]/g,'_').trim();
  if(name.length>160||!name.isWellFormed())return json({error:fileFormatsError},415);
  if((await q('SELECT COUNT(*) AS count FROM market_product WHERE seller=? AND hidden=0',uid).first()).count>=20)
    return json({error:'الحد الأقصى 20 منتجًا منشورًا'},409);
  const bytes=new Uint8Array(await file.arrayBuffer());
  const mime=marketFileType(bytes,name);
  if(!mime)return json({error:fileFormatsError},415);
  return marketplace(q,uid,identity,{...input,id:null,op:'marketSave'},json,env.CLIPI_OWNER_UID,{
    db,env,file:{name,mime,size:file.size},
    async store(id){
      const object=objectFor(env,id);
      const stored=await object.fetch(internal,{method:'PUT',body:bytes});
      if(!stored.ok)throw Error('Market storage failed');
      return ()=>object.fetch(internal,{method:'DELETE'});
    }
  });
}

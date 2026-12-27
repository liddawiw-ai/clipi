import {admitPiVideo} from './PiShortUpload.js';
export async function uploadEditor({request,getToken,endpoint,project,job,profile,signal,onProgress,onWaiting,onReceipt}){
  const bundle=new Blob(project.files,{type:'application/octet-stream'});
  const begin=await admitPiVideo({request,input:{op:'shortEditBegin',id:job.id,size:bundle.size,
    sources:project.sources,manifest:project.manifest,...(project.seriesSlot?{seriesSlot:project.seriesSlot,seriesRevision:project.seriesRevision??null}:{}),...(project.replaceClip?{replaceClip:project.replaceClip,replaceRevision:project.replaceRevision}:{}),title:project.title,allowDownload:project.allowDownload===true,profile},signal,onWaiting});
  if(begin.state!=='uploading')return begin;
  if(begin.partSize!==8*1024*1024)throw Error('Unexpected upload part size');
  const size=begin.partSize;
  for(let pos=job.parts.length*size;pos<bundle.size;pos+=size){
    signal?.throwIfAborted();
    const token=await getToken();signal?.throwIfAborted();
    const partNumber=job.parts.length+1;
    const response=await fetch(endpoint+'/shorts/editor-upload/'+job.id+'/'+partNumber,{
      method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},
      body:bundle.slice(pos,pos+size),signal});
    const part=await response.json().catch(()=>null);
    if(!response.ok||part?.partNumber!==partNumber||typeof part.etag!=='string')
      throw Object.assign(Error(part?.error||'تعذّر رفع ملف التحرير'),{status:response.status,code:part?.code});
    job.parts.push(part);await onReceipt?.(job);
    onProgress?.(Math.min(pos+size,bundle.size),bundle.size);
  }
  return request('/account-number',{op:'shortEditFinish',id:job.id,parts:job.parts},signal);
}

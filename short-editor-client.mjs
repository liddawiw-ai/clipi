import {EDIT_PART_SIZE,descriptor,editorPartRanges,percentBeforePublish,validateEditorDraft,validateEditorStatus,validateEditSource} from './short-editor-model.mjs';
// Pure transport orchestration. Files are provided by a bounded native part adapter.
export async function uploadEditorDraft({draft,request,id,profile,makePart,uploadPart,removePart,saveReceipt,onProgress,isCurrent=()=>true}){
  if(!isCurrent())throw Error("Editor closed");
  validateEditorDraft(draft);
  const size=draft.sources.reduce((n,s)=>n+s.size,0),parts=Array.isArray(draft.job?.parts)?draft.job.parts.slice():[];
  const begin=await request('/account-number',{op:'shortEditBegin',id,size,sources:draft.sources.map(descriptor),manifest:draft.manifest,title:draft.title,allowDownload:draft.allowDownload===true,profile,...(draft.replace?{replaceClip:draft.replace.clip,replaceRevision:draft.replace.revision}:{})});
  if(begin?.id!==id||begin.partSize!==EDIT_PART_SIZE)throw Error('Invalid editor upload session');
  if(begin.state!=='uploading')return begin;
  const count=Math.ceil(size/EDIT_PART_SIZE);
  for(let partNumber=1;partNumber<=count;partNumber++){
    if(!isCurrent())throw Error('Editor closed');
    const offset=(partNumber-1)*EDIT_PART_SIZE,length=Math.min(EDIT_PART_SIZE,size-offset);
    if(parts.some(p=>p.partNumber===partNumber&&typeof p.etag==='string'&&p.etag)){onProgress?.(percentBeforePublish(offset+length,size));continue;}
    const ranges=editorPartRanges(draft.sources,offset,length),file=await makePart(ranges);
    try{
      if(!isCurrent())throw Error('Editor closed');
      const receipt=await uploadPart(file,id,partNumber,sent=>{if(isCurrent())onProgress?.(percentBeforePublish(offset+Math.min(length,Math.max(0,sent)),size));});
      if(receipt?.partNumber!==partNumber||typeof receipt.etag!=='string'||!receipt.etag)throw Error('Invalid editor upload receipt');
      parts.push(receipt);await saveReceipt(parts.slice().sort((a,b)=>a.partNumber-b.partNumber));onProgress?.(percentBeforePublish(offset+length,size));
    }finally{await removePart(file);}
  }
  if(!isCurrent())throw Error('Editor closed');
  return request('/account-number',{op:'shortEditFinish',id,parts:parts.slice().sort((a,b)=>a.partNumber-b.partNumber)});
}
export async function editorStatus(request,id){return validateEditorStatus(await request('/account-number',{op:'shortEditStatus',id}),id)}
export async function publishEditor(request,id,replaceClip=null,allowDownload=false){const result=await request('/account-number',{op:'shortEditPublish',id,...(!replaceClip?{allowDownload:allowDownload===true}:{})});if(result?.id!==id||result?.clip?.id!==(replaceClip||id)||result.state!=='ready')throw Error('Could not confirm editor publication');return result;}
export async function editPublishedSource(request,clip){return validateEditSource(clip,await request('/account-number',{op:'shortEditSource',clip}));}

export async function listEditorJobs(request){
  const result=await request('/account-number',{op:'shortEditList'});
  if(!Array.isArray(result?.items))throw Error('Invalid editor job list');
  return result.items.filter(item=>typeof item?.id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(item.id)&&['uploading','processing','preview_ready','failed'].includes(item.state)).slice(0,24);
}

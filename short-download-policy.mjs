// Photo posts and historic clips remain downloadable by default.
export const downloadAllowed=(item,stats)=>!!item.photoCount||
  (typeof stats?.allowDownload==='boolean'?stats.allowDownload:item.allowDownload)!==false;
export const canChangeDownloadPolicy=(item,owner,viewer)=>!item.photoCount&&!!viewer&&owner===viewer;
export const downloadPolicyPayload=(allowDownload)=>({allowDownload:allowDownload===true});
export const confirmDownloadPolicy=(result,expected)=>{
  if(result?.allowDownload!==expected)throw Error('تعذّر تعديل خيار التنزيل');
  return result.allowDownload;
};
export const shortDownloadUrl=(endpoint,id)=>endpoint.replace(/\/+$/,'')+'/shorts/media/'+encodeURIComponent(id)+'?download=1';

// Explicit opt-in for an unpublished video, including an upload resumed from
// a previously prepared job. Never alter a policy once the post is public.
export async function applyDraftDownloadPolicy(request,clip,allowDownload){
  const wanted=allowDownload===true;
  try{const result=await request('/account-number',{op:'shortDraftDownloadPolicy',clip,allowDownload:wanted});confirmDownloadPolicy(result,wanted);return {alreadyPublished:false};}
  catch(error){if(error?.status!==409)throw error;
    const status=await request('/account-number',{op:'shortAndroidStatus',clip});
    if(status?.published!==true)throw error;
    return {alreadyPublished:true};
  }
}

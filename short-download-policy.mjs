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

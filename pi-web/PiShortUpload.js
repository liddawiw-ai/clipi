export const waitForUploadSlot = (ms,signal) => new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(signal.reason);return;}
  const done=()=>{signal?.removeEventListener('abort',stop);resolve();};
  const timer=setTimeout(done,ms);
  function stop(){clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(signal.reason);}
  signal?.addEventListener('abort',stop,{once:true});
});
export async function admitPiVideo({request,input,signal,onWaiting,wait=waitForUploadSlot}){
  for(;;){
    signal?.throwIfAborted();
    try{return await request('/account-number',input,signal);}
    catch(error){
      if(!['PI_SHORT_UPLOAD_QUOTA','PI_SHORT_UPLOAD_INITIALIZING'].includes(error?.code))throw error;
      onWaiting?.();
      await wait(10000+Math.floor(Math.random()*3000),signal);
    }
  }
}
export async function queuePiVideo({endpoint, request, getToken, file, job, title, cues, overlay, allowDownload=false, profile, onProgress, onWaiting, signal}) {
  // An explicitly expired raw upload cannot reuse its storage key. A later
  // user-initiated retry receives a fresh ID and starts at part one.
  function resetExpired(error){
    if(error?.code==='PI_SHORT_UPLOAD_EXPIRED'){job.id=crypto.randomUUID();job.parts.length=0;}
    throw error;
  }
  let admission;
  try {admission=await admitPiVideo({request,input:{
    op:'shortPiBegin',id:job.id,size:file.size,title,cues,overlay,allowDownload,profile,
  },signal,onWaiting});}catch(error){resetExpired(error);}
  const {id,state,partSize}=admission;
  if (state !== 'uploading') return {id,state};
  for (let offset = job.parts.length * partSize; offset < file.size; offset += partSize) {
    const partNumber = job.parts.length + 1;
    signal?.throwIfAborted();
    const token = await getToken();
    signal?.throwIfAborted();
    const body = file.slice(offset, offset + partSize);
    const result = await fetch(endpoint + '/shorts/pi-upload/' + id + '/' + partNumber, {
      method:'PUT',headers:{Authorization:'Bearer ' + token,'Content-Type':'application/octet-stream'},body,signal,
    });
    const part = await result.json().catch(() => null);
    if (!result.ok || part?.partNumber !== partNumber || typeof part.etag !== 'string')
      resetExpired(Object.assign(Error(part?.error || 'تعذّر رفع الفيديو'),{status:result.status,code:part?.code}));
    job.parts.push(part);
    onProgress(Math.min(offset + partSize,file.size),file.size);
  }
  try {
    return await request('/account-number',{op:'shortPiFinish',id,parts:job.parts,allowDownload:allowDownload===true},signal);
  } catch (error) {
    // An invalid part list can be rebuilt from the same file.
    if (error.status === 400) job.parts.length = 0;
    resetExpired(error);
  }
}

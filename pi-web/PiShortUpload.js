export async function queuePiVideo({endpoint, request, getToken, file, job, title, cues, overlay, profile, onProgress}) {
  // An explicitly expired raw upload cannot reuse its storage key. A later
  // user-initiated retry receives a fresh ID and starts at part one.
  function resetExpired(error){
    if(error?.code==='PI_SHORT_UPLOAD_EXPIRED'){job.id=crypto.randomUUID();job.parts.length=0;}
    throw error;
  }
  let admission;
  try {admission=await request('/account-number',{
    op:'shortPiBegin',id:job.id,size:file.size,title,cues,overlay,profile,
  });}catch(error){resetExpired(error);}
  const {id,state,partSize}=admission;
  if (state !== 'uploading') return {id,state};
  for (let offset = job.parts.length * partSize; offset < file.size; offset += partSize) {
    const partNumber = job.parts.length + 1;
    const token = await getToken();
    const body = file.slice(offset, offset + partSize);
    const result = await fetch(endpoint + '/shorts/pi-upload/' + id + '/' + partNumber, {
      method:'PUT',headers:{Authorization:'Bearer ' + token,'Content-Type':'application/octet-stream'},body,
    });
    const part = await result.json().catch(() => null);
    if (!result.ok || part?.partNumber !== partNumber || typeof part.etag !== 'string')
      resetExpired(Object.assign(Error(part?.error || 'تعذّر رفع الفيديو'),{status:result.status,code:part?.code}));
    job.parts.push(part);
    onProgress(Math.min(offset + partSize,file.size),file.size);
  }
  try {
    return await request('/account-number',{op:'shortPiFinish',id,parts:job.parts});
  } catch (error) {
    // An invalid part list can be rebuilt from the same file.
    if (error.status === 400) job.parts.length = 0;
    resetExpired(error);
  }
}

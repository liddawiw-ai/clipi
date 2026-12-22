export async function queuePiVideo({endpoint, request, getToken, file, job, title, cues, overlay, profile, onProgress}) {
  const {id,state,partSize} = await request('/account-number',{
    op:'shortPiBegin',id:job.id,size:file.size,title,cues,overlay,profile,
  });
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
      throw Error(part?.error || 'تعذّر رفع الفيديو');
    job.parts.push(part);
    onProgress(Math.min(offset + partSize,file.size),file.size);
  }
  try {
    return await request('/account-number',{op:'shortPiFinish',id,parts:job.parts});
  } catch (error) {
    // An invalid part list can be rebuilt from the same file.
    if (error.status === 400) job.parts.length = 0;
    throw error;
  }
}

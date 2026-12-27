// Progress reflects actual native upload bytes and server-reported Stream status only.
export function uploadProgress(event) {
  const sent=event?.totalBytesSent,total=event?.totalBytesExpectedToSend;
  if(typeof sent!=='number'||typeof total!=='number'||!Number.isFinite(sent)||!Number.isFinite(total)||sent<0||total<=0)return {percent:null,complete:false};
  return {percent:Math.min(99,Math.max(0,Math.floor(sent/total*100))),complete:sent>=total};
}
export async function sendVideoUpload(fs,url,file,token,onProgress){
  const task=fs.createUploadTask(url,file.uri,{httpMethod:'PUT',uploadType:fs.FileSystemUploadType.BINARY_CONTENT,
    headers:{Authorization:'Bearer '+token,'Content-Type':'video/mp4'}},event=>onProgress?.(uploadProgress(event)));
  const result=await task.uploadAsync();
  if(!result||!Number.isInteger(result.status)||result.status<200||result.status>=300){let msg;try{msg=JSON.parse(result?.body).error}catch{}throw Error(msg||'تعذّر رفع الفيديو');}
  let receipt;try{receipt=JSON.parse(result.body)}catch{}
  if(typeof receipt?.id!=='string'||!receipt.id)throw Error('تعذّر تأكيد نشر الفيديو');
  return receipt.id;
}
export const streamPhases=['queued','processing','ready','error','unavailable'];
export function normalizeStreamProgress(result){
  if(result?.published!==true||!streamPhases.includes(result.phase))return null;
  const raw=result.percent;
  const pct=typeof raw==='number'&&Number.isFinite(raw)&&raw>=0&&raw<=100
    ? (result.phase==='ready'?(raw===100?100:null):Math.min(99,Math.floor(raw))):null;
  return {phase:result.phase,percent:['ready','processing'].includes(result.phase)?pct:null};
}
export function streamTerminal(status){return ['ready','error','unavailable'].includes(status?.phase)}
export async function readStreamProgress(request,clip){
  return normalizeStreamProgress(await request('/account-number',{op:'shortAndroidStatus',clip}));
}

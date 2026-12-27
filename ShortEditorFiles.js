import * as FS from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {createVideoPlayer} from 'expo-video';
import {launchImageLibraryAsync} from 'expo-image-picker';
import {getDocumentAsync} from 'expo-document-picker';
import {File} from 'expo-file-system/next';
import {MAX_EDIT_BYTES,validateEditSource} from './short-editor-model.mjs';

const directory=uid=>FS.documentDirectory+'short-editor/'+encodeURIComponent(uid)+'/';
export const replacementDraftKey=(uid,clip)=>clip?uid+'|published:'+clip:uid;
export async function keepPublishedEditorSource(key,clip,info,endpoint,getToken){
  validateEditSource(clip,info);
  const dir=directory(key);await FS.makeDirectoryAsync(dir,{intermediates:true});
  const target=dir+'source-'+randomUUID()+'.mp4';
  try{
    const token=await getToken();
    const receipt=await FS.downloadAsync(endpoint.replace(/\/+$/,'')+info.url,target,{headers:{Authorization:'Bearer '+token}});
    const size=new File(target).size;
    if(receipt.status!==200||size!==info.size)throw Error('Could not load video edit source');
    const duration=await probeDuration(target,info.duration);
    return {uri:target,size,duration,kind:'video'};
  }catch(e){await FS.deleteAsync(target,{idempotent:true}).catch(()=>{});throw e;}
}
const records=async dir=>(await FS.getInfoAsync(dir)).exists?(await FS.readDirectoryAsync(dir)).filter(n=>/^record-\d+-[a-f0-9-]+\.json$/i.test(n)).sort().reverse():[];
async function probeDuration(uri,reported){
  if(Number.isFinite(reported)&&reported>.04)return reported;
  const player=createVideoPlayer(uri);player.muted=true;player.volume=0;
  try{return await new Promise((resolve,reject)=>{
    let timer,listener;function finish(d){clearTimeout(timer);listener?.remove();Number.isFinite(d)&&d>.04?resolve(d):reject(Error('Could not read media duration'));}
    listener=player.addListener('statusChange',({status})=>{if(status==='readyToPlay')finish(player.duration);else if(status==='error')finish(0);});
    timer=setTimeout(()=>finish(player.duration),12000);
    if(player.status==='readyToPlay')finish(player.duration);
  });}finally{player.release();}
}
export async function keepEditorSource(uid,uri,kind,reported){
  const dir=directory(uid);await FS.makeDirectoryAsync(dir,{intermediates:true});
  const suffix=/\.(mp4|mov|m4v|webm|mkv|mp3|m4a|wav|aac|ogg|flac)(?:[?#].*)?$/i.exec(uri)?.[1]?.toLowerCase()||(kind==='audio'?'m4a':'mp4');
  const target=dir+'source-'+randomUUID()+'.'+suffix;
  await FS.copyAsync({from:uri,to:target});
  try{const size=new File(target).size,duration=await probeDuration(uri,reported);
    if(!Number.isSafeInteger(size)||size<1||size>MAX_EDIT_BYTES)throw Error('Video editor source limit reached');
    return {uri:target,size,duration,kind};}
  catch(e){await FS.deleteAsync(target,{idempotent:true}).catch(()=>{});throw e;}
}
export async function pickEditorVideos(){
  const result=await launchImageLibraryAsync({mediaTypes:['videos'],allowsMultipleSelection:true,selectionLimit:8,allowsEditing:false});
  return result.canceled?[]:result.assets.map(a=>({uri:a.uri,duration:a.duration>0?a.duration/1000:undefined}));
}
export async function pickEditorAudio(){
  const result=await getDocumentAsync({type:'audio/*',copyToCacheDirectory:true});
  return result.canceled?null:{uri:result.assets[0].uri};
}
export async function readEditorDraft(uid){
  const dir=directory(uid);
  for(const name of await records(dir)){
    try{
      const draft=JSON.parse(await FS.readAsStringAsync(dir+name));
      if(!Array.isArray(draft.sources)||draft.sources.some(s=>!s.uri?.startsWith(dir+'source-')||!/^source-[a-f0-9-]+\.(mp4|mov|m4v|webm|mkv|mp3|m4a|wav|aac|ogg|flac)$/i.test(s.uri.slice(dir.length))))continue;
      if((await Promise.all(draft.sources.map(s=>FS.getInfoAsync(s.uri)))).some(info=>!info.exists))continue;
      return draft;
    }catch{}
  }return null;
}
export async function saveEditorDraft(uid,draft){
  const dir=directory(uid);await FS.makeDirectoryAsync(dir,{intermediates:true});
  const old=await records(dir),stamp=Math.max(Date.now(),Number(old[0]?.split('-')[1]||0)+1),name='record-'+stamp+'-'+randomUUID()+'.json';
  await FS.writeAsStringAsync(dir+name+'.tmp',JSON.stringify(draft));
  await FS.moveAsync({from:dir+name+'.tmp',to:dir+name});
  for(const prior of old)await FS.deleteAsync(dir+prior,{idempotent:true}).catch(()=>{});
}
export const clearEditorDraft=uid=>FS.deleteAsync(directory(uid),{idempotent:true});
export async function makeEditorPart(sources,ranges){
  const part=new File(FS.cacheDirectory+'clipi-editor-part-'+randomUUID()+'.bin');
  part.create();const writer=part.open();let failed=false;
  try{
    for(const range of ranges){const handle=new File(sources[range.index].uri).open();try{handle.offset=range.position;
      // Copy at most 1 MiB at a time, even when a part crosses source boundaries.
      for(let offset=0;offset<range.length;offset+=1024*1024){const length=Math.min(1024*1024,range.length-offset),bytes=handle.readBytes(length);
        if(bytes.length!==length)throw Error('Unexpected media source length');writer.writeBytes(bytes);}
      }finally{handle.close();}}
    return part.uri;
  }catch(error){failed=true;throw error;}finally{writer.close();if(failed)await FS.deleteAsync(part.uri,{idempotent:true}).catch(()=>{});}
}
export const removeEditorPart=uri=>FS.deleteAsync(uri,{idempotent:true});
export async function putEditorPart(endpoint,getToken,file,id,partNumber,onBytes){
  const token=await getToken();const task=FS.createUploadTask(endpoint.replace(/\/+$/,'')+'/shorts/editor-upload/'+id+'/'+partNumber,file,
    {httpMethod:'PUT',uploadType:FS.FileSystemUploadType.BINARY_CONTENT,headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'}},
    event=>{if(Number.isFinite(event?.totalBytesSent))onBytes?.(event.totalBytesSent);});
  const result=await task.uploadAsync();if(!Number.isInteger(result?.status)||result.status<200||result.status>=300){let msg;try{msg=JSON.parse(result.body).error}catch{}throw Error(msg||'Could not upload editor source');}
  return JSON.parse(result.body);
}
export async function downloadEditorPreview(endpoint,getToken,paths){
  const token=await getToken(),base=endpoint.replace(/\/+$/,'');
  const video=FS.cacheDirectory+'clipi-editor-preview-'+randomUUID()+'.mp4',poster=FS.cacheDirectory+'clipi-editor-preview-'+randomUUID()+'.jpg';
  try{
    for(const [path,target] of [[paths.previewUrl,video],[paths.posterUrl,poster]]){
      const receipt=await FS.downloadAsync(base+path,target,{headers:{Authorization:'Bearer '+token}});
      const info=await FS.getInfoAsync(target);if(receipt.status!==200||!info.exists||info.size<1)throw Error('Could not load rendered preview');
    }return {video,poster};
  }catch(e){await releaseEditorPreview({video,poster});throw e;}
}
export async function releaseEditorPreview(preview){for(const file of [preview?.video,preview?.poster])if(file)await FS.deleteAsync(file,{idempotent:true}).catch(()=>{});}

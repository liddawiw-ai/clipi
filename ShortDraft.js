import * as FS from 'expo-file-system';
import {randomUUID} from 'expo-crypto';

const directory=uid=>FS.documentDirectory+'short-drafts/'+encodeURIComponent(uid)+'/';
async function records(dir){
  if(!(await FS.getInfoAsync(dir)).exists)return [];
  return (await FS.readDirectoryAsync(dir)).filter(n=>/^record-\d+-[a-f0-9-]+\.json$/.test(n)).sort().reverse();
}
export async function keepShortDraftSoundtrack(uid,uri,name){
  const dir=directory(uid);
  await FS.makeDirectoryAsync(dir,{intermediates:true});
  const extension=name?.match(/\.[a-z0-9]{1,6}$/i)?.[0]||'';
  const nameOnDisk='audio-'+randomUUID()+extension;
  const current=(await records(dir))[0];
  const saved=current?JSON.parse(await FS.readAsStringAsync(dir+current)):null;
  await FS.copyAsync({from:uri,to:dir+nameOnDisk});
  for(const file of await FS.readDirectoryAsync(dir)){
    if(file.startsWith('audio-')&&file!==nameOnDisk&&file!==saved?.soundtrack)
      await FS.deleteAsync(dir+file,{idempotent:true}).catch(()=>{});
  }
  return dir+nameOnDisk;
}

export async function readShortDraft(uid){
  const dir=directory(uid);
  for(const record of await records(dir)){
    const data=JSON.parse(await FS.readAsStringAsync(dir+record));
    const soundtrack=typeof data.soundtrack==='string'&&/^audio-[a-f0-9-]+(?:\.[a-z0-9]{1,6})?$/i.test(data.soundtrack)
      ? dir+data.soundtrack:null;
    const musicFile=soundtrack&&(await FS.getInfoAsync(soundtrack)).exists?soundtrack:null;
    if(data.photos)return {...data,musicFile,draft:{photos:data.photos}};
    if((await FS.getInfoAsync(dir+data.media)).exists)return {...data,musicFile,draft:{uri:dir+data.media,duration:data.duration,quickTime:data.quickTime===true}};
  }
  return null;
}
export async function saveShortDraft(uid,draft,{musicFile,...metadata}){
  const dir=directory(uid);
  await FS.makeDirectoryAsync(dir,{intermediates:true});
  const old=await records(dir);
  let media=draft.uri?.startsWith(dir)?draft.uri.slice(dir.length):null;
  if(!draft.photos&&!media){
    media='video-'+randomUUID()+'.mp4';
    await FS.copyAsync({from:draft.uri,to:dir+media});
  }
  const soundtrack=musicFile?.startsWith(dir)?musicFile.slice(dir.length):null;
  const stamp=Math.max(Date.now(),Number(old[0]?.split('-')[1]||0)+1);
  const name='record-'+stamp+'-'+randomUUID()+'.json';
  await FS.writeAsStringAsync(dir+name+'.tmp',JSON.stringify({...metadata,media,soundtrack,photos:draft.photos,duration:draft.duration,quickTime:draft.quickTime}));
  await FS.moveAsync({from:dir+name+'.tmp',to:dir+name});
  for(const file of await FS.readDirectoryAsync(dir)){
    if(file!==media&&file!==name&&file!==soundtrack)await FS.deleteAsync(dir+file,{idempotent:true}).catch(()=>{});
  }
  return draft.photos?draft:{...draft,uri:dir+media};
}
export const clearShortDraft=uid=>FS.deleteAsync(directory(uid),{idempotent:true});

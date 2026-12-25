// A feed page is always scoped to its authenticated server request. Without the
// new cursor contract we must not fall back to the unrestricted legacy feed.
export const feedQuery=(mode,before=null,personalize=true)=>({op:'shortList',mode:mode==='following'?'following':'forYou',...(mode==='following'?{}:{personalize:personalize!==false}),...(before==null?{}:{before})});
export function feedPage(data){
  if(!data||!Array.isArray(data.clips)||!Object.prototype.hasOwnProperty.call(data,'nextCursor')||
    (data.nextCursor!==null&&(!Number.isSafeInteger(data.nextCursor)||data.nextCursor<=0)))throw Error('Invalid scoped feed response');
  return {clips:data.clips.filter(clip=>clip&&typeof clip.id==='string'&&!!clip.id),nextCursor:data.nextCursor};
}
export function mergeFeedPage(old,clips,removed=new Set()){
  const result=[...(old||[])],ids=new Set(result.map(c=>c.id));
  for(const clip of clips)if(!removed.has(clip.id)&&!ids.has(clip.id)){result.push(clip);ids.add(clip.id);}
  return result;
}

// Existing native FileSystem only. Separate files and an in-flight barrier make
// account A -> B -> A safe even when A's platform write has not completed.
const pendingPreferences=new Map();
function preferencePath(fs,uid){
  if(!uid||typeof fs.documentDirectory!=='string'||!fs.documentDirectory)throw Error('No feed preference storage');
  return fs.documentDirectory+'clipi-feed-pref-'+encodeURIComponent(uid)+'.json';
}
export async function loadFeedPreference(fs,uid){
  try{
    const path=preferencePath(fs,uid);
    await pendingPreferences.get(path)?.catch(()=>{});
    const info=await fs.getInfoAsync(path);
    return info.exists?JSON.parse(await fs.readAsStringAsync(path))===true:true;
  }catch{return false;}
}
export async function saveFeedPreference(fs,uid,value){
  const path=preferencePath(fs,uid),previous=pendingPreferences.get(path);
  const write=Promise.resolve(previous).catch(()=>{}).then(()=>fs.writeAsStringAsync(path,JSON.stringify(value===true)));
  pendingPreferences.set(path,write);
  try{await write;}finally{if(pendingPreferences.get(path)===write)pendingPreferences.delete(path);}
}

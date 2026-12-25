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

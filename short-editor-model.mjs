export const EDIT_PART_SIZE=8*1024*1024, MAX_EDIT_BYTES=8*1024*1024*1024;
export const EDIT_SPEEDS=[.5,.75,1,1.25,1.5,2], EDIT_FILTERS=['normal','cinematic','warm','cool','mono','vivid'],EDIT_EFFECTS=['none','vignette','fade'];
export const editorLength=segments=>segments.reduce((n,s)=>n+(s.out-s.in)/s.speed,0);
export const defaultSegment=(source,duration)=>({source,in:0,out:Math.min(180,duration),speed:1,volume:1,filter:'normal',effect:'none'});
export const defaultCover={time:0,title:'',font:'sans',color:'#FFFFFF',x:.5,y:.5,size:.075};
export function initialEditor(){return{sources:[],manifest:{version:1,segments:[],overlays:[],audio:[],cover:{...defaultCover}},title:'',allowDownload:false,job:null};}
export function addEditorSource(draft,source){
  if(draft.sources.length>=8||draft.sources.reduce((n,s)=>n+s.size,0)+source.size>MAX_EDIT_BYTES)throw Error('Video editor source limit reached');
  const index=draft.sources.length,segments=draft.manifest.segments.slice();
  if(source.kind==='video'&&segments.length<12){
    const remaining=180-editorLength(segments);
    if(remaining>.05)segments.push(defaultSegment(index,Math.min(source.duration,remaining)));
  }
  return {...draft,sources:[...draft.sources,source],manifest:{...draft.manifest,segments}};
}
export function removeEditorSource(draft,index){
  if(!draft.sources[index]||draft.job)return draft;
  const renumber=entry=>({...entry,source:entry.source>index?entry.source-1:entry.source});
  return {...draft,sources:draft.sources.filter((_,i)=>i!==index),manifest:{...draft.manifest,
    segments:draft.manifest.segments.filter(s=>s.source!==index).map(renumber),
    audio:draft.manifest.audio.filter(a=>a.kind!=='source'||a.source!==index).map(a=>a.kind==='source'?renumber(a):a)}};
}
export function splitEditorSegment(segments,index,at){
  const segment=segments[index];if(!segment||segments.length>=12||!Number.isFinite(at)||at<=segment.in+.05||at>=segment.out-.05)throw Error('Choose a split point inside the clip');
  return [...segments.slice(0,index),{...segment,out:at},{...segment,in:at},...segments.slice(index+1)];
}
export function reorderEditorSegment(segments,index,step){
  const target=index+step;if(!segments[index]||target<0||target>=segments.length)return segments;
  const updated=segments.slice();[updated[index],updated[target]]=[updated[target],updated[index]];return updated;
}
export function outputTimeForSource(segments,index,sourceTime){
  const s=segments[index];if(!s)return 0;
  return editorLength(segments.slice(0,index))+(Math.min(s.out,Math.max(s.in,sourceTime))-s.in)/s.speed;
}
export function sourceAtOutputTime(segments,time){
  let offset=0;
  for(let index=0;index<segments.length;index++){const s=segments[index],duration=(s.out-s.in)/s.speed;
    if(time<offset+duration||index===segments.length-1)return {index,sourceTime:Math.min(s.out,Math.max(s.in,s.in+(time-offset)*s.speed))};
    offset+=duration;
  }return null;
}
const bounded=(value,lo,hi)=>typeof value==='number'&&Number.isFinite(value)&&value>=lo&&value<=hi;
const validText=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v);
const fonts=['sans','serif','bold'];const color=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const position=(item,lo,hi)=>bounded(item.x,0,1)&&bounded(item.y,0,1)&&bounded(item.size,lo,hi);
export function validateEditorDraft(draft){
  const {sources,manifest,title,allowDownload}=draft||{},m=manifest;
  if(draft?.replace&&(!uuid.test(draft.replace.clip||'')||!/^([a-f0-9]{64})$/i.test(draft.replace.revision||'')))throw Error('Invalid video edit revision');
  if(!Array.isArray(sources)||sources.length<1||sources.length>8||sources.some(s=>!['video','audio'].includes(s.kind)||!Number.isSafeInteger(s.size)||s.size<1||!bounded(s.duration,.04,86400))||
    sources.reduce((n,s)=>n+s.size,0)>MAX_EDIT_BYTES||typeof title!=='string'||title.length>100||typeof allowDownload!=='boolean')throw Error('Choose valid editor source files');
  if(m?.version!==1||!Array.isArray(m.segments)||!m.segments.length||m.segments.length>12)throw Error('Choose at least one video segment');
  for(const s of m.segments){const src=sources[s.source];if(!Number.isInteger(s.source)||src?.kind!=='video'||!bounded(s.in,0,src.duration)||!bounded(s.out,s.in+.05,src.duration)||!EDIT_SPEEDS.includes(s.speed)||!bounded(s.volume,0,1)||!EDIT_FILTERS.includes(s.filter)||!EDIT_EFFECTS.includes(s.effect))throw Error('Check clip trim, speed and volume');}
  const duration=editorLength(m.segments);if(!bounded(duration,.05,180))throw Error('Video must be at most 180 seconds');
  if(!Array.isArray(m.overlays)||m.overlays.length>20||!Array.isArray(m.audio)||m.audio.length>8)throw Error('Too many overlays or sounds');
  for(const o of m.overlays){if(!bounded(o.start,0,duration)||!bounded(o.end,o.start+.04,duration))throw Error('Check overlay timing');
    if(o.kind==='text'){if(!validText(o.text,160)||!o.text.trim()||!fonts.includes(o.font)||!color(o.color)||!position(o,.025,.18))throw Error('Check overlay text and position');}
    else if(o.kind==='sticker'){if(!['star','heart','sparkle','crown'].includes(o.sticker)||!position(o,.05,.4))throw Error('Check sticker position');}
    else throw Error('Invalid overlay');
  }
  for(const a of m.audio){
    if(!bounded(a.at,0,duration)||!bounded(a.volume,0,1))throw Error('Check audio timing and volume');
    if(a.kind==='sfx'){if(!['whoosh','chime','impact'].includes(a.effect))throw Error('Choose an original sound effect');}
    else if(a.kind==='source'){const src=sources[a.source];if(!Number.isInteger(a.source)||src?.kind!=='audio'||!bounded(a.in,0,src.duration)||!bounded(a.out,a.in+.04,src.duration)||a.at+(a.out-a.in)>duration+.0001)throw Error('Check audio trim');}
    else throw Error('Invalid audio');
  }
  const c=m.cover;if(!c||!bounded(c.time,0,Math.max(0,duration-.001))||!validText(c.title,100)||!fonts.includes(c.font)||!color(c.color)||!position(c,.025,.18))throw Error('Check cover frame and title');
  return duration;
}
export const descriptor=source=>({kind:source.kind,size:source.size,duration:source.duration});
export function editorPartRanges(sources,offset,length){
  const chunks=[];let start=0,end=offset+length;
  for(let index=0;index<sources.length;index++){const size=sources[index].size,startOfRead=Math.max(offset,start),endOfRead=Math.min(end,start+size);
    if(endOfRead>startOfRead)chunks.push({index,position:startOfRead-start,length:endOfRead-startOfRead});start+=size;}
  if(chunks.reduce((n,c)=>n+c.length,0)!==length)throw Error('Unexpected source length');
  return chunks;
}
export const percentBeforePublish=(sent,total)=>Number.isFinite(sent)&&Number.isFinite(total)&&total>0?Math.min(99,Math.max(0,Math.floor(sent/total*100))):null;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function editorPreviewPaths(id,status){
  if(!uuid.test(id)||status?.state!=='preview_ready'||status.previewReady!==true)return null;
  const previewUrl='/shorts/editor-preview/'+id,posterUrl=previewUrl+'?poster=1';
  if(status.previewUrl!==previewUrl||status.posterUrl!==posterUrl)return null;
  return {previewUrl,posterUrl};
}
export const canEditPublishedVideo=(clip,owner,viewer)=>!clip?.photoCount&&uuid.test(clip?.id||'')&&!!viewer&&owner===viewer;
export const safeMediaRevision=value=>typeof value==='string'&&uuid.test(value)?value:'';
export const revisionQuery=(value,separator='?')=>safeMediaRevision(value)?separator+'v='+encodeURIComponent(value):'';
export function validateEditSource(clip,result){
  if(!uuid.test(clip||'')||!result||!/^([a-f0-9]{64})$/i.test(result.revision||'')||
    result.url!=='/shorts/editor-source/'+clip+'?revision='+result.revision||!Number.isSafeInteger(result.size)||result.size<1||result.size>MAX_EDIT_BYTES||
    typeof result.title!=='string'||typeof result.allowDownload!=='boolean')throw Error('Invalid video edit source');
  return result;
}
export function editorPosterUri(endpoint,clip){
  if(!uuid.test(clip?.id||''))return null;
  const path='/shorts/media/'+clip.id+'?poster=1';
  return clip.poster===path?endpoint.replace(/\/+$/,'')+path+revisionQuery(clip.mediaRevision,'&'):null;
}
export function validateEditorStatus(result,id){
  if(result?.id!==id||!['uploading','processing','preview_ready','failed','ready'].includes(result.state))throw Error('Invalid editor status');
  const percent=typeof result.percent==='number'&&Number.isFinite(result.percent)&&result.percent>=0&&result.percent<=100
    ? result.state==='ready'?result.percent:Math.min(99,result.percent):null;
  return {...result,percent};
}

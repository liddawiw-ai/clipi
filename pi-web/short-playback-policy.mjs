// Feed-specific startup and source policy. Keep mounted page shells for fast
// swipes, but grant the network to the visible movie until it has a frame.
export function canWarmShortNeighbor(connection=globalThis.navigator?.connection){
 return !connection?.saveData&&!['slow-2g','2g'].includes(connection?.effectiveType);
}
export function shortFeedMediaMode({index,active,playable,visible,locked,warm,prepared=false,warmIndex=active+1}){
 if(index===active)return playable&&visible?'active':'hold';
 if(index===active-1)return 'hold';
 if(playable&&visible&&!locked&&warm&&index===warmIndex)return 'warm';
 // A profile tile may have already decoded a cover. Retain that element's
 // existing frame without starting another off-screen media download.
 if(prepared&&index<=active+1)return 'hold';
 return 'idle';
}
export function shortFeedMediaOptions(mode){
 return {preload:mode==='active'?'auto':mode==='warm'?'metadata':'none',
  prepare:mode==='active'||mode==='warm',retain:mode==='hold'};
}
// Only a server-proven Pi display transcode is known to have its MP4 index
// at the front. Legacy clips keep adaptive HLS first when available.
export function shortPlaybackKind(item,failed={},prepared=false){
 const stream=!!item?.streamReady&&!failed.stream;
 const progressive=!failed.progressive;
 if(prepared||(item?.progressiveReady===true||item?.progressiveReady===1))return progressive?'progressive':stream?'stream':null;
 return stream?'stream':progressive?'progressive':null;
}

// Look past at most one promotional card. This only picks an ordinary/public
// source; protected series cards never start a background network request.
export function nextPlayableNeighbor(items,active,ahead=2,linkedFree=false){
 const end=Math.min(items.length-1,active+Math.min(2,Math.max(0,ahead)));
 for(let i=active+1;i<=end;i++){
  const c=items[i];
  if(!c||c.photoCount||c.ownerPlayback||c.kind==='viewer-zero-founder'||c.kind==='viewer-zero-redirect')continue;
  if((!c.kind||c.kind==='video')||(linkedFree&&c.kind==='viewer-zero'&&c.free===true&&!!c.sourceClip))return i;
 }
 return -1;
}

// Exactly one foreground video surface can hand playback to a clip.
let foreground=null;

export function stopShortPlayback(){
  const previous=foreground;
  foreground=null;
  previous?.sync();
}

export function createShortPlayback(){
  let selected=null,playing=null;
  const players=new Map();
  const session={
    focus(){
      if(foreground===session)return;
      stopShortPlayback();
      foreground=session;
      session.sync();
    },
    blur(){if(foreground===session)stopShortPlayback();},
    select(id){selected=id;session.sync();},
    isSelected(id){return foreground===session&&selected===id;},
    owns(player){return foreground===session&&playing===player;},
    attach(id,player){
      players.set(id,player);
      session.sync();
      return ()=>{
        if(players.get(id)===player){players.delete(id);session.sync();}
      };
    },
    sync(){
      const next=foreground===session?players.get(selected)??null:null;
      if(next===playing)return;
      const previous=playing;
      playing=null;
      previous?.stop();
      playing=next;
      next?.start();
    }
  };
  return session;
}

// Keep the visible item and at most one neighbour on either side. A hidden
// feed (room/profile/upload) does not allocate extra video players.
export function shortPreloadWindow(index,active,playable){
  return Number.isInteger(index)&&Number.isInteger(active)&&(index===active||
    (playable===true&&Math.abs(index-active)===1));
}


// Only public ordinary video may be prepared offscreen; keep protected
// or non-downloadable clips on their existing foreground authorization path.
export const canWarmShort=row=>!!row&&!row.photoCount&&row.allowDownload!==false&&
  !(typeof row.kind==='string'&&row.kind.startsWith('viewer-zero-'));
export function warmShortIds(rows,active,previousId,settledId,enabled){
  if(!enabled||!rows[active])return new Set();
  const ids=new Set();
  const previous=rows.findIndex(row=>row.id===previousId);
  // Retain an already visited adjacent player but do not start another on cold entry.
  if(Math.abs(previous-active)===1&&previous>=0&&canWarmShort(rows[previous]))ids.add(rows[previous].id);
  if(settledId===rows[active].id){
    const next=rows[active+1];
    if(canWarmShort(next))ids.add(next.id);
  }
  return ids;
}
// Verified progressive output is preferred if explicitly advertised. Legacy
// mobile uploads retain HLS first, with the original playback path as rescue.
export function shortSourceKinds(row,{android=true,preferOriginal=false,protectedGrant=false}={}){
  if(protectedGrant)return ['protected'];
  const stream=android&&!preferOriginal&&(row.streamReady===true||row.streamReady===1);
  const progressive=row.progressiveReady===true||row.progressiveReady===1;
  return stream?(progressive?['progressive','stream']:['stream','progressive']):['progressive'];
}
export const shortSourceKind=(kinds,failed)=>kinds.find(kind=>!failed.includes(kind))||kinds[kinds.length-1];
export const failShortSource=(kinds,failed,kind)=>{
  const next=failed.includes(kind)?failed:[...failed,kind];
  return {failed:next,exhausted:kinds.every(value=>next.includes(value))};
};

// Coalesce only a still-pending request. A finished result is never reused,
// which keeps reaction/comment/privacy state fresh on subsequent visits.
export function coalescePending(ref,key,load){
  if(ref.current?.key===key)return ref.current.promise;
  const entry={key,promise:Promise.resolve().then(load)};
  ref.current=entry;
  const clear=()=>{if(ref.current===entry)ref.current=null;};
  entry.promise.then(clear,clear);
  return entry.promise;
}

export function startVideoPreview(requestPermissions,createCamera,isCurrent){
  const listeners=new Set();
  let camera=null,closed=false;
  function update(track){
    camera=track;
    for(const listener of listeners)listener();
  }
  const permissions=Promise.resolve().then(requestPermissions).catch(()=>({camera:false,mic:false}));
  const ready=permissions.then(async allowed=>{
    if(!allowed.camera||closed||!isCurrent())return;
    const track=await createCamera();
    if(closed||!isCurrent())track.stop();
    else update(track);
  }).catch(()=>{});
  return {
    permissions,ready,
    getSnapshot:()=>camera,
    subscribe(listener){
      listeners.add(listener);
      return ()=>listeners.delete(listener);
    },
    close({published=false}={}){
      closed=true;
      if(!published)camera?.stop();
      if(camera)update(null);
    }
  };
}

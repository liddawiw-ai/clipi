async function withDeadline(promise, timeout, onTimeout){
  let timer;
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{
      onTimeout?.();
      reject(Error('Camera switch timed out'));
    },timeout);
  });
  try{return await Promise.race([promise,deadline]);}
  finally{clearTimeout(timer);}
}

export async function switchAndroidLiveCamera({
  track, getUserMedia, waitForFrames, isCurrent, canContinue, publish, unpublish, timeout=4500
}){
  const previous=track.mediaStreamTrack;
  const {facingMode,width,height,frameRate}=previous.getSettings();
  const next=facingMode==='environment'?'user':'environment';
  let capture, replacement, removed=false, switched=false, stale=false;
  previous.enabled=false;
  try{
    // A successful getUserMedia means the capturer was created. A driver can
    // still fail to deliver frames, so keep the original camera recoverable.
    await withDeadline((async()=>{
      const stream=await getUserMedia({audio:false,video:{
        facingMode:next,width:Math.min(width||640,640),height:Math.min(height||480,480),
        frameRate:Math.min(frameRate||24,24)
      }});
      if(stale||!isCurrent()){stream.release();return;}
      capture=stream;
      replacement=stream.getVideoTracks()[0];
      if(!replacement||replacement.getSettings().facingMode!==next)
        throw Error('Requested camera is unavailable');
      await waitForFrames(stream);
    })(),timeout,()=>{stale=true;});
    if(!replacement||!isCurrent()||track.isMuted)return;

    // Publish a fresh camera track so LiveKit rebuilds the send and preview
    // paths together. Leave audio and the room connection in place.
    try{await withDeadline(unpublish(track,false),timeout);}
    finally{removed=!isCurrent();}
    if(!removed)throw Error('Previous camera is still published');
    if(!canContinue())return;
    let publishExpired=false;
    await withDeadline(publish(replacement).then(result=>{
      if(publishExpired||!canContinue()){
        void unpublish(result?.track??replacement).catch(()=>{});
        return;
      }
      switched=true;
    }),timeout,()=>{publishExpired=true;});
  }finally{
    capture?.release(!switched);
    if(switched||(removed&&!canContinue())){
      track.stop();
      previous.release();
    }else if(canContinue()&&!track.isMuted&&previous.readyState==='live'&&(removed||isCurrent())){
      previous.enabled=true;
      if(removed)await withDeadline(publish(track),timeout);
    }
  }
}

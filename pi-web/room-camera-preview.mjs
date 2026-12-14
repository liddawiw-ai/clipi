export function prepareRoomCamera(createTrack){
  let stopped=false,claimed=false,published=false,track,error;
  const ready=createTrack({facingMode:'user'}).then(result=>{
    if(stopped){result.stop();return null;}
    track=result;
    return track;
  },failure=>{error=failure;return null;});

  return {
    ready,
    async take(){
      if(stopped||claimed)return null;
      claimed=true;
      const result=await ready;
      if(stopped)return null;
      if(error)throw error;
      return result?.mediaStreamTrack.readyState==='live'?result:null;
    },
    published(){published=true;},
    stop(){
      if(stopped||published)return;
      stopped=true;
      track?.stop();
    }
  };
}

export function isFrontCamera(track,fallback){
  const settings=track?.getSettings?.().facingMode;
  if(settings)return settings==='user';
  const constraint=track?.getConstraints?.().facingMode;
  const facing=typeof constraint==='string'?constraint:constraint?.exact||constraint?.ideal;
  if(Array.isArray(facing)&&facing.length===1)return facing[0]==='user';
  return (typeof facing==='string'?facing:fallback)==='user';
}

export async function openCaptureCamera(devices,facing){
  try{
    return await devices.getUserMedia({video:{facingMode:{exact:facing}},audio:true});
  }catch(error){
    if(error?.name!=='OverconstrainedError'&&error?.name!=='NotFoundError')throw error;
    return devices.getUserMedia({video:{facingMode:{ideal:facing}},audio:true});
  }
}

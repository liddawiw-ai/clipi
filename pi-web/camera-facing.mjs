function labelFacing(label=''){
  if(/\b(front|facetime|selfie|user)\b|أمام/i.test(label))return 'user';
  if(/\b(back|rear|environment)\b|خلف/i.test(label))return 'environment';
}

function actualFacing(track){
  return track?.getSettings?.().facingMode||labelFacing(track?.label);
}

export function isFrontCamera(track,fallback){
  const settings=actualFacing(track);
  if(settings)return settings==='user';
  const constraint=track?.getConstraints?.().facingMode;
  const facing=typeof constraint==='string'?constraint:constraint?.exact||constraint?.ideal;
  if(Array.isArray(facing)&&facing.length===1)return facing[0]==='user';
  return (typeof facing==='string'?facing:fallback)==='user';
}

export async function openCaptureCamera(devices,facing){
  async function request(video){
    const stream=await devices.getUserMedia({video,audio:true});
    const active=actualFacing(stream.getVideoTracks?.()[0]);
    if(!active||active===facing)return stream;
    stream.getTracks().forEach(track=>track.stop());
    throw Object.assign(new Error('Wrong camera'),{name:'OverconstrainedError'});
  }
  const canRetry=error=>['OverconstrainedError','NotFoundError'].includes(error?.name);
  try{
    return await request({facingMode:{exact:facing}});
  }catch(error){
    if(!canRetry(error))throw error;
    const available=await devices.enumerateDevices?.().catch(()=>[]);
    const selected=available?.find(device=>device.kind==='videoinput'&&labelFacing(device.label)===facing);
    if(selected?.deviceId){
      try{return await request({deviceId:{exact:selected.deviceId}});}
      catch(failure){if(!canRetry(failure))throw failure;}
    }
    return request({facingMode:{ideal:facing}});
  }
}

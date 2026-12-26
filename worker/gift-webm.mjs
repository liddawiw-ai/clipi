export const giftWebmMime='video/webm';

export function hasEbmlHeader(bytes){
  return bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3;
}

export async function webmGiftDuration(bytes){
  const {BufferSource,Input,WEBM}=await import('mediabunny');
  const input=new Input({formats:[WEBM],source:new BufferSource(bytes)});
  try{
    if(await input.getFormat()!==WEBM||!await input.getPrimaryVideoTrack())return null;
    const [first,end]=await Promise.all([input.getFirstTimestamp(),input.computeDuration()]);
    const seconds=end-Math.max(0,first);
    return Number.isFinite(seconds)&&seconds>0?seconds:null;
  }catch{
    return null;
  }finally{
    input.dispose();
  }
}

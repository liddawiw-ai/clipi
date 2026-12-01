import {Input,BufferSource,MP3,WAVE,MP4} from 'mediabunny';
export const maxMusicBytes=12*1024*1024;
const audioTypes=new Map([[MP3,'audio/mpeg'],[WAVE,'audio/wav'],[MP4,'audio/mp4']]);
export async function readMusic(request){
  const length=Number(request.headers.get('Content-Length'));
  if(!Number.isSafeInteger(length)||length<12||length>maxMusicBytes||!request.body)return null;
  const reader=request.body.getReader(),bytes=new Uint8Array(length);
  let offset=0;
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      if(offset+value.length>length){await reader.cancel();return null;}
      bytes.set(value,offset);offset+=value.length;
    }
  }finally{reader.releaseLock()}
  if(offset!==length)return null;
  const input=new Input({source:new BufferSource(bytes),formats:[...audioTypes.keys()]});
  try{
    const type=audioTypes.get(await input.getFormat());
    if(!type||!await input.getPrimaryAudioTrack()||await input.getPrimaryVideoTrack())return null;
    const duration=await input.computeDuration();
    return Number.isFinite(duration)&&duration>0&&duration<=600?{bytes,type}:null;
  }catch{return null}
  finally{input.dispose()}
}

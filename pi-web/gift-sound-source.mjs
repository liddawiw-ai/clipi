import {BufferTarget,Conversion,Input,MP4,Mp4OutputFormat,Output,UrlSource} from 'mediabunny';

export async function readGiftSound(url,signal){
  signal.throwIfAborted();
  const input=new Input({formats:[MP4],source:new UrlSource(url,{
    getRetryDelay:()=>null,handleUnhandledError:()=>{},
  })});
  const dispose=()=>input.dispose();
  signal.addEventListener('abort',dispose,{once:true});
  try{
    const track=await input.getPrimaryAudioTrack();
    if(!track)return null;
    const start=Math.max(0,await track.getFirstTimestamp());
    const target=new BufferTarget();
    const output=new Output({format:new Mp4OutputFormat(),target});
    const conversion=await Conversion.init({
      input,output,tracks:'primary',video:{discard:true},copy:{mode:'forced'},tags:{},showWarnings:false,
    });
    if(!conversion.isValid||!conversion.utilizedTracks.includes(track))throw Error('Gift audio cannot be remuxed');
    await conversion.execute();
    return {bytes:target.buffer,start};
  }finally{
    signal.removeEventListener('abort',dispose);
    input.dispose();
  }
}

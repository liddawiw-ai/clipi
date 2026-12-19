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

export function giftNormalization(buffer){
  let total=0,count=0;
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    const data=buffer.getChannelData(channel);
    for(let i=0;i<data.length;i+=4){
      total+=data[i]*data[i];
      count++;
    }
  }
  const rms=count?Math.sqrt(total/count):0;
  return rms>0?Math.max(1,Math.min(32,.24/rms)):1;
}

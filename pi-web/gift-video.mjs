import {BufferSource,BufferTarget,Conversion,Input,Mp4OutputFormat,Output,QTFF} from 'mediabunny';

export async function convertQuickTimeGift(bytes){
  const input=new Input({formats:[QTFF],source:new BufferSource(bytes)});
  try{
    const target=new BufferTarget();
    const output=new Output({format:new Mp4OutputFormat(),target});
    const conversion=await Conversion.init({input,output,copy:{mode:'forced'},tags:{},showWarnings:false});
    if(!conversion.isValid||!conversion.utilizedTracks.some(track=>track.type==='video')||
      conversion.discardedTracks.some(({track})=>track.type==='video'||track.type==='audio'))return null;
    await conversion.execute();
    return target.buffer?new Uint8Array(target.buffer):null;
  }catch{
    return null;
  }finally{
    input.dispose();
  }
}

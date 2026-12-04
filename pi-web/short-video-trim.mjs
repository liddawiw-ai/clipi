import {BlobSource,BufferTarget,Conversion,EncodedPacketSink,Input,MP4,Mp4OutputFormat,Output,QTFF} from 'mediabunny';
import {checkShortVideo,maxShortSeconds} from './short-upload-limits.mjs';

export async function trimShortVideo(file,start,end){
  const input=new Input({formats:[MP4,QTFF],source:new BlobSource(file)});
  try{
    const [video,first,last]=await Promise.all([input.getPrimaryVideoTrack(),input.getFirstTimestamp(),input.computeDuration()]);
    const origin=Math.max(0,first);
    if(!video||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||
      end-start>maxShortSeconds+0.0001||origin+end>last+0.001)throw Error('اختر جزءًا مدته ثلاث دقائق أو أقل.');

    const packets=new EncodedPacketSink(video);
    const options={verifyKeyPackets:true};
    const from=origin+start;
    let key=await packets.getKeyPacket(from,options);
    if(!key)key=await packets.getFirstKeyPacket(options);
    else if(key.timestamp<from-0.001)key=await packets.getNextKeyPacket(key,options);
    if(!key||key.timestamp+0.2>origin+end)throw Error('اختر بداية أبكر أو نهاية أبعد لقص الفيديو');

    const target=new BufferTarget();
    const output=new Output({format:new Mp4OutputFormat(),target});
    const conversion=await Conversion.init({
      input,output,trim:{start:Math.max(from,key.timestamp),end:Math.min(last,origin+end)},
      copy:{mode:'forced',boundaryPolicy:'shrink'},showWarnings:false
    });
    if(!conversion.isValid||!conversion.utilizedTracks.includes(video)||conversion.discardedTracks.some(({track})=>track.type==='audio'))
      throw Error('تعذّر قص هذا الفيديو مع الحفاظ على صوته.');
    await conversion.execute();
    const trimmed=new Blob([target.buffer],{type:'video/mp4'});
    const problem=await checkShortVideo(trimmed);
    if(problem)throw Error(problem.error);
    return {blob:trimmed,start:Math.max(start,key.timestamp-origin),end};
  }finally{
    input.dispose();
  }
}

import {registerAacEncoder} from '@mediabunny/aac-encoder';
import {AudioBufferSource,BlobSource,BufferTarget,EncodedPacketSink,EncodedVideoPacketSource,Input,MP4,Mp4OutputFormat,Output,canEncodeAudio} from 'mediabunny';

let encoderRegistered=false;

export async function mixShortMusic(file,music){
  const input=new Input({source:new BlobSource(file),formats:[MP4]});
  try{
    const video=await input.getPrimaryVideoTrack();
    if(!video)throw Error('تعذّر مزج الموسيقى');
    const [codec,decoderConfig,first,end,rotation,original]=await Promise.all([
      video.getCodec(),video.getDecoderConfig(),video.getFirstTimestamp(),video.computeDuration(),video.getRotation(),input.getPrimaryAudioTrack()
    ]);
    const duration=end-first;
    if(!(duration>0&&duration<=180))throw Error('تعذّر تجهيز الصوت');
    const sampleRate=44100;
    const context=new OfflineAudioContext(2,Math.max(1,Math.floor(duration*sampleRate)-1024),sampleRate);
    const connect=(buffer,volume,offset,when=0)=>{
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;gain.gain.value=volume;source.connect(gain).connect(context.destination);
      if(offset<buffer.duration)source.start(when,offset);
    };
    const bytes=music.file?await music.file.arrayBuffer():await fetch(music.url).then(r=>{
      if(!r.ok)throw Error('تعذّر تحميل الأغنية');return r.arrayBuffer();
    });
    const song=await context.decodeAudioData(bytes);
    const clipEnd=Math.min(song.duration,music.end??song.duration);
    if(!Number.isFinite(music.start)||music.start<0||clipEnd-music.start<.19)throw Error('اختر بداية ونهاية صالحتين للموسيقى');
    const songNode=context.createBufferSource(),songGain=context.createGain();
    songNode.buffer=song;songNode.loop=true;songNode.loopStart=music.start;songNode.loopEnd=clipEnd;
    songGain.gain.value=music.volume;songNode.connect(songGain).connect(context.destination);songNode.start(0,music.start);
    if(original&&music.original>0){
      const delay=(await original.getFirstTimestamp())-first;
      connect(await context.decodeAudioData(await file.arrayBuffer()),music.original,Math.max(0,-delay),Math.max(0,delay));
    }
    const mixed=await context.startRendering();
    if(!encoderRegistered&&!await canEncodeAudio('aac',{numberOfChannels:2,sampleRate,bitrate:128000})){
      registerAacEncoder();encoderRegistered=true;
    }
    const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
    const images=new EncodedVideoPacketSource(codec);
    const sound=new AudioBufferSource({codec:'aac',bitrate:128000});
    output.addVideoTrack(images,{rotation});
    output.addAudioTrack(sound);
    await output.start();
    const writeVideo=async()=>{
      for await(const packet of new EncodedPacketSink(video).packets())
        await images.add(packet.clone({timestamp:packet.timestamp-first}),{decoderConfig});
      images.close();
    };
    try{
      await Promise.all([writeVideo(),sound.add(mixed).then(()=>sound.close())]);
      await output.finalize();
    }catch(error){await output.cancel().catch(()=>{});throw error;}
    return new File([output.target.buffer],file.name,{type:'video/mp4'});
  }finally{input.dispose()}
}

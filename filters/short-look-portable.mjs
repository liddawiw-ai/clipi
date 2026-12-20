import {BlobSource,BufferSource,BufferTarget,EncodedPacketSink,EncodedAudioPacketSource,EncodedVideoPacketSource,Input,MP4,Mp4OutputFormat,Output} from 'mediabunny';
import {createLookRenderer} from './camera-look.mjs';
import {maxShortSeconds} from './short-upload-limits.mjs';

const errorMessage='المتصفح لا يدعم حفظ الفلتر على هذا الفيديو';
const framesPerSecond=15;

function waitForMedia(video,event,signal,action){
  return new Promise((resolve,reject)=>{
    function finish(error){
      clearTimeout(timeout);
      video.removeEventListener(event,ready);
      video.removeEventListener('error',failure);
      signal.removeEventListener('abort',abort);
      if(error)reject(error);else resolve();
    }
    const ready=()=>finish();
    const failure=()=>finish(Error(errorMessage));
    const abort=()=>finish(signal.reason);
    const timeout=setTimeout(failure,12000);
    video.addEventListener(event,ready,{once:true});
    video.addEventListener('error',failure,{once:true});
    signal.addEventListener('abort',abort,{once:true});
    try{signal.throwIfAborted();action();}catch(error){finish(error);}
  });
}

function encodeVideo(video,look,signal,detector){
  const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(2,Math.floor(video.videoWidth*scale/2)*2);
  canvas.height=Math.max(2,Math.floor(video.videoHeight*scale/2)*2);
  const render=createLookRenderer(canvas,detector);
  const ctx=canvas.getContext('2d');
  const count=Math.max(1,Math.floor(video.duration*framesPerSecond));
  const worker=new Worker('/photo-encoder-v1.js?video-filter=1');
  let foundFace=false;
  return new Promise((resolve,reject)=>{
    function finish(error,output){
      worker.terminate();
      signal.removeEventListener('abort',abort);
      if(error)reject(error);else resolve(output);
    }
    const abort=()=>finish(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
    worker.onerror=()=>finish(Error(errorMessage));
    worker.onmessage=async({data})=>{
      try{
        signal.throwIfAborted();
        if(data.error)throw Error(errorMessage);
        if(data.output){
          if(detector&&!foundFace)throw Error('لم يظهر وجه يمكن تطبيق الفلتر عليه');
          finish(null,data.output);return;
        }
        const timestamp=Math.min(video.duration-.0001,(data.index+.25)/framesPerSecond);
        await waitForMedia(video,'seeked',signal,()=>{video.currentTime=timestamp;});
        signal.throwIfAborted();
        foundFace=render(video,look,timestamp*1000)||foundFace;
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer;
        worker.postMessage({pixels},[pixels]);
      }catch(error){finish(error);}
    };
    try{
      signal.throwIfAborted();
      worker.postMessage({type:'start',width:canvas.width,height:canvas.height,count,seconds:1,frameRate:framesPerSecond});
    }catch(error){finish(error);}
  });
}

async function muxOriginalAudio(input,encoded,signal){
  const audio=await input.getPrimaryAudioTrack();
  if(!audio)return encoded;
  const filtered=new Input({formats:[MP4],source:new BufferSource(encoded)});
  const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
  try{
    const video=await filtered.getPrimaryVideoTrack();
    const original=await input.getPrimaryVideoTrack();
    const [codec,first,videoConfig,audioConfig]=await Promise.all([
      audio.getCodec(),original.getFirstTimestamp(),video.getDecoderConfig(),audio.getDecoderConfig(),
    ]);
    if(!codec||!audioConfig)throw Error('المتصفح لا يدعم حفظ الفلتر مع صوت هذا الفيديو');
    const pictures=new EncodedVideoPacketSource('avc'),sound=new EncodedAudioPacketSource(codec);
    output.addVideoTrack(pictures);output.addAudioTrack(sound);
    await output.start();
    async function copy(track,target,decoderConfig,offset){
      for await(const packet of new EncodedPacketSink(track).packets()){
        signal.throwIfAborted();
        await target.add(packet.clone({timestamp:packet.timestamp-offset}),{decoderConfig});
      }
      target.close();
    }
    await Promise.all([copy(video,pictures,videoConfig,0),copy(audio,sound,audioConfig,first)]);
    await output.finalize();
    return output.target.buffer;
  }catch(error){
    if(output.state==='started')await output.cancel().catch(()=>{});
    throw error;
  }finally{filtered.dispose();}
}

export async function exportPortableShortLook(file,look,signal,detector,input){
  const uri=URL.createObjectURL(file);
  const video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='auto';
  try{
    await waitForMedia(video,'loadedmetadata',signal,()=>{video.src=uri;video.load();});
    if(!(video.duration>0&&video.duration<=maxShortSeconds)||!video.videoWidth||!video.videoHeight)throw Error(errorMessage);
    const encoded=await encodeVideo(video,look,signal,detector);
    const buffer=await muxOriginalAudio(input,encoded,signal);
    return new File([buffer],file.name,{type:'video/mp4'});
  }finally{
    video.removeAttribute('src');video.load();URL.revokeObjectURL(uri);
  }
}

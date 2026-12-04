import {BlobSource,BufferTarget,Conversion,Input,MP4,WEBM,Mp4OutputFormat,Output} from 'mediabunny';
import {createLookRenderer,faceLook} from './camera-look.mjs';
import {checkShortVideo} from './short-upload-limits.mjs';
import {exportPortableShortLook} from './short-look-portable.mjs';
import {prepareHairPhoto} from './camera-hair.mjs';

export async function exportShortLook(file,look,signal,detector){
  const input=new Input({formats:[MP4,WEBM],source:new BlobSource(file)});
  let conversion;
  const cancel=()=>{void conversion?.cancel().catch(()=>{});};
  signal.addEventListener('abort',cancel,{once:true});
  try{
    const source=await input.getPrimaryVideoTrack();
    if(!source)throw Error('المتصفح لا يدعم حفظ الفلتر على هذا الفيديو');
    const native=typeof VideoEncoder==='function'&&typeof VideoDecoder==='function'
      &&(await VideoEncoder.isConfigSupported({codec:'avc1.42001f',width:720,height:1280,bitrate:1800000,framerate:30}).catch(()=>null))?.supported
      &&await source.canDecode();
    if(faceLook(look.id)&&!detector)throw Error('تعذّرت معاينة الفلتر');
    await prepareHairPhoto(look.id);
    signal.throwIfAborted();
    if(!native){
      const result=await exportPortableShortLook(file,look,signal,detector,input);
      const problem=await checkShortVideo(result);
      if(problem)throw Error(problem.error);
      return result;
    }
    const [width,height]=await Promise.all([source.getDisplayWidth(),source.getDisplayHeight()]);
    const scale=Math.min(1,1280/Math.max(width,height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(2,Math.floor(width*scale/2)*2);
    canvas.height=Math.max(2,Math.floor(height*scale/2)*2);
    signal.throwIfAborted();
    const render=createLookRenderer(canvas,detector);
    let foundFace=false;
    const target=new BufferTarget(),output=new Output({target,format:new Mp4OutputFormat({fastStart:'in-memory'})});
    conversion=await Conversion.init({input,output,tracks:'primary',showWarnings:false,video:{
      codec:'avc',bitrate:1800000,frameRate:30,allowTransformationMetadata:false,
      processedWidth:canvas.width,processedHeight:canvas.height,
      process(sample){
        signal.throwIfAborted();
        foundFace=render(sample,look,sample.timestamp*1000)||foundFace;
        return canvas;
      },
    }});
    if(!conversion.isValid||!conversion.utilizedTracks.includes(source)||conversion.discardedTracks.some(({track})=>track.type==='audio'))
      throw Error('المتصفح لا يدعم حفظ الفلتر مع صوت هذا الفيديو');
    signal.throwIfAborted();
    await conversion.execute();
    signal.throwIfAborted();
    if(detector&&!foundFace)throw Error('لم يظهر وجه يمكن تطبيق الفلتر عليه');
    const result=new File([target.buffer],file.name,{type:'video/mp4'});
    const problem=await checkShortVideo(result);
    if(problem)throw Error(problem.error);
    return result;
  }finally{
    signal.removeEventListener('abort',cancel);
    if(conversion?.state==='executing')await conversion.cancel().catch(()=>{});
    input.dispose();
  }
}

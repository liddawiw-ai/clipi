import {checkShortVideo,maxShortSeconds} from './short-upload-limits.mjs';

import {changedLook,faceLook,getFaceDetector,renderLookImage} from './camera-look.mjs';
import {drawPhotoCaption} from './photo-caption.mjs';

export const photoSeconds=3;
export const maxPhotos=Math.floor(maxShortSeconds/photoSeconds);
export function makePhotoVideo(photos,signal,progress){
  const width=720,height=1280;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('تعذّر تجهيز الصور');
  return new Promise((resolve,reject)=>{
    const worker=new Worker('/photo-encoder-v1.js');
    function finish(){
      worker.terminate();
      signal.removeEventListener('abort',abort);
    }
    function abort(){finish();reject(new DOMException('Cancelled','AbortError'))}
    function fail(error){finish();reject(error)}
    if(signal.aborted){abort();return}
    signal.addEventListener('abort',abort,{once:true});
    worker.onerror=()=>fail(Error('تعذّر تجهيز الصور'));
    worker.onmessage=async({data})=>{
      try{
        if(data.error)throw Error('تعذّر تجهيز الصور');
        if(data.output){
          const file=new File([data.output],'clipi-photos.mp4',{type:'video/mp4'});
          const issue=await checkShortVideo(file);
          if(issue)throw Error(issue.error);
          if(signal.aborted)return;
          finish();resolve(file);return;
        }
        const image=new Image();
        image.src=photos[data.index].url;
        try{await image.decode()}catch{throw Error('تعذّرت قراءة الصورة')}
        if(signal.aborted)return;
        const look=photos[data.index].look;
        const detector=changedLook(look)&&faceLook(look.id)?await getFaceDetector(look.id):null;
        if(signal.aborted)return;
        const rendered=changedLook(look)?renderLookImage(image,look,detector):image;
        const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight);
        const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
        ctx.fillStyle='#f5f6f3';ctx.fillRect(0,0,width,height);
        ctx.drawImage(rendered,(width-w)/2,(height-h)/2,w,h);
        drawPhotoCaption(ctx,photos[data.index].caption,width,height);
        const pixels=ctx.getImageData(0,0,width,height).data.buffer;
        progress(data.index);
        worker.postMessage({pixels},[pixels]);
      }catch(error){fail(error)}
    };
    worker.postMessage({type:'start',count:photos.length,seconds:photoSeconds,width,height});
  });
}

export async function exportPhotoAlbum(photos,signal,progress){
  const width=720,height=1280;
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('تعذّر تجهيز الصور');
  const images=[];
  for(const photo of photos){
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    const image=new Image();
    image.src=photo.url;
    try{await image.decode();}catch{throw Error('تعذّرت قراءة الصورة');}
    const look=photo.look;
    const detector=changedLook(look)&&faceLook(look.id)?await getFaceDetector(look.id):null;
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    const rendered=changedLook(look)?renderLookImage(image,look,detector):image;
    const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight);
    const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
    ctx.fillStyle='#f5f6f3';
    ctx.fillRect(0,0,width,height);
    ctx.drawImage(rendered,(width-w)/2,(height-h)/2,w,h);
    drawPhotoCaption(ctx,photo.caption,width,height);
    let data=canvas.toDataURL('image/jpeg',.88).split(',')[1];
    if(data.length>800000)data=canvas.toDataURL('image/jpeg',.65).split(',')[1];
    if(data.length>800000)throw Error('حجم الصور أكبر من الحد المسموح');
    images.push(data);
    progress(images.length-1);
  }
  return images;
}

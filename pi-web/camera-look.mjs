import {createFaceEffects,faceLook,isMakeupLook} from './face-filter-effects.mjs';
import {isHairLook,prepareHairPhoto} from './camera-hair.mjs';
import {stabilizeFaceLandmarks} from './face-landmark-tracking.mjs';
export {faceLook};
export const naturalLook = {id:'none', intensity:.75, light:0};
export const changedLook = look => !!look && (look.id!=='none' || look.light!==0);
let detection;

export async function getFaceDetector(lookId) {
  detection ??= (async () => {
    const {FaceLandmarker,FilesetResolver} = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks('/clipi-filters/v1');
    return FaceLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:'/clipi-filters/v1/face_landmarker.task',delegate:'CPU'},
      runningMode:'IMAGE',
      numFaces:1,
    });
  })().catch(error=>{
    console.warn('Face tracking is unavailable; continuing without facial detection:',error.message);
    return null;
  });
  const [detector]=await Promise.all([detection,prepareHairPhoto(lookId)]);
  return detector;
}

export function supportedLookCanvas() {
  const context = document.createElement('canvas').getContext('2d');
  return !!context;
}

const size = (source,w,h)=>[source.videoWidth||source.naturalWidth||source.displayWidth||source.width||w,source.videoHeight||source.naturalHeight||source.displayHeight||source.height||h];
export function createLookRenderer(canvas, detector) {
  const context = canvas.getContext('2d',{willReadFrequently:!('filter' in CanvasRenderingContext2D.prototype)});
  const nativeFilter=typeof context.filter==='string';
  const renderFace=detector?createFaceEffects():null;
  const tracking = document.createElement('canvas');
  const tracker = tracking.getContext('2d');
  const stabilize=stabilizeFaceLandmarks();
  let points, last = -Infinity;
  return (source,look,time=performance.now())=>{
    const w=canvas.width,h=canvas.height;
    const [sw,sh]=size(source,w,h);
    const draw=(ctx,x,y,width,height)=>typeof source.draw==='function'
      ? source.draw(ctx,x,y,width,height)
      : ctx.drawImage(source,x,y,width,height);
    const preciseTracking=isHairLook(look.id)||look.id==='mustache'||isMakeupLook(look.id);
    if(detector && faceLook(look.id) && (time<last || time-last>=(preciseTracking?24:66))) {
      const scale=Math.min(1,360/Math.max(sw,sh));
      const tw=Math.max(1,Math.round(sw*scale)),th=Math.max(1,Math.round(sh*scale));
      if(tracking.width!==tw||tracking.height!==th){tracking.width=tw;tracking.height=th;}
      draw(tracker,0,0,tw,th);
      const next=detector.detect(tracking).faceLandmarks[0];
      points=preciseTracking?stabilize(next,time):next;
      last=time;
    }
    const amount=look.intensity;
    const warm=look.id==='warm'?amount:0;
    const cinema=look.id==='cinema'?amount:0;
    const studio=look.id==='studio'?amount:0;
    const mono=look.id==='mono'?amount:0;
    const brightness=1+look.light+.18*studio-.05*cinema;
    const contrast=1+.26*cinema,saturation=1-.22*cinema-mono;
    const color=warm?' sepia('+(.32*warm)+') saturate('+(1+.24*warm)+')':
      cinema||mono?' contrast('+contrast+') saturate('+saturation+')':'';
    const filter='brightness('+brightness+')'+color;
    context.save();
    if(nativeFilter)context.filter=filter;
    draw(context,0,0,w,h);
    context.restore();
    if(!nativeFilter&&(brightness!==1||warm||cinema||mono)){
      const frame=context.getImageData(0,0,w,h),pixels=frame.data;
      const mid=128*(1-contrast);
      for(let i=0;i<pixels.length;i+=4){
        const red=pixels[i]*brightness,green=pixels[i+1]*brightness,blue=pixels[i+2]*brightness;
        const chroma=(.213*red+.715*green+.072*blue)*(1-saturation);
        pixels[i]=(chroma+red*saturation)*contrast+mid+28*warm;
        pixels[i+1]=(chroma+green*saturation)*contrast+mid+8*warm;
        pixels[i+2]=(chroma+blue*saturation)*contrast+mid-15*warm;
      }
      context.putImageData(frame,0,0);
    }
    if(studio||cinema){
      const light=context.createRadialGradient(w*.49,h*.38,0,w*.49,h*.38,Math.hypot(w,h)*.52);
      light.addColorStop(0,studio?'rgba(255,245,226,'+(.15*studio)+')':'transparent');
      light.addColorStop(1,studio?'transparent':'rgba(9,21,37,'+(.42*cinema)+')');
      context.fillStyle=light;
      context.fillRect(0,0,w,h);
    }
    return renderFace?.(context,canvas,points,look)??false;
  };
}

export function renderLookImage(image,look,detector){
  const canvas=document.createElement('canvas');
  const [width,height]=size(image);
  const scale=Math.min(1,1440/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));
  canvas.height=Math.max(1,Math.round(height*scale));
  createLookRenderer(canvas,detector)(image,look);
  return canvas;
}

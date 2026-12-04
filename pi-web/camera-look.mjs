export const naturalLook = {id:'none', intensity:.75, light:0};
export const looks = [
  ['none','بدون فلتر'],['studio','إضاءة الاستوديو'],['makeup','مكياج ناعم'],
  ['soft','تنعيم البشرة'],['cinema','ألوان سينمائية'],['warm','ألوان دافئة'],
];
export const faceLook = id => id==='soft'||id==='makeup';
export const changedLook = look => !!look && (look.id!=='none' || look.light!==0);
let detection;

export async function getFaceDetector() {
  detection ??= (async () => {
    const {FaceLandmarker,FilesetResolver} = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks('/clipi-filters/v1');
    return FaceLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:'/clipi-filters/v1/face_landmarker.task',delegate:'CPU'},
      runningMode:'IMAGE',
      numFaces:1,
    });
  })().catch(error=>{detection=undefined;throw error;});
  return detection;
}

export function supportedLookCanvas() {
  const context = document.createElement('canvas').getContext('2d');
  return !!context;
}

const lips = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const size = (source,w,h)=>[source.videoWidth||source.naturalWidth||source.displayWidth||source.width||w,source.videoHeight||source.naturalHeight||source.displayHeight||source.height||h];
export function createLookRenderer(canvas, detector) {
  const context = canvas.getContext('2d',{willReadFrequently:!('filter' in CanvasRenderingContext2D.prototype)});
  const nativeFilter=typeof context.filter==='string';
  const soften=nativeFilter?null:document.createElement('canvas');
  const tracking = document.createElement('canvas');
  const tracker = tracking.getContext('2d');
  let points, last = -Infinity;
  return (source,look,time=performance.now())=>{
    const w=canvas.width,h=canvas.height;
    const [sw,sh]=size(source,w,h);
    const draw=(ctx,x,y,width,height)=>typeof source.draw==='function'
      ? source.draw(ctx,x,y,width,height)
      : ctx.drawImage(source,x,y,width,height);
    if(detector && faceLook(look.id) && (time<last || time-last>=66)) {
      const scale=Math.min(1,360/Math.max(sw,sh));
      const tw=Math.max(1,Math.round(sw*scale)),th=Math.max(1,Math.round(sh*scale));
      if(tracking.width!==tw||tracking.height!==th){tracking.width=tw;tracking.height=th;}
      draw(tracker,0,0,tw,th);
      const next=detector.detect(tracking).faceLandmarks[0];
      points=next;
      last=time;
    }
    const amount=look.intensity;
    const warm=look.id==='warm'?amount:0;
    const cinema=look.id==='cinema'?amount:0;
    const studio=look.id==='studio'?amount:0;
    const brightness=1+look.light+.18*studio-.05*cinema;
    const contrast=1+.26*cinema,saturation=1-.22*cinema;
    const color=warm?' sepia('+(.32*warm)+') saturate('+(1+.24*warm)+')':
      cinema?' contrast('+contrast+') saturate('+saturation+')':'';
    const filter='brightness('+brightness+')'+color;
    context.save();
    if(nativeFilter)context.filter=filter;
    draw(context,0,0,w,h);
    context.restore();
    if(!nativeFilter&&(brightness!==1||warm||cinema)){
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
    if (!faceLook(look.id) || !points?.[454]) return false;
    const at = id => ({x:points[id].x*w,y:points[id].y*h});
    const left=at(234),right=at(454),top=at(10),bottom=at(152);
    const span=Math.hypot(right.x-left.x,right.y-left.y);
    const tilt=Math.atan2(right.y-left.y,right.x-left.x);
    if(span<2)return false;
    if(look.id==='soft'){
      context.save();
      context.beginPath();
      context.ellipse((top.x+bottom.x)/2,(top.y+bottom.y)/2,span*.43,Math.hypot(bottom.x-top.x,bottom.y-top.y)*.43,tilt,0,2*Math.PI);
      context.clip();
      context.globalAlpha=.55*amount;
      if(nativeFilter){
        context.filter=filter+` blur(${Math.max(1,span*.014)}px)`;
        draw(context,0,0,w,h);
      }else{
        soften.width=Math.max(1,Math.round(w/8));soften.height=Math.max(1,Math.round(h/8));
        soften.getContext('2d').drawImage(canvas,0,0,soften.width,soften.height);
        context.drawImage(soften,0,0,w,h);
      }
      context.restore();
    }else if(look.id==='makeup'){
      context.save();
      for(const id of [205,425]){
        const cheek=at(id),radius=span*.16;
        const blush=context.createRadialGradient(cheek.x,cheek.y,0,cheek.x,cheek.y,radius);
        blush.addColorStop(0,'rgba(217,83,114,'+(.37*amount)+')');blush.addColorStop(1,'transparent');
        context.fillStyle=blush;context.fillRect(cheek.x-radius,cheek.y-radius,radius*2,radius*2);
      }
      context.fillStyle='#b83859';
      context.globalAlpha=.66*amount;
      context.beginPath();
      for(const [index,id] of lips.entries()){
        const p=at(id);
        index===0?context.moveTo(p.x,p.y):context.lineTo(p.x,p.y);
      }
      context.closePath();context.fill();context.restore();
    }
    return true;
  };
}

const swatches={
  none:['#a3a7b3','#242630'],studio:['#fff2c7','#9d5f37'],makeup:['#efb1b5','#771b43'],
  soft:['#f3dbcf','#9d6c83'],cinema:['#8da2a5','#172537'],warm:['#ffe0a3','#aa4f2a'],
};

export function drawLookThumbnail(canvas,id){
  const g=canvas.getContext('2d');
  const [highlight,shadow]=swatches[id];
  const gradient=g.createRadialGradient(23,18,1,33,35,45);
  gradient.addColorStop(0,highlight);gradient.addColorStop(1,shadow);
  g.fillStyle=gradient;g.fillRect(0,0,64,64);
  g.strokeStyle='#fff8ee';g.fillStyle='#fff8ee';g.lineWidth=2;
  if(id==='makeup'){
    g.beginPath();g.moveTo(17,33);
    g.bezierCurveTo(26,28,24,23,32,28);g.bezierCurveTo(40,23,38,28,47,33);
    g.bezierCurveTo(39,42,25,42,17,33);g.fill();
    g.strokeStyle=shadow;g.beginPath();g.moveTo(20,33);g.quadraticCurveTo(32,36,44,33);g.stroke();
  }else if(id==='cinema'){
    g.strokeRect(16,22,32,20);
    g.beginPath();g.moveTo(16,28);g.lineTo(48,28);g.moveTo(16,36);g.lineTo(48,36);g.stroke();
  }else{
    g.beginPath();g.arc(32,32,id==='none'?13:9,0,2*Math.PI);g.stroke();
    if(id!=='none'){
      for(let ray=0;ray<8;ray++){
        const angle=ray*Math.PI/4,x=Math.cos(angle),y=Math.sin(angle);
        g.beginPath();g.moveTo(32+x*14,32+y*14);g.lineTo(32+x*19,32+y*19);g.stroke();
      }
    }
  }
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

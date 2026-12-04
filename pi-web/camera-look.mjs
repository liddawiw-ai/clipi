export const naturalLook = {id:'none', intensity:.75, light:0};
export const looks = [
  ['none','بدون فلتر'],['warm','ألوان دافئة'],['soft','تنعيم البشرة'],
  ['makeup','مكياج خفيف'],['rabbit','أذنا أرنب'],['dog','خشم كلب'],
];
export const faceLook = id => ['soft','makeup','rabbit','dog'].includes(id);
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
    const color=look.id==='warm'?` sepia(${.32*amount}) saturate(${1+.24*amount})`:'';
    const filter=`brightness(${1+look.light})${color}`;
    context.save();
    if(nativeFilter)context.filter=filter;
    draw(context,0,0,w,h);
    context.restore();
    if(!nativeFilter&&(look.light||look.id==='warm')){
      const frame=context.getImageData(0,0,w,h),pixels=frame.data;
      const warmth=look.id==='warm'?amount:0,brightness=1+look.light;
      for(let i=0;i<pixels.length;i+=4){
        pixels[i]=pixels[i]*brightness+28*warmth;
        pixels[i+1]=pixels[i+1]*brightness+8*warmth;
        pixels[i+2]=pixels[i+2]*brightness-15*warmth;
      }
      context.putImageData(frame,0,0);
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
      context.fillStyle='#d23763';
      context.globalAlpha=.65*amount;
      context.beginPath();
      for(const [index,id] of lips.entries()){
        const p=at(id);
        index===0?context.moveTo(p.x,p.y):context.lineTo(p.x,p.y);
      }
      context.closePath();context.fill();context.restore();
    }else{
      const anchor=look.id==='dog'?at(1):top;
      drawPet(context,look.id,anchor.x,anchor.y,span,tilt,amount);
    }
    return true;
  };
}

export function drawPet(context,id,x,y,span,tilt,opacity=1){
  const oval=(cx,cy,rx,ry,color,angle=0)=>{
    context.beginPath();
    context.ellipse(cx,cy,rx,ry,angle,0,2*Math.PI);
    context.fillStyle=color;
    context.fill();
  };
  context.save();
  context.translate(x,y);
  context.rotate(tilt);
  context.scale(span,span);
  context.globalAlpha=opacity;
  if(id==='rabbit'){
    for(const side of [-1,1]){
      oval(.24*side,-.25,.115,.39,'#f8e9f6',side*.23);
      oval(.24*side,-.25,.057,.28,'#ee8cab',side*.23);
    }
  }
  if(id==='dog'){
    oval(-.095,.065,.142,.105,'#d6a478');
    oval(.095,.065,.142,.105,'#d6a478');
    oval(0,.012,.115,.075,'#372938');
    oval(-.031,-.013,.032,.013,'#846779',-.18);
    for(const side of [-1,1])for(const i of [0,1,2])oval(side*(.115+i*.027),.05+(i%2)*.04,.009,.01,'#896045');
  }
  context.restore();
}

export function drawLookThumbnail(canvas,id) {
  const g=canvas.getContext('2d');
  g.clearRect(0,0,64,64);
  const palettes={none:'#48577d',warm:'#d58d5b',soft:'#a887b8',makeup:'#a25481',rabbit:'#644b8f',dog:'#4a7982'};
  g.fillStyle=palettes[id];g.fillRect(0,0,64,64);
  g.fillStyle=id==='warm'?'#f4b376':'#edbcaa';
  g.beginPath();g.ellipse(32,37,15,19,0,0,2*Math.PI);g.fill();
  g.fillStyle='#50333b';
  for(const x of [26,38]){g.beginPath();g.arc(x,35,2.2,0,2*Math.PI);g.fill();}
  g.strokeStyle=id==='makeup'?'#b32154':'#865457';g.lineWidth=id==='makeup'?4:2;
  g.beginPath();g.arc(32,42,5,.1,Math.PI-.1);g.stroke();
  if(id==='soft'){
    g.fillStyle='#fff6f8';
    for(const [x,y,r] of [[15,20,2],[47,15,3],[51,37,2]]){
      g.beginPath();g.moveTo(x,y-r*2);g.lineTo(x+r,y);g.lineTo(x,y+r*2);g.lineTo(x-r,y);g.fill();
    }
  }
  if(id==='rabbit')drawPet(g,id,32,21,27,0);
  if(id==='dog')drawPet(g,id,32,39,31,0);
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

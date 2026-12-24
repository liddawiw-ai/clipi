import {astronautMatteFrames,astronautFramesPerSecond,astronautMatteWidth,astronautMatteHeight,astronautMatteColumns} from '../astronaut-media.mjs';
// The frame index follows the actual native video clock, not a guessed timer.
export function astronautMatteFrame(mediaTime){
  return Math.min(astronautMatteFrames-1,Math.max(0,Math.floor((Number.isFinite(mediaTime)?mediaTime:0)*astronautFramesPerSecond+1e-6)));
}
export function astronautFrameRect(mediaTime){
  const index=astronautMatteFrame(mediaTime);
  return {x:(index%astronautMatteColumns)*astronautMatteWidth,y:Math.floor(index/astronautMatteColumns)*astronautMatteHeight,width:astronautMatteWidth,height:astronautMatteHeight};
}
// A localized mask authored for each existing frame. Dark spacecraft surfaces
// remain opaque. No global luminance filter and no audio graph on the native MP4.
export function createAstronautRoomMatteRenderer(canvas,source,{onReady=()=>{},onError=()=>{}}={}){
  const context=canvas.getContext('2d');
  if(!context){queueMicrotask(onError);return null}
  const image=new Image();let ready=false,stopped=false,raf=0,rvfc=0,activeVideo=null;
  const timeout=setTimeout(fail,8000);
  function fail(){if(stopped)return;stop();onError();}
  function cancelFrame(){
    cancelAnimationFrame(raf);if(rvfc)activeVideo?.cancelVideoFrameCallback?.(rvfc);rvfc=0;
  }
  function draw(video,time){
    if(!ready||stopped||!video.videoWidth||!video.videoHeight||video.readyState<2)return;
    const width=540,height=Math.round(width*video.videoHeight/video.videoWidth);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const m=astronautFrameRect(time);
    try{
      context.globalCompositeOperation='source-over';context.clearRect(0,0,width,height);context.drawImage(video,0,0,width,height);
      context.globalCompositeOperation='destination-in';
      context.drawImage(image,m.x,m.y,m.width,m.height,0,0,width,height);
      context.globalCompositeOperation='source-over';
      canvas.dataset.mediaTime=String(time);
    }catch{fail();}
  }
  function schedule(video){
    if(stopped)return;
    if(typeof video.requestVideoFrameCallback==='function')rvfc=video.requestVideoFrameCallback((_now,metadata)=>{
      rvfc=0;draw(video,metadata.mediaTime);schedule(video);
    });
    else raf=requestAnimationFrame(()=>{draw(video,video.currentTime);schedule(video)});
  }
  image.onload=()=>{
    if(stopped)return;
    clearTimeout(timeout);
    if(image.naturalWidth!==astronautMatteColumns*astronautMatteWidth||
       image.naturalHeight!==Math.ceil(astronautMatteFrames/astronautMatteColumns)*astronautMatteHeight)return fail();
    ready=true;onReady();
    if(activeVideo){draw(activeVideo,activeVideo.currentTime);schedule(activeVideo);}
  };
  image.onerror=fail;image.src=source;
  function animate(video){activeVideo=video;if(ready){cancelFrame();draw(video,video.currentTime);schedule(video);}}
  function stop(){
    stopped=true;clearTimeout(timeout);cancelFrame();image.onload=null;image.onerror=null;
    context.clearRect(0,0,canvas.width,canvas.height);
  }
  return {animate,stop};
}

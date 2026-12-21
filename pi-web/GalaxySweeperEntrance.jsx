import React,{useEffect,useRef} from 'react';
import './galaxy-sweeper-entrance.css';

export const galaxySweeperId='276d8637-a061-4a16-93cf-7dd037ac6c5d';

const maxPixels=600;
const duration=7200;
const blackFloor=13;
const opaqueAt=55;

// Recover soft edges and engine glow from the existing black-matted footage.
export function removeBlackMatte(pixels){
  for(let offset=0;offset<pixels.length;offset+=4){
    const peak=Math.max(pixels[offset],pixels[offset+1],pixels[offset+2]);
    if(peak<=blackFloor){pixels[offset+3]=0;continue;}
    if(peak>=opaqueAt||pixels[offset+3]!==255)continue;
    const alpha=(peak-blackFloor)/(opaqueAt-blackFloor);
    for(let channel=0;channel<3;channel++){
      const value=pixels[offset+channel];
      pixels[offset+channel]=Math.max(0,value-blackFloor*(1-alpha))/alpha;
    }
    pixels[offset+3]=255*alpha;
  }
}

export default function GalaxySweeperEntrance({media,muted,onDone}){
  const canvasRef=useRef(null),videoRef=useRef(null),soundRef=useRef(null),done=useRef(onDone);
  done.current=onDone;
  useEffect(()=>{
    const canvas=canvasRef.current,video=videoRef.current;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context){done.current();return;}
    let active=true,raf=0,lastTime=-1,started=false,showingImage=false,animationTimer;
    let poster;
    const finish=()=>{
      if(!active)return;
      active=false;
      done.current();
    };
    const loadingTimer=setTimeout(showPoster,4000);
    const startAnimation=()=>{
      if(started)return;
      started=true;
      clearTimeout(loadingTimer);
      canvas.dataset.ready='true';
      if(soundRef.current&&!soundRef.current.muted)void soundRef.current.play().catch(()=>{});
      animationTimer=setTimeout(finish,duration);
    };
    function draw(source,width,height,crop){
      const top=Math.round(height*crop);
      const sourceHeight=height-2*top;
      const scale=Math.min(1,maxPixels/Math.max(width,sourceHeight));
      const targetWidth=Math.max(1,Math.round(width*scale));
      const targetHeight=Math.max(1,Math.round(sourceHeight*scale));
      if(canvas.width!==targetWidth||canvas.height!==targetHeight){
        canvas.width=targetWidth;
        canvas.height=targetHeight;
      }
      context.clearRect(0,0,targetWidth,targetHeight);
      context.drawImage(source,0,top,width,sourceHeight,0,0,targetWidth,targetHeight);
      const frame=context.getImageData(0,0,targetWidth,targetHeight);
      removeBlackMatte(frame.data);
      context.putImageData(frame,0,0);
      startAnimation();
    }
    function showPoster(){
      if(!active||showingImage)return;
      showingImage=true;
      video?.pause();
      if(!media.image){finish();return;}
      poster=new Image();
      poster.onload=()=>{
        if(!active)return;
        try{draw(poster,poster.naturalWidth,poster.naturalHeight,0);}
        catch{finish();}
      };
      poster.onerror=finish;
      poster.src=media.image;
    }
    function render(){
      if(!active||showingImage)return;
      if(video.readyState>=2&&video.videoWidth&&video.currentTime-lastTime>=1/30){
        lastTime=video.currentTime;
        try{draw(video,video.videoWidth,video.videoHeight,.10);}
        catch{showPoster();return;}
      }
      raf=requestAnimationFrame(render);
    }
    function play(){
      video.playbackRate=1.24;
      void video.play().catch(async()=>{
        if(!active)return;
        video.muted=true;
        try{await video.play();}catch{showPoster();}
      });
    }
    if(video){
      video.addEventListener('canplay',play,{once:true});
      video.addEventListener('error',showPoster);
      if(video.readyState>=2)play();
      raf=requestAnimationFrame(render);
    }else showPoster();
    return()=>{
      active=false;
      cancelAnimationFrame(raf);
      clearTimeout(loadingTimer);
      clearTimeout(animationTimer);
      video?.removeEventListener('canplay',play);
      video?.removeEventListener('error',showPoster);
      video?.pause();
      soundRef.current?.pause();
      if(poster){poster.onload=null;poster.onerror=null;}
    };
  },[media.video,media.image,media.audio]);
  return <div className="clipi-galaxy-entrance" aria-hidden="true">
    <canvas ref={canvasRef} className="clipi-galaxy-ship" data-testid="galaxy-sweeper-canvas"/>
    {media.video&&<video ref={videoRef} src={media.video} preload="auto" muted={muted||Boolean(media.audio)} playsInline className="clipi-galaxy-video"/>}
    {media.audio&&<audio ref={soundRef} src={media.audio} preload="auto" muted={muted}/>}
  </div>;
}

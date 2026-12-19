import React,{useEffect,useRef,useState} from 'react';
import {ui} from './interface-language.mjs';
import {playVideoEffectSound} from './uploaded-gift-playback.mjs';

export function isUploadedGiftVideo(gift){
  const media=gift?.[7];
  return media?.mime==='video/mp4'&&media.path?.startsWith('/custom-gift-media/');
}

function playDirectGiftSound(video,onBlocked){
  let muted=true,attempt=0;
  function play(){
    const current=++attempt;
    video.muted=muted;
    if(muted){onBlocked(false);return;}
    video.volume=1;
    void video.play().then(()=>{
      if(current===attempt)onBlocked(false);
    }).catch(()=>{
      if(current!==attempt)return;
      video.muted=true;
      onBlocked(true);
      void video.play().catch(()=>{});
    });
  }
  return {
    setMuted(value){muted=value;play();},
    retry:play,
    dispose(){attempt++;},
  };
}

function hasHorseFrame(video){
  if(video.videoWidth!==512||video.videoHeight!==910)return false;
  try{
    const sample=document.createElement('canvas');
    sample.width=128;sample.height=228;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(video,0,0,128,228);
    const {data}=ctx.getImageData(0,0,128,228);
    const brightness=y=>{
      let total=0;
      for(let x=24;x<104;x++){
        const pixel=4*(y*128+x);
        total+=.2126*data[pixel]+.7152*data[pixel+1]+.0722*data[pixel+2];
      }
      return total/80;
    };
    const gold=Math.max(brightness(35),brightness(36),brightness(37));
    return brightness(17)<46&&brightness(207)<46&&gold>85&&brightness(68)>65;
  }catch{return false;}
}

const horseWindow={position:'absolute',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
  width:'min(100%,56.264cqh)',aspectRatio:'512 / 910',overflow:'hidden'};
const horsePicture={position:'absolute',width:'166.234%',height:'166.667%',left:'-33.117%',top:'-33.333%',objectFit:'fill'};

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const large=isUploadedGiftVideo(gift);
  const directSound=large&&gift[1]?.normalize('NFC').trim()==='دخول الفارس';
  const videoRef=useRef(null),sound=useRef(null),done=useRef(onDone),ended=useRef(false);
  const [blocked,setBlocked]=useState(false);
  const [framedHorse,setFramedHorse]=useState(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie]);
  useEffect(()=>{
    if(!movie||!videoRef.current)return;
    const playback=directSound?playDirectGiftSound(videoRef.current,setBlocked):playVideoEffectSound(videoRef.current,setBlocked);
    sound.current=playback;
    return ()=>{playback.dispose();sound.current=null;};
  },[movie,path,directSound]);
  useEffect(()=>sound.current?.setMuted(muted),[movie,path,directSound,muted]);
  const crop=directSound&&framedHorse;
  function detectFrame(event){
    if(directSound&&!framedHorse&&hasHorseFrame(event.currentTarget))setFramedHorse(true);
  }
  const art={width:'100%',height:'100%',objectFit:'contain'};
  return <><div style={{position:'absolute',inset:large?'7% 12.5% 18%':gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'flex',containerType:directSound?'size':undefined}}>
    {movie?<div style={crop?horseWindow:{position:'absolute',inset:0}}>
      <video ref={videoRef} src={endpoint+path} aria-hidden="true" autoPlay muted={directSound?muted:true} playsInline preload="auto"
        style={crop?horsePicture:art} onEnded={finish} onError={finish} onLoadedData={detectFrame} onPlaying={detectFrame}
        onCanPlay={directSound?undefined:event=>{const video=event.currentTarget;video.play().catch(()=>{if(!video.muted){video.muted=true;video.play().catch(finish);}else finish();});}}/>
    </div>:
      <img aria-hidden="true" alt="" src={endpoint+path} style={art} onError={finish}/>}
    </div>
    {movie&&blocked&&!muted&&<button type="button" onClick={()=>sound.current?.retry()}
      style={{position:"absolute",zIndex:99,bottom:large?"calc(18% + 8px)":8,left:"50%",transform:"translateX(-50%)",pointerEvents:"auto",
        background:"#142d27",color:"white",font:"inherit",border:0,borderRadius:8,padding:"8px 12px",whiteSpace:"nowrap"}}>
      {ui("تشغيل صوت الهدية")}
    </button>}
  </>;
}

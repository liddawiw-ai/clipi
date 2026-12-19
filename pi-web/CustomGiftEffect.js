import React,{useEffect,useRef} from 'react';

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime,audio,size,seconds}=gift[7];
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,seconds?seconds*1000:movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie,seconds]);
  const art={width:'100%',height:'100%',objectFit:'contain'};
  return <div aria-hidden="true" style={{position:'absolute',inset:size==='mic'?'28% 38% 50%':size==='medium'?'24% 18%':size==='large'?'10% 8%':size==='full'||gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'grid',placeItems:'center'}}>
    {movie?<video src={endpoint+path} autoPlay muted={muted||Boolean(audio)} playsInline preload="auto" style={art} onEnded={finish} onError={finish}
      onCanPlay={event=>{const video=event.currentTarget;video.play().catch(()=>{if(!video.muted){video.muted=true;video.play().catch(finish);}else finish();});}}/>:
      <img alt="" src={endpoint+path} style={art} onError={finish}/>}

    {audio&&!muted&&<audio src={endpoint+audio} autoPlay/>}
  </div>;
}

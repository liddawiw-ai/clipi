import React,{useEffect,useRef} from 'react';

export default function CustomGiftEffect({gift,label,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie]);
  const art={width:'100%',height:'100%',objectFit:'contain'};
  return <div aria-hidden="true" style={{position:'absolute',inset:gift[4]==='فاخر'?0:'29% 19%',zIndex:95,pointerEvents:'none',
    display:'grid',placeItems:'center'}}>
    {movie?<video src={endpoint+path} autoPlay muted={muted} playsInline preload="auto" style={art} onEnded={finish} onError={finish}
      onCanPlay={event=>{const video=event.currentTarget;video.play().catch(()=>{if(!video.muted){video.muted=true;video.play().catch(finish);}else finish();});}}/>:
      <img alt="" src={endpoint+path} style={art} onError={finish}/>}
    <span dir="auto" style={{position:'absolute',bottom:'9%',maxWidth:'90%',color:'#fff',background:'#173e38',
      borderRadius:12,padding:'4px 10px',textAlign:'center',fontWeight:800}}>{label}</span>
  </div>;
}

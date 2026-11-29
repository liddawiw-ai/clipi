import './game-gallery.css';
import React,{useEffect,useRef,useState} from 'react';

const displayMs=3500;
const welcomeArt='/game-art/welcome.jpg';

export default function WelcomeScreen({onDone}) {
  const done=useRef(onDone);
  const [imageState,setImageState]=useState('loading');
  const [startProgress,setStartProgress]=useState(false);
  done.current=onDone;
  useEffect(()=>{
    if(imageState!=='loading'){
      setStartProgress(true);
      return;
    }
    // Even if the image request stalls, the branded fallback advances to home.
    const timer=setTimeout(()=>setStartProgress(true),1500);
    return ()=>clearTimeout(timer);
  },[imageState]);
  useEffect(()=>{
    if(!startProgress)return;
    const timer=setTimeout(()=>done.current(),displayMs);
    return ()=>clearTimeout(timer);
  },[startProgress]);
  return <div className="clipi-welcome" role="status" aria-label="clipi · Live & Clips"
    data-ready={imageState==='ready'} data-running={startProgress} style={{'--welcome-duration':displayMs+'ms','--welcome-art':'url('+welcomeArt+')'}}>
    {imageState!=='ready'&&<div className="clipi-welcome-brand"><strong>clipi</strong><br/>Live &amp; Clips</div>}
    {imageState!=='failed'&&<img src={welcomeArt} alt="" fetchPriority="high"
      onLoad={()=>setImageState('ready')} onError={()=>setImageState('failed')}/>}
    <div className="clipi-welcome-progress" aria-hidden="true"><span/></div>
  </div>;
}

import './game-gallery.css';
import React,{useEffect,useRef,useState} from 'react';

export default function WelcomeScreen({onDone}) {
  const done=useRef(onDone), [visible,setVisible]=useState(false), [failed,setFailed]=useState(false);
  done.current=onDone;
  useEffect(()=>{
    const timer=setTimeout(()=>done.current(), visible||failed ? 1850 : 4200);
    return ()=>clearTimeout(timer);
  },[visible,failed]);
  return <div className="clipi-welcome" role="status" aria-label="clipi · Live & Clips">
    {!visible&&<div style={{position:'absolute',color:'#fff',textAlign:'center'}}><strong style={{fontSize:48}}>clipi</strong><br/>Live &amp; Clips</div>}
    {!failed&&<img src="/game-art/welcome.jpg" alt="clipi · Live & Clips" style={{position:'relative',opacity:visible?1:0}} onLoad={()=>setVisible(true)} onError={()=>setFailed(true)}/>}
  </div>;
}

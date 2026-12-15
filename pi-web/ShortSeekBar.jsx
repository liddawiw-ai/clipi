import React,{useEffect,useRef,useState} from 'react';

function clock(seconds){
  const whole=Math.floor(seconds);
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
}

export default function ShortSeekBar({playerRef,label}){
  const [timeline,setTimeline]=useState({duration:0,position:0});
  const [preview,setPreview]=useState(null);
  const dragging=useRef(false);
  const target=useRef(null);

  useEffect(()=>{
    const video=playerRef.current;
    if(!video)return;
    function sync(){
      setTimeline({
        duration:Number.isFinite(video.duration)&&video.duration>0?video.duration:0,
        position:Number.isFinite(video.currentTime)?video.currentTime:0,
      });
    }
    const events=['loadedmetadata','durationchange','timeupdate','seeked','emptied'];
    events.forEach(name=>video.addEventListener(name,sync));
    sync();
    return ()=>events.forEach(name=>video.removeEventListener(name,sync));
  },[playerRef]);

  const {duration,position}=timeline;
  const value=Math.min(duration,preview??position);
  function seek(seconds){
    const video=playerRef.current;
    if(!video||!duration)return;
    video.currentTime=Math.max(0,Math.min(Math.max(0,duration-.05),seconds));
    setTimeline(old=>({...old,position:video.currentTime}));
  }
  function finish(){
    if(!dragging.current)return;
    dragging.current=false;
    if(target.current!==null)seek(target.current);
    target.current=null;
    setPreview(null);
  }
  function cancel(){
    dragging.current=false;
    target.current=null;
    setPreview(null);
  }

  return <div className="clipi-short-seek" dir="ltr">
    {preview!==null&&<span aria-hidden="true">{clock(value)} / {clock(duration)}</span>}
    <input type="range" min="0" max={duration||1} step=".05" value={value}
      disabled={!duration} aria-label={label} aria-valuetext={clock(value)+' / '+clock(duration)}
      style={{'--clipi-short-progress':(duration?value/duration*100:0)+'%'}}
      onPointerDown={()=>{dragging.current=true;}}
      onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={cancel} onBlur={finish}
      onChange={event=>{
        const next=Number(event.target.value);
        if(dragging.current){target.current=next;setPreview(next);}
        else seek(next);
      }}/>
  </div>;
}

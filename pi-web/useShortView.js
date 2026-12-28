import {useEffect,useRef,useState} from 'react';
const validCount=n=>Number.isSafeInteger(n)&&n>=0;
let fallbackSession;
export function guestViewSession(){
  try{
    const key='clipi-guest-view-session';
    let session=sessionStorage.getItem(key);
    if(!session){session=crypto.randomUUID();sessionStorage.setItem(key,session);}
    return session;
  }catch{return fallbackSession??=crypto.randomUUID();}
}
export function useShortView({clip,viewer,player,active,views,record}){
  const scope=useRef({}), callback=useRef(record);
  callback.current=record;
  const [count,setCount]=useState(views??null);
  useEffect(()=>{setCount(validCount(views)?views:null)},[clip,viewer]);
  useEffect(()=>{if(validCount(views))setCount(old=>Math.max(old??0,views));},[views]);
  useEffect(()=>{
    if(!active)return;
    if(scope.current.clip!==clip||scope.current.viewer!==viewer)
      scope.current={clip,viewer,id:crypto.randomUUID(),elapsed:0,done:false,busy:false};
    const s=scope.current;
    let last=null, wall=0, alive=true;
    const tick=()=>{
      const v=player.current, now=performance.now();
      if(!v||document.hidden||v.paused||v.seeking||v.readyState<2){last=null;return;}
      const position=v.currentTime;
      const delta=position-last, duration=now-wall;
      if(last!==null&&delta>0&&delta<=Math.max(.65,duration/1000*3))s.elapsed+=delta;
      last=position;wall=now;
      const threshold=Math.min(2,Number.isFinite(v.duration)&&v.duration>0?v.duration*.5:2);
      if(s.elapsed>=threshold&&!s.done&&!s.busy){
        s.busy=true;
        Promise.resolve(callback.current(s.id)).then(res=>{
          if(!res?.recorded)return;
          s.done=true;
          if(alive&&validCount(res.views))setCount(old=>Math.max(old??0,res.views));
        }).catch(()=>{}).finally(()=>{s.busy=false;});
      }
    };
    const timer=setInterval(tick,250);
    return()=>{alive=false;clearInterval(timer)};
  },[clip,viewer,active,player]);
  return count;
}

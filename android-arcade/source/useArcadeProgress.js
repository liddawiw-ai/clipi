import {useCallback,useEffect,useRef,useState} from 'react';
import {createArcadeProgressSession} from './arcade-progress.mjs';
function storage(){try{return window.localStorage}catch{return null}}
export function useArcadeProgress(uid,request,kind){
  const active=useRef(null),key=JSON.stringify([uid,kind]);
  const [state,setState]=useState({key,nextStage:1,ready:false});
  useEffect(()=>{
    const session=createArcadeProgressSession({uid,kind,request,storage:storage(),onChange:value=>setState({key,...value})});
    active.current={key,session};
    setState({key,...session.snapshot()});
    void session.sync();
    const sync=()=>{if(!document.hidden)void session.sync()};
    window.addEventListener('online',sync);
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      session.dispose();
      if(active.current?.session===session)active.current=null;
      window.removeEventListener('online',sync);
      document.removeEventListener('visibilitychange',sync);
    };
  },[uid,request,kind,key]);
  const completeStage=useCallback(stage=>active.current?.key===key?active.current.session.completeStage(stage):1,[key]);
  const current=state.key===key?state:{nextStage:1,ready:false};
  return {nextStage:current.nextStage,ready:current.ready,completeStage};
}

export default useArcadeProgress;

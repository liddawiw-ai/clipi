import {useCallback,useEffect,useRef,useState} from 'react';

export function useMicrophoneRecovery({participant,source,enabled}){
  const [ready,setReady]=useState(false);
  const repair=useRef(null);
  useEffect(()=>{
    setReady(false);
    if(!enabled)return;

    const track=participant.getTrackPublication(source)?.track;
    const input=track?.mediaStreamTrack;
    // Some native WebRTC builds do not expose an input track's mute state.
    const usable=()=>!track?.isMuted&&track?.mediaStreamTrack?.muted!==true&&
      track?.mediaStreamTrack?.readyState!=='ended';
    let active=true;
    let timer;
    let repairing=false;
    let attempted=false;

    async function recover(){
      if(!active||repairing||!track?.restartTrack||track.isMuted)return;
      attempted=true;
      repairing=true;
      try{await track.restartTrack();}
      catch{/* Keep the mic marked unavailable so the user can retry. */}
      finally{
        repairing=false;
        if(active)setReady(usable());
      }
    }

    function check(){
      clearTimeout(timer);
      const available=usable();
      setReady(available);
      if(!available&&!attempted)timer=setTimeout(()=>void recover(),800);
    }

    repair.current=recover;
    check();
    input?.addEventListener?.('mute',check);
    input?.addEventListener?.('unmute',check);
    input?.addEventListener?.('ended',check);
    return ()=>{
      active=false;
      clearTimeout(timer);
      repair.current=null;
      input?.removeEventListener?.('mute',check);
      input?.removeEventListener?.('unmute',check);
      input?.removeEventListener?.('ended',check);
    };
  },[enabled,participant,source]);
  return [enabled&&ready,useCallback(()=>repair.current?.(),[])];
}

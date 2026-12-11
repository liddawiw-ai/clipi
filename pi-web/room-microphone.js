import {useCallback,useEffect,useRef,useState} from 'react';
import {ParticipantEvent,TrackEvent} from 'livekit-client';

export function useMicrophoneRecovery({participant,source,enabled}){
  const [ready,setReady]=useState(false);
  const repair=useRef(null);
  useEffect(()=>{
    setReady(false);
    if(!enabled)return;

    let track,input;
    let active=true;
    let timer;
    let repairing=false;
    let attempted=false;
    const inputEvents=['mute','unmute','ended'];

    function usable(){
      return !!input&&!track.isMuted&&!input.muted&&input.readyState!=='ended';
    }

    async function recover(){
      if(!active||document.hidden||repairing||!track?.restartTrack||track.isMuted)return;
      attempted=true;
      repairing=true;
      try{await track.restartTrack();}
      catch{/* The microphone control can retry if the device is still unavailable. */}
      finally{
        repairing=false;
        if(active)refreshTrack();
      }
    }

    function check(){
      clearTimeout(timer);
      const available=usable();
      setReady(available);
      if(!available&&!attempted&&!repairing&&!document.hidden&&track&&!track.isMuted)
        timer=setTimeout(()=>void recover(),800);
    }

    function bindInput(next){
      if(input===next)return;
      for(const event of inputEvents){
        input?.removeEventListener(event,check);
        next?.addEventListener(event,check);
      }
      input=next;
    }

    function refreshTrack(){
      const published=participant.getTrackPublication(source)?.track;
      if(track!==published){
        track?.off(TrackEvent.Restarted,refreshTrack);
        track=published;
        track?.on(TrackEvent.Restarted,refreshTrack);
        attempted=false;
      }
      bindInput(track?.mediaStreamTrack);
      check();
    }

    function onVisibility(){
      if(!document.hidden)attempted=false;
      refreshTrack();
    }

    repair.current=recover;
    refreshTrack();
    participant.on(ParticipantEvent.LocalTrackPublished,refreshTrack)
      .on(ParticipantEvent.LocalTrackUnpublished,refreshTrack);
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('pageshow',onVisibility);
    return ()=>{
      active=false;
      clearTimeout(timer);
      repair.current=null;
      track?.off(TrackEvent.Restarted,refreshTrack);
      bindInput(null);
      participant.off(ParticipantEvent.LocalTrackPublished,refreshTrack)
        .off(ParticipantEvent.LocalTrackUnpublished,refreshTrack);
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pageshow',onVisibility);
    };
  },[enabled,participant,source]);
  return [enabled&&ready,useCallback(()=>repair.current?.(),[])];
}

import {useCallback,useRef,useState} from 'react';

// All mounted LiveKit playback sessions (primary and optional PK opponent)
// register their own browser playback status. The actual tap unlocks all
// active sessions without waiting for effects or another browser gesture.
export function useRoomSpeakerControls(){
  const [speakerMuted,setSpeakerMuted]=useState(false);
  const [speakerBlocked,setSpeakerBlocked]=useState(false);
  const playbackRooms=useRef(new Map());
  const registerPlayback=useCallback((key,control)=>{
    if(control)playbackRooms.current.set(key,control);
    else playbackRooms.current.delete(key);
    setSpeakerBlocked([...playbackRooms.current.values()].some(value=>value.blocked));
  },[]);
  const unlockSpeakers=useCallback(()=>{
    for(const control of playbackRooms.current.values())control.unlock();
  },[]);
  const speakerOff=speakerMuted||speakerBlocked;
  const toggleSpeaker=()=>{
    if(speakerOff){unlockSpeakers();setSpeakerMuted(false);}
    else setSpeakerMuted(true);
  };
  return {speakerMuted,speakerOff,registerPlayback,unlockSpeakers,toggleSpeaker};
}

import {VideoRoomPlayback} from './VideoSourceAudio';
import React,{useEffect} from 'react';
import {LiveKitRoom as BrowserRoom,RoomAudioRenderer,useAudioPlayback,VideoTrack as Video} from '@livekit/components-react';
export {useConnectionState,useLocalParticipant,useParticipants,useTracks,isTrackReference} from '@livekit/components-react';
export {ConnectionState,Track} from 'livekit-client';
export const AudioSession={startAudioSession:async()=>{},stopAudioSession:async()=>{}};

function RoomSpeaker({muted,sources}){
  const {canPlayAudio,startAudio}=useAudioPlayback();
  useEffect(()=>{
    if(canPlayAudio||muted)return;
    let pending=false;
    const resume=()=>{if(pending)return;pending=true;try{Promise.resolve(startAudio()).catch(()=>{}).finally(()=>{pending=false});}catch{pending=false;}};
    resume();
    document.addEventListener('pointerdown',resume,true);
    document.addEventListener('touchend',resume,true);
    window.addEventListener('pageshow',resume);
    return()=>{document.removeEventListener('pointerdown',resume,true);document.removeEventListener('touchend',resume,true);window.removeEventListener('pageshow',resume);};
  },[canPlayAudio,muted,startAudio]);
  return sources?<VideoRoomPlayback muted={muted} sources={sources}/>:<RoomAudioRenderer muted={muted}/>;
}
export function LiveKitRoom({children,speakerMuted,mutedSources,renderAudio=true,...props}){
 return <BrowserRoom {...props}>{renderAudio&&<RoomSpeaker muted={speakerMuted} sources={mutedSources}/>}{children}</BrowserRoom>;
}
export function VideoTrack({trackRef}){
 return <Video trackRef={trackRef} playsInline style={{width:'100%',height:'100%',objectFit:'cover',position:'absolute',inset:0}}/>;
}

import {VideoRoomPlayback} from './VideoSourceAudio';
import React,{useEffect,useReducer} from 'react';
import {RoomEvent,Track,TrackEvent} from 'livekit-client';
import {isFrontCamera} from './camera-facing.mjs';
import {LiveKitRoom as BrowserRoom,RoomAudioRenderer,useAudioPlayback,useDataChannel,useRoomContext,VideoTrack as Video} from '@livekit/components-react';
export {useConnectionState,useLocalParticipant,useParticipants,useTracks,isTrackReference} from '@livekit/components-react';
export {ConnectionState,Track} from 'livekit-client';
export const AudioSession={startAudioSession:async()=>{},stopAudioSession:async()=>{}};

export function GiftPacketListener({onPacket}){
  useDataChannel('clipi.gift',onPacket);
  return null;
}

function RoomSpeaker({muted,sources}){
  const room=useRoomContext();
  const {canPlayAudio,startAudio}=useAudioPlayback(room);
  useEffect(()=>{
    if(muted)return;
    let pending=false;
    const resume=()=>{
      if(pending||document.hidden)return;
      pending=true;
      void startAudio().catch(()=>{}).finally(()=>{pending=false;});
    };
    const onTrack=track=>{if(track.kind===Track.Kind.Audio)resume();};
    resume();
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pageshow',resume);
    room.on(RoomEvent.Reconnected,resume).on(RoomEvent.TrackSubscribed,onTrack);
    return ()=>{
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('focus',resume);
      window.removeEventListener('pageshow',resume);
      room.off(RoomEvent.Reconnected,resume).off(RoomEvent.TrackSubscribed,onTrack);
    };
  },[room,muted,startAudio]);
  useEffect(()=>{
    if(canPlayAudio||muted)return;
    // Use the actual gesture when the browser has blocked autoplay.
    const unlock=()=>{void startAudio().catch(()=>{});};
    document.addEventListener('click',unlock,true);
    document.addEventListener('touchend',unlock,true);
    return ()=>{
      document.removeEventListener('click',unlock,true);
      document.removeEventListener('touchend',unlock,true);
    };
  },[canPlayAudio,muted,startAudio]);
  return sources?<VideoRoomPlayback muted={muted} sources={sources}/>:<RoomAudioRenderer muted={muted}/>;
}
export function LiveKitRoom({children,speakerMuted,mutedSources,renderAudio=true,...props}){
 return <BrowserRoom {...props}>{renderAudio&&<RoomSpeaker muted={speakerMuted} sources={mutedSources}/>}{children}</BrowserRoom>;
}
export function VideoTrack({trackRef}){
 const [,refreshVideo]=useReducer(value=>value+1,0);
 const localCamera=trackRef.participant.isLocal&&trackRef.source===Track.Source.Camera;
 const track=trackRef.publication.track;
 useEffect(()=>{
   if(!localCamera||!track)return;
   track.on(TrackEvent.Restarted,refreshVideo);
   return ()=>{track.off(TrackEvent.Restarted,refreshVideo);};
 },[localCamera,track]);
 const mirror=localCamera&&isFrontCamera(track?.mediaStreamTrack,'user');
 return <Video trackRef={trackRef} playsInline style={{width:'100%',height:'100%',objectFit:'cover',position:'absolute',inset:0,transform:mirror?'scaleX(-1)':undefined}}/>;
}

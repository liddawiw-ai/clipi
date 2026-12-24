import {VideoRoomPlayback} from './VideoSourceAudio';
import React,{useEffect,useReducer,useRef} from 'react';
import {AudioPresets,RoomEvent,Track,TrackEvent} from 'livekit-client';
import {isFrontCamera} from './camera-facing.mjs';
import {LiveKitRoom as BrowserRoom,RoomAudioRenderer,useAudioPlayback,useDataChannel,useLocalParticipant,useRoomContext,VideoTrack as Video} from '@livekit/components-react';
export {useConnectionState,useLocalParticipant,useLocalParticipantPermissions,useParticipants,useTracks,isTrackReference} from '@livekit/components-react';
export {ConnectionState,Track,createLocalVideoTrack} from 'livekit-client';
const voiceOptions={
  // Pi Browser can hide its web view while the listener switches apps or opens Wallet.
  disconnectOnPageLeave:false,
  publishDefaults:{audioPreset:AudioPresets.speech,red:true,dtx:false},
};
const backgroundRoomOptions={disconnectOnPageLeave:false};
export const AudioSession={startAudioSession:async()=>{},stopAudioSession:async()=>{}};

export function GiftPacketListener({onPacket}){
  useDataChannel('clipi.gift',onPacket);
  return null;
}

export function RoomSpeaker({muted,sources,voice,backgroundListening,keepConnected,registerPlayback}){
  const room=useRoomContext();
  const {canPlayAudio,startAudio}=useAudioPlayback(room);
  const {isMicrophoneEnabled}=useLocalParticipant();
  const playbackKey=useRef(Symbol('room-speaker'));
  // The parent calls this synchronously from the actual speaker button.
  // Safari/Pi Browser can reject a resume deferred to a React effect.
  const playback=useRef(null);
  playback.current=()=>{void startAudio().catch(()=>{});};
  useEffect(()=>{
    if(!registerPlayback)return;
    const key=playbackKey.current;
    return ()=>registerPlayback(key,null);
  },[registerPlayback]);
  useEffect(()=>{
    registerPlayback?.(playbackKey.current,{blocked:!canPlayAudio,unlock:()=>playback.current?.()});
  },[registerPlayback,canPlayAudio]);
  useEffect(()=>{
    if(!voice)return;
    const tuneMicrophone=(track,publication)=>{
      if(publication.source!==Track.Source.Microphone||!track?.receiver)return;
      try{
        if('jitterBufferTarget' in track.receiver)track.receiver.jitterBufferTarget=80;
        else if('playoutDelayHint' in track.receiver)track.setPlayoutDelay(0.08);
      }catch{/* Optional browser latency tuning must not interrupt subscribed audio. */}
    };
    const tuneSubscribed=()=>{
      for(const participant of room.remoteParticipants.values()){
        const publication=participant.getTrackPublication(Track.Source.Microphone);
        if(publication)tuneMicrophone(publication.track,publication);
      }
    };
    tuneSubscribed();
    room.on(RoomEvent.TrackSubscribed,tuneMicrophone).on(RoomEvent.Reconnected,tuneSubscribed);
    return ()=>{
      room.off(RoomEvent.TrackSubscribed,tuneMicrophone).off(RoomEvent.Reconnected,tuneSubscribed);
    };
  },[room,voice]);
  useEffect(()=>{
    const mode=keepConnected&&(!backgroundListening||isMicrophoneEnabled)?'play-and-record':!muted&&(backgroundListening||keepConnected)?'playback':null;
    const session=navigator.audioSession;
    if(!session||!mode)return;
    const previousType=session.type;
    try{session.type=mode;}catch{return;}
    return ()=>{
      if(session.type===mode)session.type=previousType;
    };
  },[muted,backgroundListening,keepConnected,isMicrophoneEnabled]);
  useEffect(()=>{
    if(muted)return;
    let pending=false,queued=false,active=true,timer;
    function resume(){
      if(!active||document.hidden)return;
      if(pending){queued=true;return;}
      pending=true;
      void startAudio().catch(()=>{}).finally(()=>{
        pending=false;
        if(active&&queued){queued=false;clearTimeout(timer);timer=setTimeout(resume,160);}
      });
    }
    const onTrack=track=>{if(track.kind===Track.Kind.Audio)resume();};
    const onUnmute=publication=>{if(publication.kind===Track.Kind.Audio)resume();};
    resume();
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pageshow',resume);
    room.on(RoomEvent.Reconnected,resume).on(RoomEvent.TrackSubscribed,onTrack).on(RoomEvent.TrackUnmuted,onUnmute);
    return ()=>{
      active=false;clearTimeout(timer);
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('focus',resume);
      window.removeEventListener('pageshow',resume);
      room.off(RoomEvent.Reconnected,resume).off(RoomEvent.TrackSubscribed,onTrack).off(RoomEvent.TrackUnmuted,onUnmute);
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
export function LiveKitRoom({children,speakerMuted,mutedSources,voice=false,backgroundListening=false,keepConnected=false,renderAudio=true,registerPlayback,...props}){
 return <BrowserRoom options={voice?voiceOptions:keepConnected?backgroundRoomOptions:undefined} {...props}>
  {renderAudio&&<RoomSpeaker muted={speakerMuted} sources={mutedSources} voice={voice} backgroundListening={backgroundListening} keepConnected={keepConnected} registerPlayback={registerPlayback}/>}
  {children}
 </BrowserRoom>;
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

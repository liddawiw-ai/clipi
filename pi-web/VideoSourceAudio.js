import React from 'react';
import {AudioTrack,useTracks} from '@livekit/components-react';
import {Track} from 'livekit-client';
import {ui} from './interface-language.mjs';

export function VideoRoomPlayback({muted,sources}){
  const tracks=useTracks([Track.Source.Microphone,Track.Source.ScreenShareAudio,Track.Source.Unknown],{onlySubscribed:true,updateOnlyOn:[]});
  return <div hidden>{tracks.filter(ref=>!ref.participant.isLocal&&ref.publication.kind===Track.Kind.Audio).map(ref=>
    <AudioTrack key={ref.publication.trackSid} trackRef={ref} muted={!!muted||sources.includes(ref.participant.identity)}/>)}</div>;
}

export function VideoSourceButton({host,muted,onClick}){
  const label=host?(muted?'تشغيل صوت المضيف':'كتم صوت المضيف'):(muted?'تشغيل صوت الضيف':'كتم صوت الضيف');
  return <button type="button" onClick={onClick} aria-label={ui(label)} aria-pressed={muted}
    className="clipi-source-button">{muted?'🔇':'🔊'} {ui(host?'المضيف':'الضيف')}</button>;
}

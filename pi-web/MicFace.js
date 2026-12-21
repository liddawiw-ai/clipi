import React,{useEffect,useReducer} from 'react';
import {ParticipantEvent} from 'livekit-client';
import {ManagedFrame} from './ManagedCosmetics';
import RoyalFrame from './RoyalFrame';
import {hasRoyalFrame} from './premium-catalog.mjs';
import {ui} from './interface-language.mjs';
import './room-mic.css';

const micEvents=[
  ParticipantEvent.IsSpeakingChanged,ParticipantEvent.TrackMuted,ParticipantEvent.TrackUnmuted,
  ParticipantEvent.TrackPublished,ParticipantEvent.TrackUnpublished,
  ParticipantEvent.LocalTrackPublished,ParticipantEvent.LocalTrackUnpublished,
];

export default function MicFace({compact,person,host,locked,approvalOnly,live,muted:locallyMuted}){
  const [,refresh]=useReducer(value=>value+1,0);
  useEffect(()=>{
    if(!live?.on||!live?.off)return;
    for(const event of micEvents)live.on(event,refresh);
    return ()=>{for(const event of micEvents)live.off(event,refresh);};
  },[live]);
  const frame=person?.premiumFrame,ornate=hasRoyalFrame(frame);
  const managed=person?.managedFrame;
  const muted=!!person&&Boolean(locallyMuted||person.muted||person.videoMicLocked||live?.isMicrophoneEnabled===false);
  const speaking=!!person&&!muted&&Boolean(live?.isSpeaking&&live.isMicrophoneEnabled);
  const portrait=person?.avatar?.startsWith('data:image/');
  const face=portrait?<img alt="" src={person.avatar} className="clipi-mic-portrait"/>:
    person?<span className="clipi-mic-initial">{person.avatar||Array.from((person.name||'').trim())[0]}</span>:
      <span className="clipi-mic-icon" aria-hidden="true"/>;
  const state=muted?ui('الميكروفون مكتوم'):speaking?ui('يتحدث'):undefined;
  return <div className="clipi-room-mic" data-compact={compact||undefined} data-host={host||undefined}
    data-custom-frame={Boolean(ornate||managed)||undefined} data-speaking={speaking||undefined}
    data-muted={muted||undefined} role={state?'img':undefined} aria-label={state}>
    {managed?<div className="clipi-mic-managed"><ManagedFrame frame={managed}>{face}</ManagedFrame></div>:
      ornate?<RoyalFrame id={frame} className="royal-mic-frame">{face}</RoyalFrame>:face}
    {muted?<span className="clipi-mic-badge clipi-mic-muted"><span className="clipi-mic-icon"/></span>:
      !person&&(locked||approvalOnly)?<span aria-hidden="true" className="clipi-mic-badge">{locked?'🔒':'🛋️'}</span>:null}
  </div>;
}

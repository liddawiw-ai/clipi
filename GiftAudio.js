import {useEffect,useRef} from 'react';
import {useVideoPlayer} from 'expo-video';
import {configureGiftPlayer,watchGiftPlayer} from './gift-playback.mjs';

// The existing native ExoPlayer path supports audio-only sources and explicitly
// mixes with the room's LiveKit call rather than changing global audio mode.
export default function GiftAudio({source,muted=false,onUnavailable}){
  const callback=useRef(onUnavailable);callback.current=onUnavailable;
  const player=useVideoPlayer(source,p=>configureGiftPlayer(p,muted));
  useEffect(()=>{player.volume=1;player.muted=muted;},[player,muted]);
  useEffect(()=>watchGiftPlayer(player,{onUnavailable:()=>callback.current?.()}),[player]);
  return null;
}

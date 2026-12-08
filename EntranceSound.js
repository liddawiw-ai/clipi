import {useEffect,useRef} from 'react';
import {useVideoPlayer} from 'expo-video';

// Bundle the same soundtracks served to Pi Browser so Android can load them
// before the short entrance animation starts.
const soundtracks={
  'ferrari.mp3':require('./assets/entrances/ferrari.mp3'),
  'mercedes.mp3':require('./assets/entrances/mercedes.mp3'),
  'jet.mp3':require('./assets/entrances/jet.mp3'),
  'balloon.mp3':require('./assets/entrances/balloon.mp3'),
  'rocket.mp3':require('./assets/entrances/rocket.mp3'),
  'ember-dragon.mp3':require('./assets/entrances/ember-dragon.mp3'),
  'midnight-car.mp3':require('./assets/entrances/midnight-car.mp3'),
  'olive-sport-suv.mp3':require('./assets/entrances/olive-sport-suv.mp3'),
  'pearl-sport-suv.mp3':require('./assets/entrances/pearl-sport-suv.mp3'),
  'obsidian-sport-suv.mp3':require('./assets/entrances/obsidian-sport-suv.mp3'),
  'midnight-executive-suv.mp3':require('./assets/entrances/midnight-executive-suv.mp3'),
  'royal-sedan.mp3':require('./assets/entrances/royal-sedan.mp3'),
  'cherry-supercar.mp3':require('./assets/entrances/cherry-supercar.mp3'),
  'imperial-limousine.mp3':require('./assets/entrances/imperial-limousine.mp3'),
  'royal-ocean-liner.mp3':require('./assets/entrances/royal-ocean-liner.mp3'),
};

export default function EntranceSound({file,active,muted,onReady}){
  const played=useRef(false);
  const player=useVideoPlayer(soundtracks[file],p=>{
    p.audioMixingMode='mixWithOthers';
    p.volume=0.42;
    p.muted=muted;
  });
  useEffect(()=>{player.muted=muted;},[player,muted]);
  useEffect(()=>{
    function prepare(status){
      if(status!=='readyToPlay')return;
      onReady(true);
      if(active&&!played.current){
        played.current=true;
        player.play();
      }
    }
    const listener=player.addListener('statusChange',({status})=>prepare(status));
    prepare(player.status);
    return ()=>listener.remove();
  },[player,active,onReady]);
  return null;
}

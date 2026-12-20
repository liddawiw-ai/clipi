import React,{useEffect,useRef} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {useVideoPlayer,VideoView} from 'expo-video';

function GiftMovie({source,muted,onDone}){
  const player=useVideoPlayer(source,p=>{p.audioMixingMode='mixWithOthers';p.volume=1;p.muted=muted;p.play();});
  useEffect(()=>{player.muted=muted;},[player,muted]);
  useEffect(()=>{
    const end=player.addListener('playToEnd',onDone);
    const error=player.addListener('statusChange',({status})=>{if(status==='error')onDone();});
    if(player.status==='error')onDone();
    return ()=>{end.remove();error.remove();};
  },[player,onDone]);
  return <VideoView player={player} nativeControls={false} contentFit="contain" surfaceType="textureView" style={s.art}/>;
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie]);
  const source=endpoint+path;
  return <View pointerEvents="none" style={[s.overlay,gift[4]!=='فاخر'&&s.compact]}>
    {movie?<GiftMovie source={source} muted={muted} onDone={finish}/>:
      <Image accessible={false} source={{uri:source}} resizeMode="contain" style={s.art} onError={finish}/>}
  </View>;
}

const s=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:95,elevation:14,alignItems:'center',justifyContent:'center'},
  compact:{left:'19%',right:'19%',top:'29%',bottom:'29%'},
  art:{width:'100%',height:'100%'},
});

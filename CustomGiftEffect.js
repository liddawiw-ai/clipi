import React,{useEffect,useRef} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {useAudioPlayer} from 'expo-audio';
import {useVideoPlayer,VideoView} from 'expo-video';

function GiftMovie({source,muted,onDone}){
  const player=useVideoPlayer(source,p=>{p.audioMixingMode='mixWithOthers';p.muted=muted;p.play();});
  useEffect(()=>{player.muted=muted;},[player,muted]);
  useEffect(()=>{
    const end=player.addListener('playToEnd',onDone);
    const error=player.addListener('statusChange',({status})=>{if(status==='error')onDone();});
    return ()=>{end.remove();error.remove();};
  },[player,onDone]);
  return <VideoView player={player} nativeControls={false} contentFit="contain" surfaceType="textureView" style={s.art}/>;
}

function GiftSound({source,muted}){
  const player=useAudioPlayer(source);
  useEffect(()=>{player.muted=muted;player.play();},[player,muted]);
  return null;
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime,audio,size,seconds}=gift[7];
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,seconds?seconds*1000:movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie,seconds]);
  const source=endpoint+path;
  return <View pointerEvents="none" style={[s.overlay,(size?s[size]:gift[4]!=='فاخر'&&s.medium)]}>
    {movie?<GiftMovie source={source} muted={muted||Boolean(audio)} onDone={finish}/>:
      <Image accessible={false} source={{uri:source}} resizeMode="contain" style={s.art} onError={finish}/>}
    {audio&&<GiftSound source={endpoint+audio} muted={muted}/>}
  </View>;
}

const s=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:95,elevation:14,alignItems:'center',justifyContent:'center'},
  mic:{left:'38%',right:'38%',top:'28%',bottom:'50%'},
  medium:{left:'19%',right:'19%',top:'29%',bottom:'29%'},
  large:{left:'8%',right:'8%',top:'10%',bottom:'10%'},
  art:{width:'100%',height:'100%'},
});

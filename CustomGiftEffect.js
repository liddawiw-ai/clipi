import React,{useEffect,useRef} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import ChromaKeyVideo from './ChromaKeyVideo';

function GiftMovie({source,muted,onDone}){
  return <ChromaKeyVideo source={source} muted={muted} volume={1} durationFallbackMs={25000}
    onEnded={onDone} onError={onDone} style={s.art}/>;
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    if(movie)return;
    const timer=setTimeout(finish,3500);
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

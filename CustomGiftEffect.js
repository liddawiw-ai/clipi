import React,{useEffect,useRef,useState} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {useVideoPlayer,VideoView} from 'expo-video';
import GiftAudio from './GiftAudio';
import {configureGiftPlayer,watchGiftPlayer} from './gift-playback.mjs';
import {isIlluminatedGift,wealthGateFrameInset} from './gift-frame.mjs';

function GiftMovie({source,muted,onDone,onStarted}){
  const done=useRef(onDone),started=useRef(onStarted);done.current=onDone;started.current=onStarted;
  const player=useVideoPlayer(source,p=>configureGiftPlayer(p,muted));
  useEffect(()=>{player.volume=1;player.muted=muted;},[player,muted]);
  useEffect(()=>watchGiftPlayer(player,{onDone:()=>done.current(),onUnavailable:()=>done.current()}),[player]);
  useEffect(()=>{
    const listener=player.addListener('playingChange',({isPlaying})=>{if(isPlaying)started.current?.();});
    if(player.playing)started.current?.();
    return ()=>listener.remove();
  },[player]);
  return <VideoView player={player} nativeControls={false} contentFit="contain" surfaceType="textureView" style={s.art}/>;
}

function IlluminatedGiftFrameLights(){
  return <View pointerEvents="none" accessible={false} style={s.lights} testID="illuminated-gift-frame-lights">
    {['top','bottom'].map(edge=><View key={edge} style={[s.lightRail,{[edge]:0}]}>
      {Array.from({length:9},(_,i)=><View key={i} style={[s.light,i%2===0&&s.lightBright]}/>)}
    </View>)}
    {['left','right'].map(edge=><View key={edge} style={[s.sideRail,{[edge]:0}]}>
      {Array.from({length:9},(_,i)=><View key={i} style={[s.light,i%2===0&&s.lightBright]}/>)}
    </View>)}
    {[{left:0,top:0},{right:0,top:0},{left:0,bottom:0},{right:0,bottom:0}].map((pos,i)=><View key={i} style={[s.cornerLight,pos]}/>)}
  </View>;
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime,audio}=gift[7];
  const [separateFailed,setSeparateFailed]=useState(false),[movieStarted,setMovieStarted]=useState(false);
  const separate=Boolean(audio)&&!separateFailed;
  const movie=mime==='video/mp4';
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?25000:3500);
    return ()=>clearTimeout(timer);
  },[movie]);
  const source=endpoint+path;
  const illuminated=isIlluminatedGift(gift);
  return <View accessible={false} pointerEvents="none" testID="custom-gift-overlay" style={[s.overlay,illuminated?s.wealthFrame:gift[4]!=='فاخر'&&s.compact]}>
    {movie?<GiftMovie source={source} muted={muted||separate} onDone={finish} onStarted={()=>setMovieStarted(true)}/>:
      <Image accessible={false} source={{uri:source}} resizeMode="contain" style={s.art} onError={finish}/>}
    {separate&&(!movie||movieStarted)&&<GiftAudio muted={muted} source={endpoint+audio} onUnavailable={()=>setSeparateFailed(true)}/>}
    {illuminated&&<IlluminatedGiftFrameLights/>}
  </View>;
}

const s=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:95,elevation:14,alignItems:'center',justifyContent:'center'},
  compact:{left:'19%',right:'19%',top:'29%',bottom:'29%'},
  wealthFrame:{left:wealthGateFrameInset,right:wealthGateFrameInset,top:wealthGateFrameInset,bottom:wealthGateFrameInset,
    borderWidth:1.5,borderColor:'#EAC77C',borderRadius:12,padding:7,backgroundColor:'#122C3026'},
  lights:{...StyleSheet.absoluteFillObject,borderRadius:12,borderWidth:1,borderColor:'#FFF0B966'},
  lightRail:{position:'absolute',left:12,right:12,height:4,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  sideRail:{position:'absolute',top:12,bottom:12,width:4,alignItems:'center',justifyContent:'space-between'},
  light:{height:3,width:3,borderRadius:2,backgroundColor:'#8AE9FC'},
  lightBright:{backgroundColor:'#FFF0B1',width:4,height:4,borderRadius:2},
  cornerLight:{position:'absolute',height:9,width:9,borderRadius:5,backgroundColor:'#FFEDB5',borderWidth:1,borderColor:'#FFFFFF'},
  art:{width:'100%',height:'100%'},
});

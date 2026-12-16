import React,{useEffect,useRef,useState} from 'react';
import {Animated,StyleSheet,View} from 'react-native';
import {VideoView,useVideoPlayer} from 'expo-video';
import EntranceRibbon from './EntranceRibbon';

const origin='https://clipi-mainnet.liddawiw.workers.dev';
export default function EntranceFilm({scene,person,host,muted,onDone,onFailure}){
 const source=origin+scene.film;
 const player=useVideoPlayer(source,p=>{
  p.audioMixingMode='mixWithOthers';
  p.volume=.52;
  p.muted=muted;
 });
 const progress=useRef(new Animated.Value(0)).current;
 const callbacks=useRef({onDone,onFailure,person});
 callbacks.current={onDone,onFailure,person};
 const started=useRef(false);
 const [visible,setVisible]=useState(false),[area,setArea]=useState(null);
 let fitStyle;
 if(scene.fitAspect&&area){
  const width=Math.min(area.w,area.h*scene.fitAspect);
  const height=width/scene.fitAspect;
  fitStyle={width,height,left:(area.w-width)/2,top:(area.h-height)/2,right:undefined,bottom:undefined};
 }
 useEffect(()=>{player.muted=muted},[player,muted]);
 useEffect(()=>{
  let ended=false,animation;
  function finish(ok){
   if(ended)return;
   ended=true;
   const {onDone,onFailure,person}=callbacks.current;
   if(ok)onDone(person);else onFailure();
  }
  function start(){
   if(started.current||ended)return;
   started.current=true;
   setVisible(true);
   animation=Animated.timing(progress,{toValue:1,duration:scene.duration,useNativeDriver:true,isInteraction:false});
   animation.start();
  }
  function status(value){
   if(value==='error')finish(false);
   else if(value==='readyToPlay')player.play();
  }
  const steps=[
   player.addListener('statusChange',({status:value})=>status(value)),
   player.addListener('playingChange',({isPlaying})=>{if(isPlaying)start()}),
   player.addListener('playToEnd',()=>finish(true)),
  ];
  if(player.playing)start();else status(player.status);
  const startup=setTimeout(()=>{if(!started.current)finish(false)},5200);
  const deadline=setTimeout(()=>finish(true),scene.duration+5500);
  return ()=>{
   ended=true;
   clearTimeout(startup);clearTimeout(deadline);animation?.stop();
   for(const step of steps)step.remove();
  };
 },[player,progress,scene.duration]);
 return <View pointerEvents="none" style={[styles.overlay,scene.fullScreen&&styles.fullScreenOverlay]} onLayout={e=>{
  const {width:w,height:h}=e.nativeEvent.layout;
  setArea(old=>old?.w===w&&old?.h===h?old:{w,h});
 }}>
  <VideoView player={player} nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false}
   surfaceType="textureView" contentFit={scene.fullScreen&&!scene.fitAspect?"cover":"contain"}
   style={[styles.film,scene.fullScreen&&styles.fullScreenFilm,fitStyle,(!visible||(scene.fitAspect&&!area))&&styles.hidden]}/>
  {visible&&area&&person.name&&<EntranceRibbon name={person.name} role={host?'صاحب الغرفة':null}
   area={area} timeline={progress} sku={person.ribbon} avatar={person.ribbonAvatar}/>}
 </View>;
}
const styles=StyleSheet.create({
 overlay:{...StyleSheet.absoluteFillObject,zIndex:75,elevation:13,overflow:'hidden'},
 film:{position:'absolute',top:'9%',bottom:'21%',left:0,right:0},
 fullScreenOverlay:{zIndex:120,elevation:24},
 fullScreenFilm:{...StyleSheet.absoluteFillObject,opacity:.82},
 hidden:{opacity:0},
});

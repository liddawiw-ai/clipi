import React,{useEffect,useRef,useState} from 'react';
import {Animated,StyleSheet,View,useWindowDimensions} from 'react-native';
import {VideoView,useVideoPlayer} from 'expo-video';
import EntranceRibbon from './EntranceRibbon';

const origin='https://clipi-mainnet.liddawiw.workers.dev';
export default function EntranceFilm({scene,person,host,gift,muted,onDone,onFailure}){
 const {width,height}=useWindowDimensions();
 const [usePortrait]=useState(()=>Boolean(scene.portraitFilm)&&width/height<=4/3);
 const source=origin+(usePortrait?scene.portraitFilm:scene.film);
 const retryStalls=Boolean(scene.backupVideo);
 const player=useVideoPlayer(source,p=>{
  p.audioMixingMode='mixWithOthers';
  p.volume=gift?1:.76;
  p.muted=muted;
 });
 const progress=useRef(new Animated.Value(0)).current;
 const callbacks=useRef({onDone,onFailure,person});
 callbacks.current={onDone,onFailure,person};
 const started=useRef(false);
 const [visible,setVisible]=useState(false),[area,setArea]=useState(null);
 let fitStyle;
 if(scene.fitAspect&&area){
  const fittedWidth=Math.min(area.w,area.h*scene.fitAspect);
  const fittedHeight=fittedWidth/scene.fitAspect;
  fitStyle={width:fittedWidth,height:fittedHeight,left:(area.w-fittedWidth)/2,top:(area.h-fittedHeight)/2,right:undefined,bottom:undefined};
 }
 useEffect(()=>{player.muted=muted},[player,muted]);
 useEffect(()=>{
  let ended=false,animation,deadline,stall;
  const startupMs=scene.startupMs??5200;
  function finish(ok){
   if(ended)return;
   ended=true;
   const {onDone,onFailure,person}=callbacks.current;
   if(ok)onDone(person);else onFailure();
  }
  function start(){
   clearTimeout(stall);stall=undefined;
   if(started.current||ended)return;
   started.current=true;
   setVisible(true);
   deadline=setTimeout(()=>finish(true),scene.duration+5200);
   animation=Animated.timing(progress,{toValue:1,duration:scene.duration,useNativeDriver:true,isInteraction:false});
   animation.start();
  }
  function status(value){
   if(value==='error')finish(false);
   else if(value==='readyToPlay')player.play();
   else if(value==='loading'&&retryStalls&&started.current&&!stall)
    stall=setTimeout(()=>finish(false),startupMs);
  }
  const steps=[
   player.addListener('statusChange',({status:value})=>status(value)),
   player.addListener('playingChange',({isPlaying})=>{if(isPlaying)start()}),
   player.addListener('playToEnd',()=>finish(true)),
  ];
  if(player.playing)start();else status(player.status);
  const startup=setTimeout(()=>{if(!started.current)finish(false)},startupMs);
  return ()=>{
   ended=true;
   clearTimeout(startup);clearTimeout(deadline);clearTimeout(stall);animation?.stop();
   for(const step of steps)step.remove();
  };
 },[player,progress,scene.duration,scene.startupMs,retryStalls]);
 return <View pointerEvents="none" style={[styles.overlay,scene.fullScreen&&styles.fullScreenOverlay]} onLayout={e=>{
  const {width:w,height:h}=e.nativeEvent.layout;
  setArea(old=>old?.w===w&&old?.h===h?old:{w,h});
 }}>
  <VideoView player={player} nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false}
   surfaceType="textureView" contentFit={scene.fullScreen&&!scene.fitAspect?"cover":"contain"}
   style={[styles.film,scene.fullScreen&&styles.fullScreenFilm,fitStyle,(!visible||(scene.fitAspect&&!area))&&styles.hidden]}/>
  {visible&&area&&person.name&&<EntranceRibbon gift={gift} name={person.name} role={host?'صاحب الغرفة':null}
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

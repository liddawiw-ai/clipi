import React,{useEffect,useRef,useState} from 'react';
import {Animated,StyleSheet,View,useWindowDimensions} from 'react-native';
import EntranceRibbon from './EntranceRibbon';
import ChromaKeyVideo from './ChromaKeyVideo';

const origin='https://clipi-mainnet.liddawiw.workers.dev';
export default function EntranceFilm({scene,person,host,gift,muted,onDone,onFailure}){
 const {width,height}=useWindowDimensions();
 const [usePortrait]=useState(()=>Boolean(scene.portraitFilm)&&width/height<=4/3);
 const source=origin+(usePortrait?scene.portraitFilm:scene.film);
 const progress=useRef(new Animated.Value(0)).current;
 const callbacks=useRef({onDone,onFailure,person});
 callbacks.current={onDone,onFailure,person};
 const started=useRef(false);
 const playback=useRef({});
 const [visible,setVisible]=useState(false),[area,setArea]=useState(null);
 let fitStyle;
 if(scene.fitAspect&&area){
  const fittedWidth=Math.min(area.w,area.h*scene.fitAspect);
  const fittedHeight=fittedWidth/scene.fitAspect;
  fitStyle={width:fittedWidth,height:fittedHeight,left:(area.w-fittedWidth)/2,top:(area.h-fittedHeight)/2,right:undefined,bottom:undefined};
 }
 useEffect(()=>{
  let ended=false,animation,startup;
  const startupMs=scene.startupMs??5200;
  function finish(ok){
   if(ended)return;
   ended=true;
   clearTimeout(startup);
   animation?.stop();
   const {onDone,onFailure,person}=callbacks.current;
   if(ok)onDone(person);else onFailure();
  }
  function start(durationMs){
   if(started.current||ended)return;
   started.current=true;
   clearTimeout(startup);
   setVisible(true);
   animation=Animated.timing(progress,{toValue:1,duration:durationMs||scene.duration,useNativeDriver:true,isInteraction:false});
   animation.start();
  }
  startup=setTimeout(()=>{if(!started.current)finish(false)},startupMs);
  playback.current={start,finish};
  return ()=>{
   ended=true;
   playback.current={};
   clearTimeout(startup);animation?.stop();
  };
 },[progress,scene.duration,scene.startupMs]);
 return <View pointerEvents="none" style={[styles.overlay,scene.fullScreen&&styles.fullScreenOverlay]} onLayout={e=>{
  const {width:w,height:h}=e.nativeEvent.layout;
  setArea(old=>old?.w===w&&old?.h===h?old:{w,h});
 }}>
  <ChromaKeyVideo source={source} muted={muted} volume={gift?1:.76}
   durationFallbackMs={scene.duration} onStarted={duration=>playback.current.start?.(duration)}
   onEnded={()=>playback.current.finish?.(true)} onError={()=>playback.current.finish?.(false)}
   style={[styles.film,scene.fullScreen&&styles.fullScreenFilm,fitStyle,(!visible||scene.fitAspect&&!area)&&styles.hidden]}/>
  {visible&&area&&person.name&&<EntranceRibbon gift={gift} name={person.name} role={host?'صاحب الغرفة':null}
   area={area} timeline={progress} sku={person.ribbon} avatar={person.ribbonAvatar}/>}
 </View>;
}
const styles=StyleSheet.create({
 overlay:{...StyleSheet.absoluteFillObject,zIndex:75,elevation:13,overflow:'hidden'},
 film:{position:'absolute',top:'9%',bottom:'21%',left:0,right:0},
 fullScreenOverlay:{zIndex:120,elevation:24},
 fullScreenFilm:{...StyleSheet.absoluteFillObject},
 hidden:{opacity:0},
});

import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Image} from 'expo-image';
import {useVideoPlayer} from 'expo-video';
import EntranceBackdrop from './EntranceBackdrop';
import EntranceRibbon from './EntranceRibbon';
import {recordedEntrancePath} from './android-entrance-catalog.mjs';

const origin='https://clipi-mainnet.liddawiw.workers.dev';
const lionImage=require('./assets/entrances/blazing-lion-motion.webp');
const lionSound=require('./assets/entrances/blazing-lion-roar.mp3');
const source=(id,ext,override)=>origin+(override??recordedEntrancePath(id+ext));

export default function RecordedRoomEntrance({person,host,recording,muted,onDone,onFailure,cinema,inRoom}){
  const image=useRef(null),done=useRef(onDone),failure=useRef(onFailure);
  const {width,height}=useWindowDimensions();
  const [usePortrait]=useState(()=>Boolean(recording.portraitImage)&&width/height<=4/3);
  const lion=recording.id==='royal-fire-tiger';
  done.current=onDone;
  failure.current=onFailure;
  const progress=useRef(new Animated.Value(0)).current;
  const ambient=inRoom&&recording.ambient;
  const openRoom=inRoom&&Boolean(ambient||recording.openRoom);
  const [area,setArea]=useState(null);
  const [imageReady,setImageReady]=useState(false);
  const [soundReady,setSoundReady]=useState(false);
  const [soundDeadline,setSoundDeadline]=useState(false);
  const player=useVideoPlayer(lion?lionSound:source(recording.id,'.mp3',recording.sound),p=>{
    p.audioMixingMode='mixWithOthers';
    p.volume=.65;
    p.muted=muted;
  });
  useEffect(()=>{player.muted=muted;},[player,muted]);
  useEffect(()=>{
    const status=({status})=>setSoundReady(status==='readyToPlay');
    const subscription=player.addListener('statusChange',status);
    status(player);
    const deadline=setTimeout(()=>setSoundDeadline(true),2800);
    return ()=>{subscription.remove();clearTimeout(deadline);};
  },[player]);

  const ready=!!area&&imageReady&&(muted||soundReady||soundDeadline);
  const started=useRef(false),running=useRef(null);
  useEffect(()=>()=>running.current?.stop(),[]);
  useEffect(()=>{
    const deadline=setTimeout(()=>{if(!started.current)(failure.current??done.current)(person);},8000);
    return ()=>clearTimeout(deadline);
  },[person]);
  useEffect(()=>{
    if(!ready||started.current)return;
    started.current=true;
    void image.current?.startAnimating().catch(()=>{});
    if(player.status==='readyToPlay')player.play();
    const animation=Animated.timing(progress,{
      toValue:1,duration:recording.ms,easing:Easing.linear,useNativeDriver:true,isInteraction:false
    });
    running.current=animation;
    animation.start(({finished})=>{if(finished)done.current(person);});
  },[ready,person,player,progress,recording.ms]);

  return <View pointerEvents="none" style={[styles.overlay,inRoom&&recording.roomSafe&&styles.roomSafe,(openRoom||inRoom&&recording.fullScreenStill)&&styles.fullScreen]}
    onLayout={({nativeEvent:{layout:{width:w,height:h}}})=>{if(w>1&&h>1)setArea({w,h});}}>
    {!recording.roomSafe&&<EntranceBackdrop scene={cinema} progress={progress}/>}
    {ambient&&<Animated.Image accessible={false} source={{uri:origin+ambient}} resizeMode="stretch"
      style={[StyleSheet.absoluteFillObject,{opacity:progress.interpolate({
        inputRange:[0,.14,.28,.44,.64,.80,.92,1],outputRange:[0,.64,.84,.53,.84,.64,.9,0]
      })}]}/>}
    <Image ref={image} accessible={false} autoplay={false} cachePolicy="disk" contentFit={inRoom&&recording.fullScreenStill?'cover':'contain'}
      source={lion?lionImage:source(recording.id,'.webp',usePortrait?recording.portraitImage:recording.image)}
      style={[StyleSheet.absoluteFillObject,openRoom&&styles.roomSubject,inRoom&&recording.fullScreenStill&&styles.fullScreenImage]}
      onDisplay={()=>setImageReady(true)} onError={()=> (failure.current??done.current)(person)}/>
    {ready&&<EntranceRibbon name={person.name} sku={person.ribbon} avatar={person.ribbonAvatar} role={host?'صاحب الغرفة':null} area={area} timeline={progress}/>}
  </View>;
}

const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:75,elevation:13,overflow:'hidden'},
  roomSafe:{top:'13%',bottom:'30%',zIndex:4,elevation:0},
  fullScreen:{...StyleSheet.absoluteFillObject,zIndex:120,elevation:24},
  roomSubject:{top:'12%',bottom:'20%',left:'2%',right:'2%'},
  fullScreenImage:{opacity:.82}
});

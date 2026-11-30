import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Animated,Easing,Platform,StyleSheet,View} from 'react-native';
import EntranceRibbon from './EntranceRibbon';
import EntranceSound from './EntranceSound';
import {entranceScenes,entranceAsset} from './entrance-scenes.mjs';

const asset=name=>({uri:'https://clipi-mainnet.liddawiw.workers.dev'+entranceAsset(name)});
export function useRoomEntrances(minimized,blocked){
  const [queue,setQueue]=useState([]);
  const add=people=>{
    if(minimized)return;
    const visible=people.filter(p=>!blocked.includes(p.uid));
    if(visible.length)setQueue(old=>old.concat(visible));
  };
  useEffect(()=>{
    if(minimized)setQueue([]);
    else if(blocked.length)setQueue(old=>old.filter(p=>!blocked.includes(p.uid)));
  },[minimized,blocked]);
  const finish=useCallback(person=>setQueue(old=>old[0]===person?old.slice(1):old),[]);
  return {current:queue[0],add,finish};
}

export function RoomEntrance({person,host,muted,onDone}){
  const art=entranceScenes[Number(person.ride)];
  const timeline=useRef(new Animated.Value(0)).current;
  const [area,setArea]=useState(null);
  const ready=!!area;
  useEffect(()=>{
    if(!ready)return;
    const animation=Animated.timing(timeline,{toValue:1,duration:art?.ms||2050,easing:Easing.linear,useNativeDriver:Platform.OS!=='web',isInteraction:false});
    animation.start(({finished})=>{if(finished)onDone(person);});
    return ()=>animation.stop();
  },[ready,art,person,timeline,onDone]);
  const interpolate=(outputRange,inputRange=art?.poses.map(p=>p[0]))=>timeline.interpolate({inputRange,outputRange});
  const track=art?.poses;
  return <View pointerEvents="none" style={styles.overlay}
    onLayout={({nativeEvent:{layout:{width,height}}})=>{if(width>1&&height>1)setArea(old=>old?.w===width&&old?.h===height?old:{w:width,h:height});}}>
    {area&&<>
      {art&&<>
        <EntranceSound source={asset(art.sound)} muted={muted}/>
        <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:'#080C17',opacity:interpolate([0,.38,.36,0],[0,.2,.78,1])}]}/>
        <Animated.Image accessible={false} resizeMode="contain" source={asset(art.image)}
          style={[styles.subject,{width:area.w,height:area.h,top:0,left:0,
            opacity:interpolate([0,1,1,0],[0,.10,.90,1]),transform:[
            {translateX:interpolate(track.map(p=>(p[1]-.5)*area.w))},{translateY:interpolate(track.map(p=>(p[2]-.5)*area.h))},
            {rotate:interpolate(track.map(p=>p[4]+'deg'))},{scale:interpolate(track.map(p=>p[3]))}]}]}/>
      </>}
      <EntranceRibbon name={person.name} role={host?'صاحب الغرفة':null} area={area} timeline={timeline}/>
    </>}
  </View>;
}
const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:75,elevation:13,alignItems:'center',overflow:'hidden'},
  subject:{position:'absolute'}
});

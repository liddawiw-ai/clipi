import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,Image,Platform,StyleSheet,View} from 'react-native';
import EntranceRibbon from './EntranceRibbon';
import EntranceSound from './EntranceSound';
import {entranceScenes,entranceAsset,entrancePose,entranceSurface} from './entrance-scenes.mjs';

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

const royalAspect={9:1280/549,10:428/201,11:427/201,12:427/201,13:433/208,
  14:438/170,15:436/151,16:443/145,17:446/177};
const shadows={
  'midnight-glow':'#C39AFF','terrain-dust':'#BB963E','pearl-lights':'#EAEEFF',
  'blackout-flash':'#C1CBE8','blue-reflection':'#6CC3FF','gold-reflection':'#FFBE64',
  'speed-trail':'#FF827C','brake-skid':'#DCC2FF','wake':'#B6EFFF'
};
const ticks=Array.from({length:41},(_,index)=>index/40);

export function RoomEntrance({person,host,muted,onDone}){
  const ride=Number(person.ride),art=entranceScenes[ride];
  const timeline=useRef(new Animated.Value(0)).current;
  const callback=useRef(onDone),entrant=useRef(person);
  callback.current=onDone;
  const [area,setArea]=useState(null),[loaded,setLoaded]=useState(false);
  const [soundReady,setSoundReady]=useState(false),[waitExpired,setWaitExpired]=useState(false);
  const poses=useMemo(()=>art?ticks.map(t=>entrancePose(art.poses,t)):null,[art]);
  const ready=!!area&&(!art||waitExpired||(loaded&&(muted||soundReady)));
  useEffect(()=>{
    if(!art)return;
    const timer=setTimeout(()=>setWaitExpired(true),1400);
    return ()=>clearTimeout(timer);
  },[art]);
  useEffect(()=>{
    if(!ready)return;
    const animation=Animated.timing(timeline,{toValue:1,duration:art?.ms||2050,easing:Easing.linear,useNativeDriver:Platform.OS!=='web',isInteraction:false});
    animation.start(({finished})=>{if(finished)callback.current(entrant.current);});
    return ()=>animation.stop();
  },[ready,art,timeline]);

  const interpolate=(outputRange,inputRange=ticks)=>timeline.interpolate({inputRange,outputRange});
  const royal=!!art?.contact,sea=art?.style==='royal-sea';
  const width=area?.w??0,height=area?.h??0;
  const artHeight=royal?width/royalAspect[ride]:height;
  const anchorX=royal?art.contact[0]*width:width/2;
  const anchorY=royal?art.contact[1]*artHeight:height/2;
  const surfaceY=sea?entranceSurface('royal-sea',0)*height:height*.69;
  const [rearX,rearY,frontX,frontY]=art?.contact?.slice(2)??[];
  const tilt=rearX===undefined?0:(Math.atan2((entranceSurface(art.style,1)-entranceSurface(art.style,0))*height,width)
    -Math.atan2((frontY-rearY)*artHeight,(frontX-rearX)*width))*180/Math.PI;
  const glow=interpolate([0,.72,.62,0],[0,.16,.80,1]);

  return <View pointerEvents="none" testID={ready&&art?'room-entrance-'+ride:undefined} style={styles.overlay}
    onLayout={({nativeEvent:{layout:{width:w,height:h}}})=>{if(w>1&&h>1)setArea(old=>old?.w===w&&old?.h===h?old:{w,h});}}>
    {art&&<EntranceSound file={art.sound} active={ready} muted={muted} onReady={setSoundReady}/>}
    {area&&<>
      {art&&<>
        <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:'#080C17',opacity:interpolate([0,.38,.36,0],[0,.2,.78,1])}]}/>
        {royal&&<Animated.View style={[styles.surface,{top:surfaceY-8,height:sea?height-surfaceY+8:18,opacity:glow,
          transform:sea?[]:[{rotate:'-3deg'}]}]}>
          {sea?<Image accessible={false} source={asset(art.texture)} resizeMode="cover" style={StyleSheet.absoluteFillObject}/>:
            <View style={styles.roadLine}/>}
        </Animated.View>}
        {royal&&<Animated.View style={[styles.trail,{width:width*.44,top:0,left:-width*.33,backgroundColor:shadows[art.effect],
          opacity:interpolate([0,.39,.28,0],[0,.3,.7,1]),transform:[
            {translateX:interpolate(poses.map(p=>p[0]*width))},
            {translateY:interpolate(poses.map(p=>p[1]*height))}]}]}/>}
        <Animated.Image accessible={false} resizeMode="contain" source={asset(art.image)} onLoadEnd={()=>setLoaded(true)}
          style={[styles.subject,{width,height:artHeight,top:0,left:0,transformOrigin:[anchorX,anchorY,0],
            opacity:interpolate([0,1,1,0],[0,.07,.91,1]),transform:[
            {translateX:interpolate(poses.map(p=>p[0]*width-anchorX))},
            {translateY:interpolate(poses.map(p=>p[1]*height-anchorY))},
            {rotate:interpolate(poses.map(p=>(p[3]+tilt)+'deg'))},{scale:interpolate(poses.map(p=>p[2]))}]}]}/>
      </>}
      <EntranceRibbon name={person.name} role={host?'صاحب الغرفة':null} area={area} timeline={timeline}/>
    </>}
  </View>;
}
const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:75,elevation:13,alignItems:'center',overflow:'hidden'},
  subject:{position:'absolute'},
  surface:{position:'absolute',left:-14,right:-14,backgroundColor:'#091322',overflow:'hidden'},
  roadLine:{position:'absolute',left:0,right:0,top:7,height:1,backgroundColor:'#CDA867'},
  trail:{position:'absolute',height:4,borderRadius:999}
});

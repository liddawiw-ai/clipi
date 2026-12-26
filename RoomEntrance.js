import {isRetiredCarEntrance} from './entranceStyles.mjs';
import {recordedEntranceByRide} from './android-entrance-catalog.mjs';
import RecordedRoomEntrance from './RecordedRoomEntrance';
import CustomGiftEffect from './CustomGiftEffect';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Image,Platform,StyleSheet,View} from 'react-native';
import EntranceFilm from './EntranceFilm';
import EntranceBackdrop from './EntranceBackdrop';
import {entranceCinema,entranceApproach} from './entrance-cinema.mjs';
import EntranceRibbon from './EntranceRibbon';
import EntranceSound from './EntranceSound';
import {entranceScenes,entranceAsset,entrancePose,entranceSurface} from './entrance-scenes.mjs';

const asset=name=>({uri:'https://clipi-mainnet.liddawiw.workers.dev'+entranceAsset(name)});
export function useRoomEntrances(minimized,blocked){
  const [queue,setQueue]=useState([]);
  const add=people=>{
    if(minimized)return;
    const visible=people.filter(p=>!blocked.includes(p.uid)&&(!isRetiredCarEntrance(Number(p.ride))||p.ribbon)).map(p=>isRetiredCarEntrance(Number(p.ride))?{...p,ride:0}:p);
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
const light=require('./assets/entrances/light.png');
const colors={
  sport:'#FF7562',sedan:'#B0D4FF',jet:'#A1DBFF',balloon:'#FFC880',rocket:'#FF9854',dragon:'#FF794B',
  'midnight-glow':'#C39AFF','terrain-dust':'#BB963E','pearl-lights':'#EAEEFF',
  'blackout-flash':'#C1CBE8','blue-reflection':'#6CC3FF','gold-reflection':'#FFBE64',
  'speed-trail':'#FF827C','brake-skid':'#DCC2FF','wake':'#B6EFFF'
};
const ticks=Array.from({length:41},(_,index)=>index/40);

export function RoomEntrance(props){
  const ride=Number(props.person.ride);
  const cinema=entranceCinema(ride,{gift:props.gift}),[failed,setFailed]=useState(null);
  const attempt=failed?.ride===ride?failed.attempt:0;
  const [reduceMotion,setReduceMotion]=useState(null);
  useEffect(()=>{
    if(!cinema?.film)return;
    let live=true;
    AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(live)setReduceMotion(value);},()=>{if(live)setReduceMotion(false);});
    return ()=>{live=false;};
  },[cinema?.film]);
  const managed=props.person.managedEntrance;
  if(managed?.video&&/^\/owner-media\/[a-f0-9-]{36}$/i.test(managed.video))return <CustomGiftEffect
    gift={[null,null,null,null,'فاخر',null,null,{path:managed.video,mime:'video/mp4'}]}
    endpoint="https://clipi-mainnet.liddawiw.workers.dev" muted={props.muted} onDone={()=>props.onDone(props.person)}/>;
  if(cinema?.film&&reduceMotion===null&&Platform.OS==='android')return null;
  if(cinema?.recording&&!reduceMotion&&Platform.OS==='android'&&!attempt)
    return <RecordedRoomEntrance key={ride} {...props} recording={cinema.recording}
      onUnavailable={cinema.recording.roomGift?()=>setFailed({ride,attempt:1}):undefined}/>;
  const video=attempt===0?cinema:attempt===1&&cinema?.backupVideo?{...cinema,...cinema.backupVideo}:null;
  if(video?.film&&!video.recording&&!reduceMotion&&Platform.OS==='android')
    return <EntranceFilm key={ride+':'+attempt} {...props} scene={video} onFailure={()=>setFailed({ride,attempt:attempt+1})}/>;
  const recording=cinema?.fallback??recordedEntranceByRide[ride];
  return recording?<RecordedRoomEntrance {...props} recording={recording} cinema={cinema}/>:
    <AnimatedRoomEntrance {...props} cinema={cinema}/>;
}

function AnimatedRoomEntrance({person,host,muted,onDone,cinema,gift}){
  const ride=Number(person.ride),art=cinema?.road?null:entranceScenes[ride];
  const timeline=useRef(new Animated.Value(0)).current;
  const callback=useRef(onDone),entrant=useRef(person);
  callback.current=onDone;
  const [area,setArea]=useState(null),[loaded,setLoaded]=useState(false);
  const [soundReady,setSoundReady]=useState(false),[waitExpired,setWaitExpired]=useState(false);
  const depth=Boolean(cinema?.road);
  const poses=useMemo(()=>art?ticks.map(t=>{
    if(!depth)return entrancePose(art.poses,t);
    const p=entranceApproach(t);
    return [p.x,p.contact,p.width,0];
  }):null,[art,depth]);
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
  const artHeight=depth?Math.min(height,width/(royalAspect[ride]||2.1)):royal?width/royalAspect[ride]:height;
  const anchorX=depth?width/2:royal?art.contact[0]*width:width/2;
  const anchorY=depth?artHeight*.94:royal?art.contact[1]*artHeight:height/2;
  const surfaceY=sea?entranceSurface('royal-sea',0)*height:height*.69;
  const [rearX,rearY,frontX,frontY]=art?.contact?.slice(2)??[];
  const roadAngle=royal&&!sea?Math.atan2((entranceSurface(art.style,1)-entranceSurface(art.style,0))*height,width)*180/Math.PI:0;
  const tilt=depth||rearX===undefined?0:roadAngle-Math.atan2((frontY-rearY)*artHeight,(frontX-rearX)*width)*180/Math.PI;
  const color=cinema?.accent||colors[art?.effect??art?.style];
  const grounded=royal||art?.style==='sport'||art?.style==='sedan';
  const rocket=art?.style==='rocket',jet=art?.style==='jet';
  const sceneWidth=Math.min(width,height*1.25);
  const x=poses&&interpolate(poses.map(p=>p[0]*width));
  const y=poses&&interpolate(poses.map(p=>p[1]*height));
  const lightY=royal?0:grounded?sceneWidth*.19:0;
  const glow=interpolate([0,.36,.64,.53,0],[0,.18,.43,.75,1]);
  const reflection=interpolate([0,.67,.83,.52,0],[0,.20,.46,.77,1]);
  const trail=interpolate([0,.12,.04,.59,0],[0,.22,.55,.82,1]);

  return <View pointerEvents="none" testID={ready&&art?'room-entrance-'+ride:undefined} style={styles.overlay}
    onLayout={({nativeEvent:{layout:{width:w,height:h}}})=>{if(w>1&&h>1)setArea(old=>old?.w===w&&old?.h===h?old:{w,h});}}>
    {art&&<EntranceSound file={art.sound} active={ready} muted={muted} onReady={setSoundReady}/>}
    {area&&<>
      {art&&<>
        <EntranceBackdrop scene={cinema} progress={timeline}/>
        <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:'#080C17',opacity:interpolate([0,.42,.40,0],[0,.2,.76,1])}]}/>
        {sea&&!cinema&&<Animated.View style={[styles.water,{top:surfaceY,height:height-surfaceY,opacity:glow}]}>
          <Image accessible={false} source={asset(art.texture)} resizeMode="cover" style={StyleSheet.absoluteFillObject}/>
        </Animated.View>}
        <Animated.Image accessible={false} source={light} resizeMode="stretch"
          style={[styles.light,{tintColor:color,width:sceneWidth*1.34,height:sceneWidth*.83,
            left:-sceneWidth*.67,top:-sceneWidth*(royal ? .63 : .415),opacity:glow,
            transform:[{translateX:x},{translateY:y},
              {scale:interpolate([.72,1.12,1.24],[0,.48,1])}]}]}/>
        {grounded&&<Animated.Image accessible={false} source={light} resizeMode="stretch"
          style={[styles.light,{tintColor:color,width:sceneWidth*(sea ? 1.25 : .98),height:sceneWidth*(sea ? .16 : .075),
            left:-sceneWidth*(sea ? .72 : .49),top:lightY-sceneWidth*.023,opacity:reflection,
            transform:[{translateX:x},{translateY:y},{rotate:roadAngle+'deg'}]}]}/>}
        {(grounded||jet||rocket)&&<Animated.Image accessible={false} source={light} resizeMode="stretch"
          style={[styles.light,{tintColor:color,width:sceneWidth*.76,height:sceneWidth*(rocket ? .10 : .043),
            left:-sceneWidth*(rocket ? .48 : .69),top:lightY+sceneWidth*(rocket ? .30 : jet ? .04 : .013),opacity:trail,
            transform:[{translateX:x},{translateY:y},{rotate:(rocket ? -58 : jet ? -14 : roadAngle)+'deg'},
              {scaleX:interpolate([.70,.87,1.55],[0,.58,1])}]}]}/>}
        <Animated.Image accessible={false} resizeMode="contain" source={asset(art.image)} onLoadEnd={()=>setLoaded(true)}
          style={[styles.subject,{width,height:artHeight,top:0,left:0,transformOrigin:[anchorX,anchorY,0],
            opacity:interpolate([0,1,1,0],[0,.07,.91,1]),transform:[
            {translateX:interpolate(poses.map(p=>p[0]*width-anchorX))},
            {translateY:interpolate(poses.map(p=>p[1]*height-anchorY))},
            {rotate:interpolate(poses.map(p=>(p[3]+tilt)+'deg'))},{scale:interpolate(poses.map(p=>p[2]))}]}]}/>
      </>}
      {!gift&&<EntranceRibbon name={person.name} sku={person.ribbon} avatar={person.ribbonAvatar} role={host?'صاحب الغرفة':null} area={area} timeline={timeline}/>}
    </>}
  </View>;
}
const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:75,elevation:13,alignItems:'center',overflow:'hidden'},
  subject:{position:'absolute'},
  water:{position:'absolute',left:0,right:0,backgroundColor:'#091322',overflow:'hidden'},
  light:{position:'absolute'}
});

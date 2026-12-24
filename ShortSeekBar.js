import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {PanResponder,StyleSheet,View} from 'react-native';
import {Text} from './ControlSurface';

function clock(seconds){
  const whole=Math.floor(seconds);
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
}

export default function ShortSeekBar({playerRef,label}){
  const [duration,setDuration]=useState(0);
  const [position,setPosition]=useState(0);
  const [preview,setPreview]=useState(null);
  const width=useRef(0);
  const start=useRef(null);
  const latest=useRef(null);
  latest.current={duration,position};

  // Detach the seek controls before expo-video releases the player in passive cleanup.
  useLayoutEffect(()=>{
    const player=playerRef.current;
    if(!player)return;
    player.timeUpdateEventInterval=.2;
    function sync(time=player.currentTime,length=player.duration){
      // Expo Video on Android can report zero duration after a loop transition.
      // This bar is remounted when the source changes, so keep its last known duration.
      if(Number.isFinite(length)&&length>0)setDuration(length);
      setPosition(Number.isFinite(time)&&time>=0?time:0);
    }
    sync();
    const status=player.addListener('statusChange',()=>sync());
    const loaded=player.addListener('sourceLoad',({duration:length})=>sync(player.currentTime,length));
    const tick=player.addListener('timeUpdate',({currentTime})=>sync(currentTime));
    return ()=>{
      status.remove();
      loaded.remove();
      tick.remove();
      player.timeUpdateEventInterval=0;
    };
  },[playerRef]);

  function seek(time){
    const player=playerRef.current;
    if(!player||!latest.current.duration)return;
    const target=Math.max(0,Math.min(Math.max(0,latest.current.duration-.05),time));
    player.currentTime=target;
    setPosition(target);
  }

  const gesture=useMemo(()=>{
    const timeAt=x=>Math.max(0,Math.min(1,x/width.current))*latest.current.duration;
    return PanResponder.create({
      onStartShouldSetPanResponder:()=>width.current>0&&latest.current.duration>0,
      onPanResponderGrant:event=>{
        start.current=event.nativeEvent.locationX;
        setPreview(timeAt(start.current));
      },
      onPanResponderMove:(_,state)=>{
        if(start.current!==null)setPreview(timeAt(start.current+state.dx));
      },
      onPanResponderRelease:(_,state)=>{
        if(start.current!==null)seek(timeAt(start.current+state.dx));
        start.current=null;
        setPreview(null);
      },
      onPanResponderTerminate:()=>{start.current=null;setPreview(null);},
      onPanResponderTerminationRequest:()=>false,
    });
  },[playerRef]);

  const value=Math.min(duration,preview??position);
  const percent=duration?value/duration*100:0;
  const timeLabel=clock(value)+' / '+clock(duration);
  return <View style={styles.area} {...gesture.panHandlers}
    onLayout={event=>{width.current=event.nativeEvent.layout.width;}}
    accessible accessibilityRole="adjustable" accessibilityLabel={label}
    accessibilityState={{disabled:!duration}}
    accessibilityValue={{min:0,max:Math.ceil(duration),now:Math.floor(value),text:timeLabel}}
    accessibilityActions={[{name:'increment'},{name:'decrement'}]}
    onAccessibilityAction={({nativeEvent})=>seek(position+(nativeEvent.actionName==='increment'?5:-5))}>
    <View pointerEvents="none" style={styles.visual}>
      {duration>0&&<Text style={styles.time}>{timeLabel}</Text>}
      <View style={styles.track}>
        <View style={[styles.fill,{width:percent+'%'}]}/>
        <View style={[styles.thumb,{left:percent+'%'}]}/>
      </View>
    </View>
  </View>;
}

const styles=StyleSheet.create({
  area:{position:'absolute',bottom:0,left:14,right:14,height:32,justifyContent:'flex-end',paddingBottom:8,zIndex:3,direction:'ltr'},
  visual:{justifyContent:'center'},
  track:{height:3,borderRadius:2,backgroundColor:'#ffffff66'},
  fill:{height:3,borderRadius:2,backgroundColor:'#d2ffed'},
  thumb:{position:'absolute',top:-3.5,marginLeft:-5,width:10,height:10,borderRadius:5,backgroundColor:'#d2ffed'},
  time:{position:'absolute',bottom:9,alignSelf:'center',color:'#fff',fontSize:12,fontVariant:['tabular-nums'],paddingHorizontal:8,paddingVertical:3,borderRadius:5,backgroundColor:'#000c'},
});

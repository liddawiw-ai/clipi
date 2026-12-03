import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,StyleSheet,View} from 'react-native';
import {Image} from 'expo-image';
import {royalFrames} from './premium-catalog.mjs';

const origin='https://clipi-mainnet.liddawiw.workers.dev/royal-frames/';
const aqua=new Set(['naval-crown','silver-sapphire']);
const green=new Set(['jade','emerald-crown']);

export default function RoyalFrame({id,size,children,animate=true}){
  const [reduced,setReduced]=useState(true);
  const [failed,setFailed]=useState(false),[ready,setReady]=useState(false);
  useEffect(()=>{
    if(!animate)return;
    let current=true;
    AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(current)setReduced(value);}).catch(()=>{});
    const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);
    return ()=>{current=false;listener.remove();};
  },[animate]);
  useEffect(()=>{setFailed(false);setReady(false);},[id,animate,reduced]);

  const artwork=royalFrames.includes(id);
  const turn=useRef(new Animated.Value(0)).current;
  const showLight=artwork&&ready&&!failed&&animate&&!reduced;
  useEffect(()=>{
    if(!showLight)return;
    const animation=Animated.loop(Animated.timing(turn,{
      toValue:1,duration:3400,easing:Easing.linear,useNativeDriver:true,isInteraction:false
    }));
    animation.start();
    return ()=>{animation.stop();turn.setValue(0);};
  },[showLight,turn]);
  const still=!animate||reduced||failed;
  const tone=green.has(id)?'#77F4BE':aqua.has(id)?'#AADFFF':id==='ember-dragon-frame'?'#FFA67D':'#FBD47B';
  return <View collapsable={false} testID={ready&&!failed?'royal-frame-ready-'+id:undefined} style={{width:size,height:size,position:'relative'}}>
    <View style={[s.portrait,{borderColor:tone,borderWidth:artwork&&!failed?0:2}]}>
      {children}
    </View>
    {artwork&&<Image accessible={false} pointerEvents="none" style={StyleSheet.absoluteFillObject}
      source={{uri:origin+id+(still?'-still':'')+'.webp'}} contentFit="contain" autoplay={!still}
      cachePolicy="disk" onLoad={()=>setReady(true)} onError={()=>setFailed(true)}/>}
    {showLight&&<Animated.View pointerEvents="none" accessible={false}
      style={[s.orbit,{transform:[{rotate:turn.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]}]}>
      <View style={[s.glint,{backgroundColor:tone,width:Math.max(2,size*.06),height:Math.max(2,size*.04),top:'8%',right:'17%'}]}/>
      <View style={[s.glint,{backgroundColor:'#FFF9DE',width:Math.max(2,size*.035),height:Math.max(2,size*.035),bottom:'8%',left:'17%'}]}/>
    </Animated.View>}
  </View>;
}

const s=StyleSheet.create({
  orbit:{position:'absolute',left:'17%',top:'17%',width:'66%',height:'66%'},
  glint:{position:'absolute',borderRadius:99,shadowColor:'#FFF9DE',shadowOpacity:1,shadowRadius:4,elevation:2},
  portrait:{position:'absolute',left:'21%',top:'21%',width:'58%',height:'58%',borderRadius:1000,overflow:'hidden',
    justifyContent:'center',alignItems:'center',backgroundColor:'#281A37'}
});

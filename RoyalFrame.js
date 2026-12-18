import {animatedShopFramePath,isAnimatedShopFrame,shopFrameArtwork,shopFramePortrait} from './shop-catalog.mjs';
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

  const artwork=royalFrames.includes(id),shop=shopFrameArtwork(id);
  const movingFrame=isAnimatedShopFrame(id);
  const orbit=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(!animate||reduced||!artwork||failed)return;
    const spin=Animated.loop(Animated.timing(orbit,{toValue:1,duration:3400,easing:Easing.linear,
      useNativeDriver:true,isInteraction:false}));
    spin.start();
    return ()=>{spin.stop();orbit.setValue(0);};
  },[animate,reduced,artwork,failed,orbit]);
  const still=!animate||reduced||failed;
  const tone=id==='frame-silver'?'#D8F7FF':id==='royal-violet'?'#DEAEFF':green.has(id)?'#77F4BE':aqua.has(id)?'#AADFFF':id==='ember-dragon-frame'?'#FFA67D':'#FBD47B';
  return <View collapsable={false} testID={ready&&!failed?'royal-frame-ready-'+id:undefined} style={{width:size,height:size,position:'relative'}}>
    <View style={[s.portrait,id==='frame-silver'&&s.silver,id==='royal-violet'&&s.violet,shopFramePortrait(id),{borderColor:tone,borderWidth:artwork&&!failed?0:2}]}>
      {children}
    </View>
    {artwork&&<Image accessible={false} pointerEvents="none" style={StyleSheet.absoluteFillObject}
      source={{uri:movingFrame?'https://clipi-mainnet.liddawiw.workers.dev'+animatedShopFramePath(id,still):shop?'https://clipi-mainnet.liddawiw.workers.dev'+shop:origin+id+(still?'-still':'')+'.webp'}} contentFit="contain" autoplay={!still}
      cachePolicy="disk" onLoad={()=>setReady(true)} onError={()=>setFailed(true)}/>}
    {artwork&&ready&&!still&&!movingFrame&&<Animated.View pointerEvents="none" style={[s.orbit,{
      transform:[{rotate:orbit.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]
    }]}>
      <View style={[s.glint,{top:'11%',left:'82%',width:size*.075,height:size*.075,backgroundColor:tone}]}/>
      <View style={[s.glint,{bottom:'11%',right:'82%',width:size*.045,height:size*.045,backgroundColor:'#FFFBEA'}]}/>
    </Animated.View>}
  </View>;
}

const s=StyleSheet.create({
  orbit:{position:'absolute',top:'17%',left:'17%',width:'66%',height:'66%'},
  glint:{position:'absolute',borderColor:'#FFFBEA',borderWidth:1,borderRadius:1000},
  silver:{left:'16%',top:'16%',width:'68%',height:'68%'},
  violet:{left:'23%',top:'23%',width:'54%',height:'62%'},
  portrait:{position:'absolute',left:'21%',top:'21%',width:'58%',height:'58%',borderRadius:1000,overflow:'hidden',
    justifyContent:'center',alignItems:'center',backgroundColor:'#281A37'}
});

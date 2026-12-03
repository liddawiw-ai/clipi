import React,{useEffect,useState} from 'react';
import {AccessibilityInfo,StyleSheet,View} from 'react-native';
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
  const still=!animate||reduced||failed;
  const tone=green.has(id)?'#77F4BE':aqua.has(id)?'#AADFFF':id==='ember-dragon-frame'?'#FFA67D':'#FBD47B';
  return <View collapsable={false} testID={ready&&!failed?'royal-frame-ready-'+id:undefined} style={{width:size,height:size,position:'relative'}}>
    <View style={[s.portrait,{borderColor:tone,borderWidth:artwork&&!failed?0:2}]}>
      {children}
    </View>
    {artwork&&<Image accessible={false} pointerEvents="none" style={StyleSheet.absoluteFillObject}
      source={{uri:origin+id+(still?'-still':'')+'.webp'}} contentFit="contain" autoplay={!still}
      cachePolicy="disk" onLoad={()=>setReady(true)} onError={()=>setFailed(true)}/>}
  </View>;
}

const s=StyleSheet.create({
  portrait:{position:'absolute',left:'21%',top:'21%',width:'58%',height:'58%',borderRadius:1000,overflow:'hidden',
    justifyContent:'center',alignItems:'center',backgroundColor:'#281A37'}
});

import React,{useEffect,useRef} from 'react';
import {Animated,Image,View,StyleSheet,Easing} from 'react-native';
export default function WelcomeScreen({onDone}){
  const progress=useRef(new Animated.Value(0)).current,done=useRef(onDone);
  done.current=onDone;
  useEffect(()=>{
    const animation=Animated.timing(progress,{toValue:1,duration:3500,easing:Easing.linear,useNativeDriver:false});
    animation.start();
    const timer=setTimeout(()=>done.current(),3500);
    return ()=>{clearTimeout(timer);animation.stop();};
  },[progress]);
  return <View accessible accessibilityLabel="clipi · Live & Clips" style={{flex:1,backgroundColor:'#16312e'}}>
    <Image source={require('./assets/welcome-clipi.jpg')} resizeMode="cover" style={[StyleSheet.absoluteFillObject,{width:'100%',height:'100%'}]}/>
    <View style={{position:'absolute',bottom:32,left:30,right:30,height:4,backgroundColor:'#555'}}><Animated.View style={{height:4,backgroundColor:'#e8cb89',width:progress.interpolate({inputRange:[0,1],outputRange:['0%','100%']})}}/></View>
  </View>;
}

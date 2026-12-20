import React from 'react';
import {Animated,Image,StyleSheet,View} from 'react-native';

export default function EntranceBackdrop({scene,progress}){
 if(!scene)return null;
 const opacity=progress.interpolate({inputRange:[0,.16,.81,1],outputRange:[0,.94,.94,0]});
 const scale=progress.interpolate({inputRange:[0,1],outputRange:[1,1.12]});
 return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{opacity,transform:[{scale}]}]}>
  <Image accessible={false} source={{uri:'https://clipi-mainnet.liddawiw.workers.dev'+scene.image}}
   resizeMode="cover" style={StyleSheet.absoluteFillObject}/>
  <View style={[StyleSheet.absoluteFillObject,{backgroundColor:scene.accent,opacity:.09}]}/>
 </Animated.View>;
}

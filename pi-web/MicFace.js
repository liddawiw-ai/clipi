import {ManagedFrame} from './ManagedCosmetics';
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import RoyalFrame from './RoyalFrame';
import {hasRoyalFrame} from './premium-catalog.mjs';
import {theme} from './ClipiTheme';

export default function MicFace({main, compact, person, host, locked, approvalOnly, speaking}) {
  const frame=person?.premiumFrame,ornate=hasRoyalFrame(frame);
  const portrait=person?.avatar?.startsWith('data:image/');
  const face=portrait?<img alt="" src={person.avatar} className="clipi-mic-portrait"/>:
    person?.avatar?<Text style={[s.avatar,ornate&&s.frameText]}>{person.avatar}</Text>:
    person?.name?<Text style={[s.initial,ornate&&s.frameText]}>{Array.from(person.name.trim())[0]}</Text>:
    (locked||approvalOnly?<Text style={s.emptyGlyph}>{locked?'🔒':'🛋️'}</Text>:
      <View style={s.emptyCross}>
        <View style={[s.crossLine,s.crossHorizontal]}/>
        <View style={[s.crossLine,s.crossVertical]}/>
      </View>);
  return <View pointerEvents="none" style={[s.seat, main&&s.main, compact&&s.compact, person?s.occupied:s.empty,
    host&&s.host, speaking&&s.live, (person?.frame||frame==='crown')&&s.frame, frame==='jade'&&s.jade,ornate&&s.ornate]}>
    {person?.managedFrame?<ManagedFrame frame={person.managedFrame}>{face}</ManagedFrame>:ornate?<RoyalFrame id={frame} className="royal-mic-frame">{face}</RoyalFrame>:face}
    {!!person && <View style={[s.status, speaking && s.speaking]}/>}
  </View>;
}

const s = StyleSheet.create({
  seat:{width:59,height:59,borderRadius:30,borderWidth:1,borderColor:'#AFCABD',backgroundColor:theme.paper,alignItems:'center',justifyContent:'center'},
  compact:{width:38,height:38,borderRadius:19},
  main:{width:76,height:76,borderRadius:38},
  occupied:{backgroundColor:theme.mint,borderWidth:2,borderColor:'#79AD97'},
  host:{backgroundColor:theme.sand,borderColor:theme.brass},
  live:{borderColor:theme.accent},frame:{borderColor:theme.brass,borderWidth:3},
  jade:{borderColor:'#83dab1',borderWidth:3},ornate:{backgroundColor:'transparent',borderWidth:0},frameText:{fontSize:13,color:'#fff1c8'},
  crown:{fontSize:32,color:theme.gold},
  avatar:{fontSize:22},initial:{fontSize:22,fontWeight:'700',color:theme.accent},
  empty:{backgroundColor:'rgba(150, 205, 244, 0.58)',borderColor:'rgba(108, 168, 213, 0.68)'},
  emptyCross:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},
  crossLine:{position:'absolute',backgroundColor:'rgba(53, 103, 151, 0.28)'},
  crossHorizontal:{left:0,right:0,height:1},
  crossVertical:{top:0,bottom:0,width:1},
  emptyGlyph:{fontSize:25,lineHeight:30,color:'#fff',fontWeight:'800',textShadowColor:'#173e38',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  status:{position:'absolute',right:0,bottom:1,width:10,height:10,borderRadius:5,backgroundColor:'#899B91',borderWidth:2,borderColor:theme.paper},
  speaking:{backgroundColor:theme.accent},
});

import {ManagedFrame} from './ManagedCosmetics';
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import RoyalFrame from './RoyalFrame';
import {hasRoyalFrame} from './premium-catalog.mjs';
import {theme} from './ClipiTheme';

export default function MicFace({main, compact, person, host, locked, approvalOnly, speaking, micEnabled}) {
  const frame=person?.premiumFrame,ornate=hasRoyalFrame(frame);
  const portrait=person?.avatar?.startsWith('data:image/');
  const face=portrait?<img alt="" src={person.avatar} data-clipi-shareable-image className="clipi-mic-portrait"/>:
    person?.avatar?<Text style={[s.avatar,ornate&&s.frameText]}>{person.avatar}</Text>:
    person?.name?<Text style={[s.initial,ornate&&s.frameText]}>{Array.from(person.name.trim())[0]}</Text>:
    (locked||approvalOnly?<Text style={s.emptyGlyph}>{locked?'🔒':'🛋️'}</Text>:
      <Text style={s.emptyPlus} accessibilityElementsHidden importantForAccessibility="no">+</Text>);
  function actualBadge(){return person&&<View style={[s.status,speaking&&s.speaking,host&&s.hostBadge]}><Text style={s.statusGlyph}>{host?'♛':speaking?'▥':micEnabled?'♪':'⊘'}</Text></View>}
  return <View pointerEvents="none" dataSet={{royalMic:compact?'compact':main?'host':'guest',speaking:!!speaking,occupied:!!person}} style={[s.seat, main&&s.main, compact&&s.compact, person?s.occupied:s.empty,
    host&&s.host, speaking&&s.live, (person?.frame||frame==='crown')&&s.frame, frame==='jade'&&s.jade,ornate&&s.ornate]}>
    {person?.managedFrame?<ManagedFrame frame={person.managedFrame}>{face}</ManagedFrame>:ornate?<RoyalFrame id={frame} className="royal-mic-frame">{face}</RoyalFrame>:face}
    {actualBadge()}
  </View>;
}

const s = StyleSheet.create({
  seat:{width:64,height:64,borderRadius:32,borderWidth:1,borderColor:'#AFCABD',backgroundColor:'#1c4642',alignItems:'center',justifyContent:'center'},
  compact:{width:38,height:38,borderRadius:19},
  main:{width:81,height:81,borderRadius:41},
  occupied:{backgroundColor:'#315b55',borderWidth:2,borderColor:'#cfb16f'},
  host:{backgroundColor:'#315b55',borderColor:'#e8c87f'},
  live:{borderColor:'#8affc9'},frame:{borderColor:theme.brass,borderWidth:3},
  jade:{borderColor:'#83dab1',borderWidth:3},ornate:{backgroundColor:'transparent',borderWidth:0},frameText:{fontSize:13,color:'#fff1c8'},
  crown:{fontSize:32,color:theme.gold},
  avatar:{fontSize:22},initial:{fontSize:22,fontWeight:'700',color:'#fff0c9'},
  empty:{backgroundColor:'rgba(102,152,136,.23)',borderColor:'rgba(205,200,153,.64)'},
  emptyPlus:{color:'#e4d5a2',fontSize:24,lineHeight:24,fontWeight:'700',textAlign:'center'},
  emptyGlyph:{fontSize:25,lineHeight:30,color:'#fff',fontWeight:'800',textShadowColor:'#173e38',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  status:{position:'absolute',right:0,bottom:1,width:20,height:20,borderRadius:10,backgroundColor:'#183e3d',borderWidth:1,borderColor:'#b8dacc',alignItems:'center',justifyContent:'center'},
  speaking:{backgroundColor:'#68dcb0'},hostBadge:{backgroundColor:'#d9b86e'},statusGlyph:{fontSize:12,color:'#fff',fontWeight:'800'},
});

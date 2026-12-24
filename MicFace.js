import React from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {Text} from './ControlSurface';
import RoyalFrame from './RoyalFrame';
import {hasRoyalFrame} from './premium-catalog.mjs';
import {theme} from './ClipiTheme';

export default function MicFace({main, person, host, locked, approvalOnly, speaking,compact}) {
  const portrait = person?.avatar?.startsWith('data:image/');
  const royal=hasRoyalFrame(person?.premiumFrame);
  return <View pointerEvents="none" style={[s.seat, main && s.main, compact && s.compact, person ? s.occupied : s.empty,
    host && s.host, speaking && s.live, person?.frame && s.frame, royal&&s.royalSeat]}>
    {royal?<RoyalFrame id={person.premiumFrame} size={compact?42:main?76:59}>
      {portrait?<Image source={{uri:person.avatar}} style={s.royalPortrait}/>:
        <Text style={s.royalInitial}>{person?.avatar||Array.from(person?.name?.trim()||'👤')[0]}</Text>}
    </RoyalFrame>:portrait ? <Image source={{uri:person.avatar}} style={s.photo}/> : person?.avatar ?
      <Text style={s.avatar}>{person.avatar}</Text> : person?.name ?
      <Text style={s.initial}>{Array.from(person.name.trim())[0]}</Text> : (locked||approvalOnly?<Text style={s.emptyGlyph}>{locked?'🔒':'🛋️'}</Text>:
      <View style={s.emptyCross}>
        <View style={[s.crossLine,s.crossHorizontal]}/>
        <View style={[s.crossLine,s.crossVertical]}/>
      </View>)}
    {!!person && <View style={[s.status, speaking && s.speaking]}/>}
  </View>;
}

const s = StyleSheet.create({
  royalSeat:{borderWidth:0,backgroundColor:'transparent'},royalPortrait:{width:'100%',height:'100%'},
  royalInitial:{fontSize:18,color:'#FFF4DD',fontWeight:'700'},
  seat:{width:59,height:59,borderRadius:30,borderWidth:1,borderColor:'#AFCABD',backgroundColor:theme.paper,alignItems:'center',justifyContent:'center'},
  main:{width:76,height:76,borderRadius:38},
  compact:{width:42,height:42,borderRadius:21},
  occupied:{backgroundColor:theme.mint,borderWidth:2,borderColor:'#79AD97'},
  host:{backgroundColor:theme.sand,borderColor:theme.brass},
  live:{borderColor:theme.accent},frame:{borderColor:theme.brass,borderWidth:3},
  photo:{width:'90%',height:'90%',borderRadius:40},crown:{fontSize:32,color:theme.gold},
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

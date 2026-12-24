import React,{useEffect,useRef} from 'react';
import {Animated,Image,StyleSheet,View} from 'react-native';
import {Text} from './ControlSurface';
import RoyalFrame from './RoyalFrame';
import {hasRoyalFrame} from './premium-catalog.mjs';
import {royalRoom as r} from './royal-room-ui.mjs';

export default function MicFace({main, person, host, locked, approvalOnly, speaking,compact,muted=false}) {
  const portrait=person?.avatar?.startsWith('data:image/');
  const royal=hasRoyalFrame(person?.premiumFrame);
  const pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(!speaking){pulse.setValue(0);return;}
    const animation=Animated.loop(Animated.sequence([
      Animated.timing(pulse,{toValue:1,duration:840,useNativeDriver:true}),
      Animated.timing(pulse,{toValue:0,duration:80,useNativeDriver:true}),
    ]));
    animation.start();
    return ()=>{animation.stop();pulse.setValue(0)};
  },[speaking,pulse]);
  return <View pointerEvents="none" style={[s.seat,main&&s.main,compact&&s.compact,
    person?s.occupied:s.empty,host&&s.host,person?.frame&&s.frame,speaking&&s.live,royal&&s.royalSeat]}>
    {speaking&&<Animated.View testID="royal-speaking-pulse" style={[s.pulse,{opacity:pulse.interpolate({inputRange:[0,1],outputRange:[.55,0]}),transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.17]})}]}]}/>}
    {!person&&<View style={s.glassLight}/>}
    {royal?<RoyalFrame id={person.premiumFrame} size={compact?42:main?76:59}>
      {portrait?<Image source={{uri:person.avatar}} style={s.royalPortrait}/>:
        <Text style={s.royalInitial}>{person?.avatar||Array.from(person?.name?.trim()||'👤')[0]}</Text>}
    </RoyalFrame>:portrait?<Image source={{uri:person.avatar}} style={s.photo}/>:person?.avatar?
      <Text style={s.avatar}>{person.avatar}</Text>:person?.name?
      <Text style={s.initial}>{Array.from(person.name.trim())[0]}</Text>:(locked||approvalOnly?<Text style={s.emptyGlyph}>{locked?'🔒':'🛋️'}</Text>:
      <View style={s.emptyCross}><View style={[s.crossLine,s.crossHorizontal]}/><View style={[s.crossLine,s.crossVertical]}/></View>)}
    {!!person&&<View style={[s.status,host&&s.hostStatus,speaking&&!host&&s.speaking]}>
      <Text style={[s.statusGlyph,host&&s.crownGlyph,speaking&&!host&&s.speakingGlyph]}>{host?'♛':speaking?'≋':muted?'🔇':'🎙'}</Text>
    </View>}
  </View>;
}
const s=StyleSheet.create({
  royalSeat:{borderWidth:0,backgroundColor:'transparent'},royalPortrait:{width:'100%',height:'100%'},
  royalInitial:{fontSize:18,color:'#FFF4DD',fontWeight:'700'},
  seat:{width:61,height:61,borderRadius:31,borderWidth:1.5,borderColor:r.outline,backgroundColor:'#163B3B',alignItems:'center',justifyContent:'center'},
  main:{width:77,height:77,borderRadius:39},compact:{width:42,height:42,borderRadius:21},
  occupied:{borderWidth:2,borderColor:'#CDAB66',backgroundColor:'#203D3D'},host:{borderWidth:2.5,borderColor:r.gold,backgroundColor:'#304D43'},
  frame:{borderColor:r.gold,borderWidth:3},live:{borderColor:r.mint},
  pulse:{...StyleSheet.absoluteFillObject,borderRadius:44,borderWidth:2,borderColor:r.mint},
  photo:{width:'89%',height:'89%',borderRadius:40},avatar:{fontSize:22,color:r.white},initial:{fontSize:22,fontWeight:'700',color:r.gold},
  empty:{backgroundColor:'#D7EFE316',borderColor:'#CAC29C77'},glassLight:{position:'absolute',top:'5%',left:'12%',right:'12%',height:'37%',borderRadius:25,backgroundColor:'#F0F8E813'},
  emptyCross:{width:24,height:24,alignItems:'center',justifyContent:'center'},
  crossLine:{position:'absolute',backgroundColor:r.gold,borderRadius:2},
  crossHorizontal:{width:16,height:2.5},crossVertical:{width:2.5,height:16},
  emptyGlyph:{fontSize:21,lineHeight:28,color:r.gold,fontWeight:'800'},
  status:{position:'absolute',left:-2,bottom:-1,width:19,height:19,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:'#143B38',borderWidth:1,borderColor:'#B5D5C5'},
  hostStatus:{backgroundColor:r.gold,borderColor:'#FFEBC1',width:21,height:21,borderRadius:11},
  speaking:{backgroundColor:r.mint,borderColor:r.mint},
  statusGlyph:{fontSize:10,color:r.white,fontWeight:'800'},crownGlyph:{fontSize:15,color:'#493B1B'},speakingGlyph:{fontSize:14,color:'#124333'}
});

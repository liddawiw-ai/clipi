import React from 'react';
import {Animated,Image,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {wheelSectorAngle} from './greedy-room-rules.mjs';

// Existing sector IDs, starting at the arrow and moving clockwise around the artwork.
export const vegetableWheelSlots=Object.freeze([2,1,4,3,0,5,6,7]);

const frame=require('./assets/room-vegetable-wheel-frame.webp');
const disk=require('./assets/room-vegetable-wheel-disk.webp');
const artWidth=1152,artHeight=1536,centerX=576,centerY=581,diskRadius=444;

export default function VegetableWheel({size,angle,foods,stakes,enabled,onChoose,label,format}){
  const scale=size/artWidth;
  const touchSize=size*.19;
  return <View style={[styles.wheel,{width:size,height:artHeight*scale}]}>
    <Animated.View style={{position:'absolute',width:2*diskRadius*scale,height:2*diskRadius*scale,
      left:(centerX-diskRadius)*scale,top:(centerY-diskRadius)*scale,transform:[{rotate:angle}]}}>
      <Image accessible={false} pointerEvents="none" source={disk} resizeMode="stretch" style={styles.fill}/>
      {vegetableWheelSlots.map((sector,slot)=>{
        const [,,multiplier]=foods[sector];
        const stake=stakes[sector]||0;
        const radians=(wheelSectorAngle(slot,vegetableWheelSlots.length)-90)*Math.PI/180;
        const x=Math.cos(radians),y=Math.sin(radians);
        return <React.Fragment key={sector}>
          <TouchableOpacity testID={'room-wheel-food-'+sector} accessibilityRole="button" activeOpacity={1}
            accessibilityLabel={label(foods[sector][1])+' ×'+multiplier+(stake?' · '+format(stake):'')}
            disabled={!enabled} onPress={()=>onChoose(sector)}
            style={{position:'absolute',width:touchSize,height:touchSize,
              left:(diskRadius+x*317)*scale-touchSize/2,top:(diskRadius+y*317)*scale-touchSize/2}}/>
          {stake>0&&<View pointerEvents="none" style={[styles.stake,{width:touchSize,
            left:(diskRadius+x*217)*scale-touchSize/2,top:(diskRadius+y*217)*scale-10}]}>
            <Text testID={'room-wheel-stake-'+sector} numberOfLines={1} adjustsFontSizeToFit style={styles.stakeText}>{format(stake)}</Text>
          </View>}
        </React.Fragment>;
      })}
    </Animated.View>
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      <Image accessible={false} source={frame} resizeMode="stretch" style={styles.fill}/>
    </View>
  </View>;
}

const styles=StyleSheet.create({
  wheel:{position:'relative',alignSelf:'center',direction:'ltr'},
  fill:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  stake:{position:'absolute',alignItems:'center'},
  stakeText:{color:'#FFF3D0',backgroundColor:'#54270B',borderColor:'#E7A63F',borderWidth:1,
    borderRadius:9,paddingHorizontal:6,fontSize:11,fontWeight:'900',textAlign:'center',maxWidth:'100%'},
});

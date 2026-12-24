import React,{useRef,useState} from 'react';
import {PanResponder,ScrollView,StyleSheet,Switch,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {ui} from './interface-language.mjs';

export const defaultPhotoCaption={x:.5,y:.42,size:44,font:'bold',shade:false};
const fonts=[
  {id:'regular',label:'عادي',family:'sans-serif',weight:'400'},
  {id:'bold',label:'عريض',family:'sans-serif',weight:'700'},
  {id:'serif',label:'كلاسيكي',family:'serif',weight:'400'},
  {id:'mono',label:'ثابت العرض',family:'monospace',weight:'400'}
];
const sizes=[30,44,56,68];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function PhotoCaption({text,caption,width,height,onMove}){
  const [box,setBox]=useState({width:0,height:0});
  const [dragCenter,setDragCenter]=useState(null);
  const font=fonts.find(option=>option.id===caption.font)||fonts[1];
  const scale=width/720;
  const inset=8*scale;
  const halfWidth=Math.min(width/2,box.width/2+inset);
  const halfHeight=Math.min(height/2,box.height/2+inset);
  const left=clamp(dragCenter?.left??caption.x*width,halfWidth,width-halfWidth);
  const top=clamp(dragCenter?.top??caption.y*height,halfHeight,height-halfHeight);
  const current=useRef(null),start=useRef(null);
  current.current={left,top,width,height,halfWidth,halfHeight,onMove};
  const drag=useRef(PanResponder.create({
    onStartShouldSetPanResponder:()=>!!current.current.onMove,
    onPanResponderGrant:event=>{
      const {pageX,pageY}=event.nativeEvent;
      const {left,top}=current.current;
      start.current={pageX,pageY,left,top,position:null};
    },
    onPanResponderMove:event=>{
      const origin=start.current;
      if(!origin)return;
      const {pageX,pageY}=event.nativeEvent;
      const {width,height,halfWidth,halfHeight}=current.current;
      if(!Number.isFinite(pageX)||!Number.isFinite(pageY))return;
      origin.position={
        left:clamp(origin.left+pageX-origin.pageX,halfWidth,width-halfWidth),
        top:clamp(origin.top+pageY-origin.pageY,halfHeight,height-halfHeight)
      };
      setDragCenter(origin.position);
    },
    onPanResponderRelease:()=>{
      const {width,height,onMove}=current.current;
      const position=start.current?.position;
      if(position&&width&&height)onMove?.({x:position.left/width,y:position.top/height});
      start.current=null;setDragCenter(null);
    },
    onPanResponderTerminationRequest:()=>false,
    onPanResponderTerminate:()=>{start.current=null;setDragCenter(null);}
  })).current;
  if(!text?.trim()||!width||!height)return null;
  return <View pointerEvents={onMove?'auto':'none'} {...(onMove?drag.panHandlers:{})}
    onLayout={event=>{const {width,height}=event.nativeEvent.layout;setBox(previous=>previous.width===width&&previous.height===height?previous:{width,height});}}
    style={[s.caption,{transform:[{translateX:left-width/2},{translateY:top-box.height/2}],maxWidth:width*.88,
      borderRadius:16*scale,paddingHorizontal:14*scale,paddingVertical:9*scale},
      caption.shade&&s.shade]}>
    <Text allowFontScaling={false} numberOfLines={10} style={{color:'#fff',textAlign:'center',
      fontFamily:font.family,fontWeight:font.weight,fontSize:caption.size*scale,includeFontPadding:false}}>{text}</Text>
  </View>;
}

export function PhotoCaptionControls({caption,onChange}){
  return <View style={s.controls}>
    <View style={s.shadeRow}><Text style={s.label}>{ui('تظليل النص')}</Text>
      <Switch accessibilityLabel={ui('تظليل النص')} value={caption.shade} onValueChange={shade=>onChange({shade})}/></View>
    <Text style={s.label}>{ui('حجم الخط')}</Text>
    <View style={s.options}>{sizes.map(size=><Pressable key={size} accessibilityRole="button"
      accessibilityLabel={ui('حجم الخط')+' '+size} accessibilityState={{selected:caption.size===size}}
      onPress={()=>onChange({size})} style={[s.option,caption.size===size&&s.selected]}>
      <Text style={[s.label,{fontSize:Math.round(12+size/7)}]}>Aa</Text>
    </Pressable>)}</View>
    <Text style={s.label}>{ui('نوع الخط')}</Text>
    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={s.options}>
      {fonts.map(font=><Pressable key={font.id} accessibilityRole="button" accessibilityState={{selected:caption.font===font.id}}
        onPress={()=>onChange({font:font.id})} style={[s.option,caption.font===font.id&&s.selected]}>
        <Text style={[s.label,{fontFamily:font.family,fontWeight:font.weight}]}>{ui(font.label)}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

const s=StyleSheet.create({
  caption:{position:'absolute',top:0,alignSelf:'center'},
  shade:{backgroundColor:'rgba(0,0,0,.66)'},
  controls:{width:'100%',gap:4},
  shadeRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44},
  label:{color:'#fff',fontSize:14},
  options:{flexDirection:'row',gap:6},
  option:{justifyContent:'center',alignItems:'center',minHeight:44,minWidth:44,paddingHorizontal:10,
    borderRadius:8,borderWidth:1,borderColor:'#535b5b',backgroundColor:'#273030'},
  selected:{backgroundColor:'#79344f',borderColor:'#f7adca'}
});

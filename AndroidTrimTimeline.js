import React,{useEffect,useMemo,useRef,useState} from 'react';
import {PanResponder,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {Image} from 'expo-image';
import {createVideoPlayer} from 'expo-video';
import {ui} from './interface-language.mjs';

const frameCount=7;
const time=seconds=>{
  const tenths=Math.floor(seconds*10);
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths%600/10)).padStart(2,'0')+'.'+tenths%10;
};

export default function AndroidTrimTimeline({uri,range,busy,onChange,onPreview,onApply,onClose}){
  const [frames,setFrames]=useState([]);
  const [width,setWidth]=useState(0);
  const current=useRef();
  current.current={range,width,busy,onChange};
  const handles=useMemo(()=>['start','end'].map(edge=>{
    let origin=0;
    return PanResponder.create({
      onStartShouldSetPanResponder:()=>!current.current.busy&&current.current.width>0,
      onPanResponderGrant:()=>{origin=current.current.range[edge];},
      onPanResponderMove:(_,gesture)=>{
        const {range:value,width:trackWidth,onChange:update}=current.current;
        update(edge,origin+gesture.dx/trackWidth*value.duration);
      },
    }).panHandlers;
  }),[]);
  const {duration,start,end}=range;
  useEffect(()=>{
    const decoder=createVideoPlayer(uri);
    let live=true,images=[];
    decoder.generateThumbnailsAsync(Array.from({length:frameCount},(_,i)=>(i+.5)*duration/frameCount),{maxWidth:100,maxHeight:80})
      .then(result=>{
        if(live){images=result;setFrames(result);}
        else result.forEach(frame=>frame.release?.());
      }).catch(()=>{});
    return()=>{live=false;images.forEach(frame=>frame.release?.());decoder.release();};
  },[uri,duration]);
  const valid=end-start<=180;
  const edgeLabels=['بداية الفيديو','نهاية الفيديو'];
  return <View style={s.dock}>
    <View style={s.row}><Text style={s.label}>{ui('قص الفيديو')}</Text><Text style={s.label}>{time(start)} – {time(end)}</Text><Text style={s.label}>{time(end-start)}</Text></View>
    <View style={s.track} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
      <View pointerEvents="none" style={s.frames}>
        {Array.from({length:frameCount},(_,i)=><View key={i} style={s.frame}>{!!frames[i]&&<Image source={frames[i]} contentFit="cover" style={StyleSheet.absoluteFill}/>}</View>)}
      </View>
      <View pointerEvents="none" style={[s.selection,{left:width*start/duration,right:width*(1-end/duration)}]}/>
      {['start','end'].map((edge,i)=><View key={edge} {...handles[i]} accessible accessibilityRole="adjustable"
        accessibilityLabel={ui(edgeLabels[i])} accessibilityState={{disabled:busy}}
        accessibilityValue={{text:time(range[edge])}} accessibilityActions={[{name:'increment'},{name:'decrement'}]}
        onAccessibilityAction={({nativeEvent})=>{if(!busy)onChange(edge,range[edge]+(nativeEvent.actionName==='increment'?.5:-.5));}}
        style={[s.handle,{left:Math.max(0,Math.min(width-24,width*range[edge]/duration-12))}]}><View style={s.grip}/></View>)}
    </View>
    {!valid&&<Text style={s.label}>{ui('اختر جزءًا مدته ثلاث دقائق أو أقل.')}</Text>}
    <View style={s.row}>
      <TrimAction label="معاينة القص" disabled={busy||!valid} onPress={onPreview}/>
      <TrimAction primary label="تطبيق القص" disabled={busy||!valid} onPress={onApply}/>
      <TrimAction label="إلغاء" disabled={busy} onPress={onClose}/>
    </View>
  </View>;
}
function TrimAction({label,disabled,onPress,primary}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,primary&&s.primary,disabled&&s.disabled]}>
    <Text style={primary?s.primaryText:s.label}>{ui(label)}</Text>
  </Pressable>;
}
const s=StyleSheet.create({
  dock:{position:'absolute',bottom:0,left:0,right:0,gap:7,padding:10,backgroundColor:'#0b1727ed'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5},
  label:{color:'white',fontWeight:'700',fontSize:12,fontVariant:['tabular-nums']},
  track:{height:54,justifyContent:'center',direction:'ltr'},frames:{height:44,flexDirection:'row',overflow:'hidden',borderRadius:7},
  frame:{flex:1,backgroundColor:'#314a59',borderRightWidth:1,borderColor:'#13222c'},
  selection:{position:'absolute',top:3,bottom:3,borderWidth:2,borderColor:'#77e6d0',borderRadius:5},
  handle:{position:'absolute',top:0,bottom:0,width:24,borderRadius:6,backgroundColor:'#77e6d0',alignItems:'center',justifyContent:'center'},
  grip:{height:19,width:3,borderRadius:2,backgroundColor:'#20413f'},
  button:{flex:1,minHeight:42,borderRadius:9,backgroundColor:'#243947',alignItems:'center',justifyContent:'center'},
  primary:{backgroundColor:'#77e6d0'},primaryText:{color:'#102a2a',fontSize:12,fontWeight:'800'},disabled:{opacity:.45},
});

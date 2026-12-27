import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,PanResponder,Platform,ScrollView,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {ui} from './interface-language.mjs';
import {CaptureDevice,pickPhotos} from './CaptureDevice';
import {CameraTool,CameraTextEditor} from './CaptureTools';
import {pickShort,releaseDraft} from './ShortMedia';
import {Overlay} from './Album';

function Mode({label,active,disabled,onPress}){
  return <Pressable accessibilityRole={active===undefined?"button":"tab"} accessibilityLabel={ui(label)} accessibilityState={{selected:active,disabled}}
    disabled={disabled} onPress={onPress} style={s.mode}>
    <Text style={[s.modeLabel,active&&s.activeLabel]}>{ui(label)}</Text>
    <View style={[s.indicator,active&&s.activeIndicator]}/>
  </Pressable>;
}

const zoomSteps=Array.from({length:30},(_,index)=>2+index/4);
const boundZoom=value=>Math.max(0,Math.min(1,value));

function ZoomControl({value,onChange,disabled}){
  const latest=useRef(null),touch=useRef(null);
  const [width,setWidth]=useState(0);
  latest.current={value,onChange,width,disabled};
  const drag=useRef(PanResponder.create({
    onStartShouldSetPanResponder:()=>!latest.current.disabled&&latest.current.width>0,
    onPanResponderGrant:event=>{
      const {locationX,pageX}=event.nativeEvent;
      touch.current={locationX,pageX};
      latest.current.onChange(boundZoom(locationX/latest.current.width));
    },
    onPanResponderMove:event=>{
      if(!touch.current)return;
      const x=touch.current.locationX+event.nativeEvent.pageX-touch.current.pageX;
      latest.current.onChange(boundZoom(x/latest.current.width));
    },
    onPanResponderTerminationRequest:()=>false,
    onPanResponderRelease:()=>{touch.current=null;},
    onPanResponderTerminate:()=>{touch.current=null;}
  })).current;
  return <View accessible accessibilityRole="adjustable" accessibilityLabel={ui('تقريب الكاميرا')}
    accessibilityState={{disabled}} accessibilityValue={{min:0,max:100,now:Math.round(value*100)}}
    accessibilityActions={[{name:'increment'},{name:'decrement'}]}
    onAccessibilityAction={event=>{if(!disabled)onChange(boundZoom(value+(event.nativeEvent.actionName==='increment'?.1:-.1)));}}
    onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={[s.zoom,disabled&&s.disabled]} {...drag.panHandlers}>
    <View pointerEvents="none" style={s.zoomTrack}>
      {zoomSteps.map((height,index)=><View key={index} style={[s.zoomStep,{height},index/zoomSteps.length<value&&s.zoomFilled]}/>)}
      <View style={s.zoomThumbWrap}><View style={[s.zoomThumb,{transform:[{translateX:(value-.5)*Math.max(0,width-14)}]}]}/></View>
    </View>
  </View>;
}

export default function CaptureStudio({backAction,onMedia,onClose,hasDraft,onRestore,onEffects,onLive,onMoment,onMusic,musicSelected,modalOpen}){
  const [mode,setMode]=useState('short'),[facing,setFacing]=useState('user'),[muted,setMuted]=useState(false),[torch,setTorch]=useState(false);
  const [device,setDevice]=useState({recording:false,torch:false,audio:true}),[seconds,setSeconds]=useState(0);
  const [zoom,setZoom]=useState(0);
  const [delay,setDelay]=useState(0),[countdown,setCountdown]=useState(0),[album,setAlbum]=useState(false);
  const countdownTimer=useRef(null);
  const maxDuration=mode==='short'?60:180;
  const [loading,setLoading]=useState(false),[error,setError]=useState('');
  const [text,setText]=useState(''),[writing,setWriting]=useState(false);
  const control=useRef(null),lock=useRef(false),live=useRef(true),current=useRef({});
  useEffect(()=>{
    live.current=true;
    const subscription=AppState.addEventListener('change',state=>{
      if(state==='background'&&countdownTimer.current)cancelCountdown();
    });
    return ()=>{live.current=false;clearInterval(countdownTimer.current);subscription.remove();};
  },[]);
  useEffect(()=>{
    if(!device.recording){setSeconds(0);return;}
    const start=Date.now(),timer=setInterval(()=>setSeconds(Math.min(maxDuration,Math.floor((Date.now()-start)/1000))),200);
    return ()=>clearInterval(timer);
  },[device.recording,maxDuration]);
  const unavailable=loading||device.processing||device.starting||device.recording||writing||!!countdown||modalOpen;
  function deliver(media){
    if(live.current)onMedia(media,text);
    else releaseDraft(media);
  }
  async function gallery(nextMode){
    if(lock.current||unavailable)return;
    setAlbum(false);lock.current=true;setLoading(true);setError('');
    try{
      const media=await (nextMode==='photos'?pickPhotos():pickShort());
      if(media)deliver(media);
    }catch(e){if(live.current)setError(e.message);}
    finally{lock.current=false;if(live.current)setLoading(false);}
  }
  function cancelCountdown(){
    clearInterval(countdownTimer.current);
    countdownTimer.current=null;setCountdown(0);
  }
  function shutter(){
    setError('');
    if(countdownTimer.current){cancelCountdown();return;}
    setAlbum(false);
    const capture=()=>Promise.resolve(control.current?.()).catch(e=>{if(live.current)setError(e.message);});
    if(!delay||device.recording){void capture();return;}
    const deadline=Date.now()+delay*1000;
    setCountdown(delay);
    countdownTimer.current=setInterval(()=>{
      const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      if(remaining)setCountdown(remaining);
      else{cancelCountdown();void capture();}
    },100);
  }
  function changeMode(next){
    if(unavailable||lock.current)return;
    setError('');setAlbum(false);setMode(next);
  }
  const modes=['video','short','photos'];
  current.current={changeMode,mode,unavailable,onClose,recording:device.recording,writing,album,shutter};
  useEffect(()=>{
    if(!backAction)return;
    backAction.current=()=>{
      if(current.current.writing)setWriting(false);
      else if(current.current.album)setAlbum(false);
      else if(current.current.recording||countdownTimer.current)current.current.shutter();
      else if(!current.current.unavailable)current.current.onClose();
    };
    return ()=>{backAction.current=null;};
  },[backAction]);

  const swipe=useRef(PanResponder.create({
    onMoveShouldSetPanResponder:(_,g)=>!current.current.unavailable&&!current.current.album&&Math.abs(g.dx)>14&&Math.abs(g.dx)>Math.abs(g.dy)*1.4,
    onPanResponderRelease:(_,g)=>{
      if(Math.abs(g.dx)<=40)return;
      const next=modes[modes.indexOf(current.current.mode)+(g.dx<0?1:-1)];
      if(next)current.current.changeMode(next);
    }
  })).current;
  const photo=mode==='photos';
  return <View style={s.screen} {...swipe.panHandlers}>
    <CaptureDevice control={control} mode={photo?'photos':'video'} maxDuration={maxDuration} facing={facing} muted={muted} torch={torch} zoom={zoom}
      onState={patch=>setDevice(d=>({...d,...patch}))} onReady={deliver} onError={setError}/>
    <View pointerEvents="none" style={s.topShade}/>
    <View pointerEvents="none" style={s.bottomShade}/>
    {!!text&&!writing&&<Overlay text={text} unshaded={photo}/>}
    <View style={s.top} pointerEvents="box-none">
      <CameraTool icon="flip" label="تبديل الكاميرا" disabled={unavailable} onPress={()=>{setTorch(false);setZoom(0);setFacing(f=>f==='user'?'environment':'user');}}/>
      {device.recording
        ?<Text style={s.clock}>● {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</Text>
        :<Pressable accessibilityRole="button" disabled={unavailable} onPress={onMusic} style={[s.pill,musicSelected&&s.selected]}>
          <Text style={s.modeLabel}>♫  {ui(musicSelected?'تعديل الأغنية':'إضافة أغنية')}</Text>
        </Pressable>}
      <CameraTool icon="×" label="رجوع" onPress={onClose} disabled={unavailable}/>
    </View>
    <View style={s.rail}>
      {device.torch&&<CameraTool caption icon="flash" label="الفلاش" disabled={unavailable} selected={torch} onPress={()=>setTorch(v=>!v)}/>}
      {!!onEffects&&<CameraTool caption icon="◐" label="فلاتر الكاميرا" disabled={unavailable} onPress={()=>onEffects(text)}/>}
      <CameraTool caption icon={delay?String(delay):'◷'} label="المؤقت" disabled={unavailable} selected={!!delay} onPress={()=>setDelay(value=>value===0?3:value===3?10:0)}/>
      {!photo&&<CameraTool caption icon={muted||!device.audio?'silent':'mic'} label={muted?'تشغيل الميكروفون':'كتم الميكروفون'} selected={muted} disabled={unavailable||!device.audio} onPress={()=>setMuted(v=>!v)}/>}
      <CameraTool caption icon="T" label="الكتابة على الشاشة" disabled={unavailable} selected={!!text} onPress={()=>setWriting(true)}/>
      {hasDraft&&<CameraTool caption icon="↩" label="متابعة المسودة" disabled={unavailable} onPress={onRestore}/>}
    </View>
    {!!countdown&&<View pointerEvents="none" style={s.countdown}><Text accessibilityLiveRegion="polite" style={s.count}>{countdown}</Text></View>}
    <View style={s.dock} pointerEvents="box-none">
      {(loading||device.processing)&&<ActivityIndicator color="#fff"/>}
      {!!error&&<Text accessibilityLiveRegion="polite" style={s.status}>{ui(error)}</Text>}
      {Platform.OS==='android'&&<ZoomControl value={zoom} onChange={setZoom} disabled={loading||device.processing||writing||!!countdown}/>}
      {album&&<View style={s.selector}>
        <Pressable accessibilityRole="button" disabled={unavailable} style={s.pill} onPress={()=>gallery('video')}><Text style={s.modeLabel}>{ui('رفع فيديو')}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={unavailable} style={s.pill} onPress={()=>gallery('photos')}><Text style={s.modeLabel}>{ui('رفع صور')}</Text></Pressable>
      </View>}
      <View style={s.captureRow}>
        <CameraTool caption icon="▧" label="الألبوم" selected={album} disabled={unavailable} onPress={()=>setAlbum(value=>!value)}/>
        <Pressable accessibilityRole="button" accessibilityLabel={ui(countdown?'إلغاء':device.recording?'إيقاف التسجيل':photo?'التقاط صورة':'بدء التسجيل')}
          disabled={loading||device.processing||device.starting||writing||modalOpen} style={s.ring} onPress={shutter}>
          <View style={[s.shutter,photo&&s.photo,device.recording&&s.stop]}/>
        </Pressable>
        <CameraTool caption icon="✦" label={onEffects?'تأثير':'الكتابة على الشاشة'} disabled={unavailable}
          onPress={()=>onEffects?onEffects(text):setWriting(true)}/>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.modeScroll} contentContainerStyle={s.modeBar}>
        <Mode label="البث المباشر" disabled={unavailable} onPress={onLive}/>
        <Mode label="الحالة" disabled={unavailable} onPress={onMoment}/>
        <Mode label="فيديو" active={mode==='video'} disabled={unavailable} onPress={()=>changeMode('video')}/>
        <Mode label="قصير" active={mode==='short'} disabled={unavailable} onPress={()=>changeMode('short')}/>
        <Mode label="صور" active={photo} disabled={unavailable} onPress={()=>changeMode('photos')}/>
      </ScrollView>
    </View>
    {writing&&<CameraTextEditor value={text} onChange={setText} onDone={()=>setWriting(false)} label="الكتابة على الشاشة"/>}
  </View>;
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:'#101415',...(Platform.OS==='web'?{touchAction:'pan-y'}:{})},
  top:{position:'absolute',top:Platform.OS==='web'?'max(8px,env(safe-area-inset-top))':12,left:8,right:8,flexDirection:'row',direction:'ltr',alignItems:'center',justifyContent:'space-between'},
  topShade:{position:'absolute',top:0,left:0,right:0,height:79,backgroundColor:'#080c1266'},
  bottomShade:{position:'absolute',bottom:0,left:0,right:0,height:168,backgroundColor:'#080c1280'},
  rail:{position:'absolute',top:'15%',left:10,alignItems:'flex-start',gap:3},
  pill:{backgroundColor:'#131b28cc',borderRadius:22,paddingHorizontal:15,minHeight:44,justifyContent:'center'},
  selected:{borderWidth:1,borderColor:'#77e6d0'},
  countdown:{...StyleSheet.absoluteFillObject,justifyContent:'center',alignItems:'center'},
  count:{color:'#fff',fontSize:78,fontWeight:'800',textShadowColor:'#101722',textShadowRadius:12},
  captureRow:{width:'100%',maxWidth:390,flexDirection:'row',direction:'ltr',alignItems:'center',justifyContent:'space-evenly'},
  modeScroll:{maxWidth:'100%',flexGrow:0,direction:'ltr'},
  modeBar:{flexDirection:'row',gap:5,paddingHorizontal:8},
  dock:{position:'absolute',bottom:Platform.OS==='web'?'max(20px,calc(env(safe-area-inset-bottom) + 12px))':24,left:4,right:4,alignItems:'center',gap:5},
  zoom:{width:'67%',maxWidth:260,height:44,justifyContent:'center',direction:'ltr'},
  zoomTrack:{height:14,flexDirection:'row',alignItems:'center'},
  zoomStep:{flex:1,backgroundColor:'rgba(255,255,255,.32)'},
  zoomFilled:{backgroundColor:'rgba(255,255,255,.65)'},
  zoomThumbWrap:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},
  zoomThumb:{width:14,height:14,borderRadius:7,backgroundColor:'#fff',borderWidth:1,borderColor:'#343c42'},
  selector:{flexDirection:'row',direction:'ltr',alignItems:'center',justifyContent:'center',gap:6},
  disabled:{opacity:.45},
  mode:{minWidth:48,paddingHorizontal:4,minHeight:44,alignItems:'center',justifyContent:'center',paddingTop:7},
  modeLabel:{color:'#e2e2e2',fontSize:15,fontWeight:'500',textShadowColor:'#101010',textShadowRadius:4,textShadowOffset:{width:0,height:1}},
  activeLabel:{color:'#fff',fontWeight:'800'},indicator:{width:15,height:2,borderRadius:1,marginTop:5},activeIndicator:{backgroundColor:'#77e6d0'},
  clock:{color:'#fff',fontSize:12,fontWeight:'600',backgroundColor:'rgba(12,14,16,.64)',paddingVertical:4,paddingHorizontal:9,borderRadius:12},
  ring:{width:70,height:70,borderRadius:35,borderWidth:3,borderColor:'#fff',alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,.24)'},
  shutter:{width:56,height:56,borderRadius:28,backgroundColor:'#77e6d0'},photo:{backgroundColor:'#fff'},stop:{width:28,height:28,borderRadius:6},
  status:{color:'white',backgroundColor:'rgba(12,14,16,.78)',textAlign:'center',padding:6,borderRadius:7,maxWidth:'85%'}
});

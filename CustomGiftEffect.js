import React,{useEffect,useRef,useState} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {useVideoPlayer,VideoView} from 'expo-video';
import {Image as AnimatedImage} from 'expo-image';
import {isIlluminatedGift,isAstronautGift,wealthGateFrameInset} from './gift-frame.mjs';

function GiftMovie({source,muted,onDone}){
  const player=useVideoPlayer(source,p=>{p.audioMixingMode='mixWithOthers';p.volume=1;p.muted=muted;p.play();});
  useEffect(()=>{player.volume=1;player.muted=muted;},[player,muted]);
  useEffect(()=>{
    const end=player.addListener('playToEnd',onDone);
    const error=player.addListener('statusChange',({status})=>{if(status==='error')onDone();});
    if(player.status==='error')onDone();
    return ()=>{end.remove();error.remove();};
  },[player,onDone]);
  return <VideoView player={player} nativeControls={false} contentFit="contain" surfaceType="textureView" style={s.art}/>;
}

// Transparent animated WebP is supported by Expo Image already embedded in
// runtime 74. Its pixels are the existing authorized movie frames with a
// matte, while the original native MP4 remains the audio/completion clock.
// If the revision-scoped matte is absent or cannot load, preserve the actual
// full native movie rather than risk cutting off its original footage.
function AstronautAlphaMovie({source,alphaSource,muted,onDone,onFallback}){
  const image=useRef(null),started=useRef(false),clockStarted=useRef(false),alive=useRef(true),fallback=useRef(onFallback);
  const [displayed,setDisplayed]=useState(false),[ready,setReady]=useState(false);
  fallback.current=onFallback;
  const player=useVideoPlayer(source,p=>{p.audioMixingMode='mixWithOthers';p.volume=1;p.muted=muted;});
  useEffect(()=>{player.volume=1;player.muted=muted;},[player,muted]);
  function fail(){
    if(!alive.current)return;
    alive.current=false;
    try{player.pause();}catch{}
    void image.current?.stopAnimating()?.catch(()=>{});
    fallback.current();
  }
  useEffect(()=>{
    alive.current=true;
    const status=player.addListener('statusChange',({status})=>{
      if(status==='error')fail();
      if(status==='readyToPlay')setReady(true);
    });
    const end=player.addListener('playToEnd',onDone);
    if(player.status==='readyToPlay')setReady(true);
    else if(player.status==='error')fail();
    const timeout=setTimeout(()=>{if(!clockStarted.current)fail();},8000);
    return ()=>{
      alive.current=false;clearTimeout(timeout);status.remove();end.remove();
      try{player.pause();}catch{}
      void image.current?.stopAnimating()?.catch(()=>{});
    };
  },[player]);
  useEffect(()=>{
    if(!displayed||!ready||started.current||!alive.current)return;
    started.current=true;
    void (async()=>{
      try{
        if(!image.current)throw Error('Missing transparent gift surface');
        await image.current.startAnimating();
        if(alive.current){player.play();clockStarted.current=true;}
      }catch{fail();}
    })();
  },[displayed,ready,player]);
  return <>
    <VideoView accessible={false} player={player} nativeControls={false} contentFit="contain" surfaceType="textureView" style={s.audioClock}/>
    <AnimatedImage ref={image} accessible={false} source={{uri:alphaSource}} autoplay={false} contentFit="contain"
      style={s.art} onDisplay={()=>setDisplayed(true)} onError={fail} testID="astronaut-gift-transparent-frames"/>
  </>;
}

function IlluminatedGiftFrameLights(){
  return <View pointerEvents="none" accessible={false} style={s.lights} testID="illuminated-gift-frame-lights">
    {['top','bottom'].map(edge=><View key={edge} style={[s.lightRail,{[edge]:0}]}>
      {Array.from({length:9},(_,i)=><View key={i} style={[s.light,i%2===0&&s.lightBright]}/>)}
    </View>)}
    {['left','right'].map(edge=><View key={edge} style={[s.sideRail,{[edge]:0}]}>
      {Array.from({length:9},(_,i)=><View key={i} style={[s.light,i%2===0&&s.lightBright]}/>)}
    </View>)}
    {[{left:0,top:0},{right:0,top:0},{left:0,bottom:0},{right:0,bottom:0}].map((pos,i)=><View key={i} style={[s.cornerLight,pos]}/>)}
  </View>;
}

export default function CustomGiftEffect({gift,endpoint,muted,onDone}){
  const {path,mime}=gift[7];
  const movie=mime==='video/mp4';
  const astronaut=isAstronautGift(gift);
  // Accept only the scoped media route that the Worker emits for this
  // exact original revision. Do not guess a matte for later owner edits.
  const matte=astronaut&&gift[7].alphaPath==='/gift-scenes/astronaut-alpha-v1.webp'?endpoint+gift[7].alphaPath:null;
  const [fallback,setFallback]=useState(false);
  const done=useRef(onDone),ended=useRef(false);
  done.current=onDone;
  function finish(){if(!ended.current){ended.current=true;done.current();}}
  useEffect(()=>{
    const timer=setTimeout(finish,movie?(astronaut?90000:25000):3500);
    return ()=>clearTimeout(timer);
  },[movie,astronaut]);
  const source=endpoint+path;
  const illuminated=isIlluminatedGift(gift);
  return <View accessible={false} pointerEvents="none" testID="custom-gift-overlay" style={[s.overlay,illuminated?s.wealthFrame:gift[4]!=='فاخر'&&s.compact,astronaut&&s.astronautFrame]}>
    {movie?(matte&&!fallback?<AstronautAlphaMovie source={source} alphaSource={matte} muted={muted} onDone={finish} onFallback={()=>setFallback(true)}/>:<GiftMovie source={source} muted={muted} onDone={finish}/>):
      <Image accessible={false} source={{uri:source}} resizeMode="contain" style={s.art} onError={finish}/>}
    {illuminated&&<IlluminatedGiftFrameLights/>}
  </View>;
}

const s=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:95,elevation:14,alignItems:'center',justifyContent:'center'},
  compact:{left:'19%',right:'19%',top:'29%',bottom:'29%'},
  wealthFrame:{left:wealthGateFrameInset,right:wealthGateFrameInset,top:wealthGateFrameInset,bottom:wealthGateFrameInset,
    borderWidth:1.5,borderColor:'#EAC77C',borderRadius:12,padding:7,backgroundColor:'#122C3026'},
  astronautFrame:{backgroundColor:'transparent'},
  audioClock:{position:'absolute',width:1,height:1,opacity:0},
  lights:{...StyleSheet.absoluteFillObject,borderRadius:12,borderWidth:1,borderColor:'#FFF0B966'},
  lightRail:{position:'absolute',left:12,right:12,height:4,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  sideRail:{position:'absolute',top:12,bottom:12,width:4,alignItems:'center',justifyContent:'space-between'},
  light:{height:3,width:3,borderRadius:2,backgroundColor:'#8AE9FC'},
  lightBright:{backgroundColor:'#FFF0B1',width:4,height:4,borderRadius:2},
  cornerLight:{position:'absolute',height:9,width:9,borderRadius:5,backgroundColor:'#FFEDB5',borderWidth:1,borderColor:'#FFFFFF'},
  art:{width:'100%',height:'100%'},
});

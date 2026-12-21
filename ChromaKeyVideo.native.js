import React,{useEffect,useMemo,useRef} from 'react';
import {StyleSheet,View} from 'react-native';
import {WebView} from 'react-native-webview';
import {chromaKeyVideoHtml} from './chroma-key-video.mjs';

export default function ChromaKeyVideo({source,muted,volume=1,durationFallbackMs,style,onStarted,onEnded,onError}){
  const webview=useRef(null),safety=useRef(null),finished=useRef(false);
  const callbacks=useRef({onStarted,onEnded,onError});
  const audio=useRef({}).current;
  audio.muted=muted;audio.volume=volume;
  callbacks.current={onStarted,onEnded,onError};
  const html=useMemo(()=>chromaKeyVideoHtml({...audio,source,durationFallbackMs}),
    [source,durationFallbackMs]);
  const baseUrl=useMemo(()=>new URL(source).origin+'/',[source]);
  const level=Math.max(0,Math.min(1,Number(volume)||0));
  const audioScript=`(()=>{const v=document.querySelector('video');if(v){v.muted=${Boolean(muted)};v.volume=${level}}})();true;`;
  function finish(type){
    if(finished.current)return;
    finished.current=true;
    clearTimeout(safety.current);
    if(type==='ended')callbacks.current.onEnded?.();
    else callbacks.current.onError?.();
  }
  function handleMessage(event){
    let message;
    try{message=JSON.parse(event.nativeEvent.data);}catch{return;}
    if(message.type==='started'&&!finished.current){
      clearTimeout(safety.current);
      safety.current=setTimeout(()=>finish('ended'),
        (message.durationMs||durationFallbackMs||25000)+500);
      callbacks.current.onStarted?.(message.durationMs);
    }else if(message.type==='ended')finish('ended');
    else if(message.type==='error')finish('error');
  }
  useEffect(()=>{
    finished.current=false;
    safety.current=setTimeout(()=>finish('ended'),(durationFallbackMs||25000)+500);
    return ()=>clearTimeout(safety.current);
  },[source,durationFallbackMs]);
  useEffect(()=>{
    webview.current?.injectJavaScript(audioScript);
  },[audioScript]);
  const syncAudio=()=>webview.current?.injectJavaScript(audioScript);
  return <View pointerEvents="none" style={[styles.webview,style]}>
    <WebView ref={webview} source={{html,baseUrl}} originWhitelist={['*']} javaScriptEnabled
      allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo={false}
      scrollEnabled={false} bounces={false} pointerEvents="none"
      androidLayerType="hardware" style={styles.transparent}
      containerStyle={styles.transparent} onMessage={handleMessage} onError={()=>finish('error')} onLoadEnd={syncAudio}/>
  </View>;
}

const styles=StyleSheet.create({
  webview:{overflow:'hidden',backgroundColor:'transparent'},
  transparent:{flex:1,backgroundColor:'transparent'}
});

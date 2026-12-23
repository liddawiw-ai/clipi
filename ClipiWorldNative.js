import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import * as FileSystem from 'expo-file-system';
import ClipiWorldDOM from './ClipiWorldDOM';
import {loadProgress} from './world/rules.mjs';

export default function ClipiWorldNative({uid,name,onExit}){
  const path=FileSystem.documentDirectory+'clipi-world-v1-'+encodeURIComponent(String(uid||'guest'))+'.json';
  const [initial,setInitial]=useState(null),[ready,setReady]=useState(false);
  const queue=useRef(Promise.resolve());
  useEffect(()=>{let active=true;(async()=>{
    try{const data=await FileSystem.readAsStringAsync(path);if(active)setInitial(JSON.stringify(loadProgress(data)));}
    catch{if(active)setInitial(JSON.stringify(loadProgress(null)));}
    finally{if(active)setReady(true);}
  })();return()=>{active=false};},[path]);
  const saveNative=async raw=>{
    if(typeof raw!=='string'||raw.length>16000)return;
    const data=JSON.stringify(loadProgress(raw));
    queue.current=queue.current.catch(()=>{}).then(()=>FileSystem.writeAsStringAsync(path,data));
    return queue.current;
  };
  if(!ready)return <View style={{flex:1,backgroundColor:'#193951',alignItems:'center',justifyContent:'center',gap:20}}><ActivityIndicator color="#ffe1a0"/><Pressable onPress={onExit}><Text style={{color:'#fff'}}>رجوع</Text></Pressable></View>;
  return <ClipiWorldDOM dom={{style:{flex:1,width:'100%',height:'100%'},scrollEnabled:false,contentInsetAdjustmentBehavior:'never'}} userName={name||'Guest'} uid={uid||'guest'} edition="android" initialProgress={initial} saveNative={saveNative} onExit={async()=>{await queue.current.catch(()=>{});onExit()}}/>;
}

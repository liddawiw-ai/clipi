import React,{useEffect} from 'react';
import {Image,Modal,Pressable,StyleSheet,Text,View} from 'react-native';
import {getDocumentAsync} from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {useAudioPlayer} from 'expo-audio';
import {useVideoPlayer,VideoView} from 'expo-video';

export const createOwnerId=randomUUID;
const types={image:['image/jpeg','image/png','image/webp'],video:['video/mp4'],audio:['audio/mpeg','audio/wav','audio/x-wav']};
export async function pickOwnerFile(kind){
  const result=await getDocumentAsync({type:types[kind],copyToCacheDirectory:true});
  if(result.canceled)return null;
  const file=result.assets[0];
  return {...file,release:()=>void FileSystem.deleteAsync(file.uri,{idempotent:true}).catch(()=>{})};
}
export async function uploadOwnerFile(endpoint,credentials,kind,file){
  const token=await credentials();
  const response=await FileSystem.uploadAsync(endpoint+'/mobile-community/owner-media?kind='+kind,file.uri,{
    httpMethod:'PUT',uploadType:FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},
  });
  let result;
  try{result=JSON.parse(response.body);}catch{result={};}
  if(response.status<200||response.status>=300||!result.path)throw Error(result.error||'تعذّر رفع الملف');
  return result.path;
}

function Movie({video,loop,muted,onDone}){
  const player=useVideoPlayer(video,p=>{p.loop=loop;p.muted=muted;p.audioMixingMode='mixWithOthers';p.play();});
  useEffect(()=>{
    if(loop)return;
    const end=player.addListener('playToEnd',onDone);
    return ()=>end.remove();
  },[loop,player,onDone]);
  return <VideoView style={StyleSheet.absoluteFillObject} player={player} nativeControls={false} contentFit="contain" surfaceType="textureView"/>;
}
function Sound({source}){
  const player=useAudioPlayer(source);
  useEffect(()=>{player.play();},[player]);
  return null;
}

export function PreviewClip({video,image,audio,loop,seconds,full,onDone}){
  useEffect(()=>{
    if(loop)return;
    const timer=setTimeout(onDone,seconds*1000);
    return ()=>clearTimeout(timer);
  },[loop,seconds,onDone]);
  const content=<>{video?<Movie video={video} loop={loop} muted={loop||Boolean(audio)} onDone={onDone}/>:image&&
    <Image source={{uri:image}} resizeMode="contain" style={StyleSheet.absoluteFillObject}/>}
    {audio&&<Sound source={audio}/>}</>;
  return full?<Modal visible animationType="fade" onRequestClose={onDone}><View style={{flex:1,backgroundColor:'#050b17'}}>
    {content}<Pressable accessibilityRole="button" onPress={onDone} style={{position:'absolute',top:35,right:16,padding:14}}>
      <Text style={{color:'#fff'}}>إغلاق</Text></Pressable>
  </View></Modal>:content;
}

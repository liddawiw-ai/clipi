import {androidCameraFilterPresets} from './android-camera-filter-presets.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Platform,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {requireNativeViewManager,requireOptionalNativeModule} from 'expo-modules-core';
import * as FS from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {interfaceLocale,ui} from './interface-language.mjs';
import {preparePhoto} from './ShortPhotos';

export const cameraEffectsAvailable=Platform.OS==='android'&&!!requireOptionalNativeModule('ClipiCameraEffects');
const NativeEffects=cameraEffectsAvailable?requireNativeViewManager('ClipiCameraEffects'):null;

export default function AndroidCameraEffects({media,uri,photo,soundtrack,onResult,onClose}){
  const [session,setSession]=useState(null),[error,setError]=useState(false);
  const accepting=useRef(false);
  useEffect(()=>{
    let active=true,source,download;
    async function clean(){
      for(const file of [source,download]){
        if(file)await FS.deleteAsync(file,{idempotent:true}).catch(()=>{});
      }
    }
    async function prepare(){
      try{
        let input=uri;
        if(photo){
          source=FS.cacheDirectory+'clipi-effects-input-'+randomUUID()+'.jpg';
          await FS.writeAsStringAsync(source,photo,{encoding:FS.EncodingType.Base64});
          input=source;
        }else if(media==='video'&&!uri?.startsWith('file://')){
          source=FS.cacheDirectory+'clipi-effects-input-'+randomUUID()+'.mp4';
          await FS.copyAsync({from:uri,to:source});
          input=source;
        }
        let audio=soundtrack;
        if(audio&&!audio.startsWith('file://')){
          download=FS.cacheDirectory+'clipi-effects-audio-'+randomUUID();
          const result=await FS.downloadAsync(audio,download);
          if(result.status!==200)throw Error();
          audio=download;
        }
        if(active)setSession(JSON.stringify({media,uri:input,soundtrack:audio,language:interfaceLocale(),presets:androidCameraFilterPresets}));
      }catch{if(active)setError(true);}
      finally{if(!active)await clean();}
    }
    void prepare();
    return ()=>{active=false;void clean();};
  },[media,uri,photo,soundtrack]);

  async function accept({nativeEvent:{kind,uri:result}}){
    if(accepting.current){
      if(result?.startsWith(FS.cacheDirectory+'clipi-filter-'))
        await FS.deleteAsync(result,{idempotent:true}).catch(()=>{});
      return;
    }
    accepting.current=true;
    try{
      if(!result?.startsWith(FS.cacheDirectory+'clipi-filter-'))throw Error();
      if(kind==='photo'){
        const image=await preparePhoto({uri:result});
        onResult({photos:[image]});
      }else if(kind==='video')onResult({uri:result});
      else throw Error();
    }catch{
      setError(true);
      if(kind==='video'&&result?.startsWith(FS.cacheDirectory+'clipi-filter-'))
        await FS.deleteAsync(result,{idempotent:true}).catch(()=>{});
    }finally{
      if(kind==='photo'&&result?.startsWith(FS.cacheDirectory+'clipi-filter-'))
        await FS.deleteAsync(result,{idempotent:true}).catch(()=>{});
    }
  }
  if(error||!NativeEffects)return <View style={s.center}>
    <Text style={s.text}>{ui('تعذّر فتح محرّر الفلاتر')}</Text>
    <Pressable accessibilityRole="button" onPress={onClose}><Text style={s.text}>{ui('رجوع')}</Text></Pressable>
  </View>;
  if(!session)return <View style={s.center}><ActivityIndicator color="#fff"/></View>;
  return <NativeEffects style={s.screen} session={session} onFilterResult={accept}
    onFilterClose={onClose} onFilterError={()=>setError(true)}/>;
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:'#111418'},
  center:{flex:1,backgroundColor:'#111418',alignItems:'center',justifyContent:'center',gap:16},
  text:{color:'#fff',fontSize:16},
});

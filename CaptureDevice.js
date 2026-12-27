import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,StyleSheet} from 'react-native';
import {CameraView,useCameraPermissions,useMicrophonePermissions} from 'expo-camera';
import {launchImageLibraryAsync} from 'expo-image-picker';
import {discardPhoto,preparePhoto} from './ShortPhotos';
export async function pickPhotos(){
  const result=await launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,orderedSelection:true,selectionLimit:10});
  if(result.canceled||!result.assets.length)return null;
  if(result.assets.length>10)throw Error('اختر حتى ١٠ صور');
  const photos=[];
  for(const asset of result.assets)photos.push(await preparePhoto(asset));
  return {photos};
}
export function CaptureDevice({control,mode='video',maxDuration=180,facing,muted,torch,zoom,onState,onReady,onError}){
  const cam=useRef(null),alive=useRef(true),recording=useRef(false),takingPhoto=useRef(false),ready=useRef(null),latest=useRef({});
  const [permission,askCamera,getCamera]=useCameraPermissions({get:false});
  const [mic,askMic,getMic]=useMicrophonePermissions({get:false});
  const [permissionsChecked,setPermissionsChecked]=useState(false);
  const [active,setActive]=useState(AppState.currentState!=='background');
  const cameraKey=facing+'/'+mode;
  const setCamera=useCallback(instance=>{cam.current=instance;ready.current=null;},[]);
  latest.current={onState,onReady,onError,permission,mic};
  useEffect(()=>{
    alive.current=true;
    let current=true;
    async function enable(){
      try{
        let p=await getCamera();
        if(!current)return;
        if(!p.granted&&p.canAskAgain)p=await askCamera();
        if(!current)return;
        if(!p.granted){latest.current.onError('اسمح بالكاميرا من إعدادات الجهاز أو اختر ملفًا');return;}
        let m=await getMic();
        if(!current)return;
        if(!m.granted&&m.canAskAgain)m=await askMic();
        if(current)latest.current.onState({audio:m.granted});
      }catch{if(current)latest.current.onError('تعذّر فتح الكاميرا');}
      finally{if(current)setPermissionsChecked(true);}
    }
    void enable();
    const sub=AppState.addEventListener('change',s=>{if(s==='background'){if(recording.current)cam.current?.stopRecording();ready.current=false;setActive(false);}else if(s==='active')setActive(true);});
    return ()=>{current=false;alive.current=false;sub.remove();if(recording.current)cam.current?.stopRecording();};
  },[getCamera,askCamera,getMic,askMic]);
  useEffect(()=>{onState({torch:facing==='environment'});},[facing]);
  useEffect(()=>{
    control.current=async()=>{
      if(recording.current){cam.current?.stopRecording();return;}
      if(!permissionsChecked)return;
      if(!latest.current.permission?.granted){const p=await askCamera();if(!p.granted)throw Error('اسمح بالكاميرا من إعدادات الجهاز أو اختر ملفًا');return;}
      if(ready.current!==cameraKey||!cam.current)throw Error('انتظر حتى تفتح الكاميرا');
      if(mode==='photos'){
        if(takingPhoto.current)return;
        takingPhoto.current=true;latest.current.onState({processing:true});
        let picture;
        try{
          picture=await cam.current.takePictureAsync({quality:.9});
          if(!picture?.uri)throw Error('تعذّرت قراءة الصور');
          const photo=await preparePhoto(picture);
          if(alive.current)latest.current.onReady({photos:[photo]});
        }finally{
          await discardPhoto(picture?.uri);
          takingPhoto.current=false;
          if(alive.current)latest.current.onState({processing:false});
        }
        return;
      }
      recording.current=true;latest.current.onState({recording:true});
      try{
        const result=await cam.current.recordAsync({maxDuration,maxFileSize:50*1024*1024});
        if(alive.current&&result?.uri)latest.current.onReady({uri:result.uri});
      }finally{recording.current=false;if(alive.current)latest.current.onState({recording:false});}
    };
    return ()=>{control.current=null;};
  },[control,askCamera,cameraKey,mode,maxDuration,permissionsChecked]);
  return permissionsChecked&&permission?.granted&&active?<CameraView key={cameraKey} ref={setCamera} style={StyleSheet.absoluteFill} mode={mode==='photos'?'picture':'video'} facing={facing==='user'?'front':'back'}
    ratio={mode==='photos'?'4:3':'16:9'} zoom={zoom}
    enableTorch={torch&&facing==='environment'} mute={muted||!mic?.granted} videoQuality="720p" videoBitrate={1650000}
    onCameraReady={()=>{ready.current=cameraKey;}} onMountError={()=>latest.current.onError('تعذّر فتح الكاميرا')}/>:null;
}

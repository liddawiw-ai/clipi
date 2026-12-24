import React,{useEffect,useRef,useState} from 'react';
import {AppState,Platform,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';

export function getAndroidUpdates(){
  if(Platform.OS!=='android')return null;
  try{return require('expo-updates')}catch{return null}
}

const automaticCheckDelay=20_000;
const automaticCheckInterval=30*60_000;
let lastAutomaticCheck=null;
let updateDownload;
let readyToReload=false;

async function downloadAvailableUpdate(updates,canDownload){
  if(readyToReload)return true;
  if(!canDownload())return false;
  if(!updateDownload){
    updateDownload=(async()=>{
      const update=await updates.checkForUpdateAsync();
      if(!update.isAvailable||!canDownload())return false;
      const downloaded=await updates.fetchUpdateAsync();
      readyToReload=downloaded.isNew;
      return readyToReload;
    })();
  }
  const current=updateDownload;
  try{return await current}
  finally{if(updateDownload===current)updateDownload=undefined}
}

export function useAutomaticAndroidUpdates(roomOpen){
  useEffect(()=>{
    const updates=getAndroidUpdates();
    if(!updates?.isEnabled||roomOpen)return;
    let timer;
    let active=true;
    const canDownload=()=>active&&AppState.currentState==='active';
    const schedule=state=>{
      clearTimeout(timer);
      if(state!=='active'||readyToReload)return;
      timer=setTimeout(()=>{
        if(!canDownload()||readyToReload)return;
        const now=Date.now();
        if(lastAutomaticCheck!==null&&now-lastAutomaticCheck<automaticCheckInterval)return;
        lastAutomaticCheck=now;
        // The next cold launch applies the cached update without interrupting a session.
        void downloadAvailableUpdate(updates,canDownload).catch(()=>{});
      },automaticCheckDelay);
    };
    const subscription=AppState.addEventListener('change',schedule);
    schedule(AppState.currentState);
    return()=>{
      active=false;
      clearTimeout(timer);
      subscription.remove();
    };
  },[roomOpen]);
}

export default function AndroidAppUpdate({roomOpen}){
  const updates=getAndroidUpdates();
  const running=useRef(false);
  const roomOpenRef=useRef(roomOpen);
  roomOpenRef.current=roomOpen;
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  if(!updates?.isEnabled)return null;

  async function check(){
    if(running.current||roomOpen)return;
    running.current=true;
    setBusy(true);
    setMessage('');
    try{
      const downloaded=await downloadAvailableUpdate(updates,()=>!roomOpenRef.current);
      if(roomOpenRef.current)return;
      if(downloaded)await updates.reloadAsync();
      else setMessage(ui('لا يوجد تحديث متاح لهذا الإصدار.'));
    }catch(error){
      setMessage(uiError(error,'تعذّر الاتصال بخدمة التحديث.'));
    }finally{running.current=false;setBusy(false)}
  }

  const id=updates.updateId?.slice(0,8)??ui('نسخة التثبيت');
  return <View style={styles.panel}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{busy,disabled:busy||roomOpen}}
      onPress={check} disabled={busy||roomOpen} style={styles.button}>
      <Text style={styles.label}>{ui(busy?'جارٍ التحقق من التحديث…':'التحقق من تحديث كليبي')}</Text>
    </TouchableOpacity>
    <Text selectable style={styles.version}>{[updates.runtimeVersion,updates.channel,id].filter(Boolean).join(' · ')}</Text>
    {!!message&&<Text accessibilityLiveRegion="polite" style={styles.version}>{message}</Text>}
  </View>;
}

const styles=StyleSheet.create({
  panel:{padding:12,gap:6},
  button:{minHeight:44,justifyContent:'center',alignItems:'center',borderRadius:10,backgroundColor:theme.mint},
  label:{color:theme.ink,fontWeight:'700'},
  version:{color:theme.ink,textAlign:'center'},
});

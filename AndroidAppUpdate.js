import React,{useRef,useState} from 'react';
import {Platform,StyleSheet,Text,TouchableOpacity,View} from 'react-native';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';

export function getAndroidUpdates(){
  if(Platform.OS!=='android')return null;
  try{return require('expo-updates')}catch{return null}
}

export default function AndroidAppUpdate({roomOpen}){
  const updates=getAndroidUpdates();
  const running=useRef(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  if(!updates?.isEnabled)return null;

  async function check(){
    if(running.current||roomOpen)return;
    running.current=true;
    setBusy(true);
    setMessage('');
    try{
      const update=await updates.checkForUpdateAsync();
      if(!update.isAvailable){
        setMessage(ui('لا يوجد تحديث متاح لهذا الإصدار.'));
        return;
      }
      const downloaded=await updates.fetchUpdateAsync();
      if(downloaded.isNew)await updates.reloadAsync();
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

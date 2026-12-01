import React,{useRef,useState} from 'react';
import {Modal,Text,TouchableOpacity,View} from 'react-native';
import {ui} from './interface-language.mjs';

export default function VideoHostCall({choosing,setChoosing,onStage,waiting,callMode,onRequest,onCancel,onEnd,openDirect}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  const label=ui(onStage?'إنهاء الاتصال':waiting?'إلغاء الاتصال':'اتصال بالمضيف');
  async function run(fn){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');setChoosing(false);
    try{await fn()}catch(e){setError(e.message||ui('تعذّر الاتصال'))}
    finally{lock.current=false;setBusy(false)}
  }
  function choose(){
    if(onStage){void run(onEnd);return}
    if(waiting){void run(onCancel);return}
    if(!openDirect())setChoosing(true);
  }
  return <View style={{alignItems:'flex-end'}}>
    {waiting&&callMode&&<Text accessibilityLiveRegion="polite" style={{color:'#fff',backgroundColor:'#173e38',paddingHorizontal:7,borderRadius:6}}>{ui('بانتظار رد المضيف')}</Text>}
    {!!error&&<Text accessibilityLiveRegion="polite" style={{color:'#fff',backgroundColor:'#743c42',padding:4}}>{error}</Text>}
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} disabled={busy||(waiting&&!callMode)}
      onPress={choose} style={{minHeight:40,borderRadius:20,paddingHorizontal:12,justifyContent:'center',backgroundColor:onStage||waiting?'#743c42':'#155f57'}}>
      <Text style={{color:'white',fontWeight:'700'}}>☎ {label}</Text>
    </TouchableOpacity>
    <Modal visible={choosing&&!onStage&&!waiting} transparent animationType="fade" onRequestClose={()=>setChoosing(false)}>
      <View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#0008'}}>
        <View style={{backgroundColor:'#F7F9F4',padding:16,borderRadius:16,width:'84%',maxWidth:340}}>
          <Text accessibilityRole="header" style={{fontWeight:'800',fontSize:19,color:'#173e38'}}>{ui('اتصال بالمضيف')}</Text>
          <Text style={{color:'#365651',marginVertical:8}}>{ui('اختر كيف تشارك مع المضيف أمام مشاهدي البث.')}</Text>
          {['audio','video'].map(mode=><TouchableOpacity key={mode} accessibilityRole="button" onPress={()=>void run(()=>onRequest(mode))}
            style={{padding:12,marginBottom:5,borderRadius:10,backgroundColor:'#155f57'}}>
            <Text style={{color:'#fff',textAlign:'center'}}>{ui(mode==='video'?'صوت وكاميرا':'صوت فقط')}</Text>
          </TouchableOpacity>)}
          <TouchableOpacity accessibilityRole="button" onPress={()=>setChoosing(false)} style={{alignItems:'center',padding:10}}><Text>{ui('إلغاء')}</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  </View>;
}

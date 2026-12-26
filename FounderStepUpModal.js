import React,{useEffect,useState} from 'react';
import {Modal,View,TextInput,StyleSheet} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {subscribeFounderPrompt} from './founder-step-up-client.mjs';
import {ui} from './interface-language.mjs';
export default function FounderStepUpModal(){
 const [prompt,setPrompt]=useState(null),[code,setCode]=useState('');
 useEffect(()=>subscribeFounderPrompt(next=>{setCode('');setPrompt(next)}),[]);
 if(!prompt)return null;
 const close=()=>{setCode('');prompt.cancel()};
 const submit=()=>{const value=code;setCode('');prompt.submit(value)};
 return <Modal transparent visible onRequestClose={close}>
  <View style={styles.shade}><View style={styles.box}>
   <Text style={styles.heading}>{ui('التحقق بخطوتين للمؤسس')}</Text>
   <Text style={styles.text}>{ui('أدخل رمز تطبيق المصادقة للمؤسس.')}</Text>
   {!!prompt.summary?.action&&<Text style={styles.text}>{[ui(prompt.summary.action),prompt.summary.number?('ID '+prompt.summary.number):null,prompt.summary.amount==null?null:prompt.summary.amount+' 💎',prompt.summary.target].filter(Boolean).join(' · ')}</Text>}
   <TextInput accessibilityLabel={ui('رمز المصادقة')} style={styles.input} value={code}
      secureTextEntry keyboardType="number-pad" autoCorrect={false} autoComplete="off" maxLength={6}
      onChangeText={text=>setCode(text.replace(/[^0-9]/g,''))}/>
   <TouchableOpacity accessibilityRole="button" disabled={!/^\d{6}$/.test(code)} onPress={submit} style={[styles.button,!/^\d{6}$/.test(code)&&styles.disabled]}>
    <Text style={styles.text}>{ui('تأكيد')}</Text></TouchableOpacity>
   <TouchableOpacity accessibilityRole="button" onPress={close} style={styles.button}><Text style={styles.text}>{ui('إلغاء')}</Text></TouchableOpacity>
  </View></View>
 </Modal>;
}
const styles=StyleSheet.create({shade:{flex:1,backgroundColor:'rgba(0,0,0,.72)',justifyContent:'center',alignItems:'center',padding:22},box:{width:'100%',maxWidth:370,backgroundColor:'#123b38',borderRadius:18,padding:22,gap:12},heading:{color:'#fff',fontSize:20,fontWeight:'800',textAlign:'center'},text:{color:'#fff',fontSize:16,textAlign:'center'},input:{borderWidth:1,borderColor:'#b7cabf',borderRadius:10,padding:12,color:'#fff',fontSize:22,textAlign:'center'},button:{padding:12,backgroundColor:'#27685c',borderRadius:8},disabled:{opacity:.4}});

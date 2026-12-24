import React,{useEffect,useRef,useState} from 'react';
import {Keyboard,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {ageMessages,digits} from './registration-age.mjs';
import {ui,uiError} from './interface-language.mjs';
import {theme} from './ClipiTheme';

export function useRegistrationAge(endpoint){
  const pending=useRef(null),[open,setOpen]=useState(false);
  useEffect(()=>()=>{pending.current?.(null);pending.current=null},[]);
  function finish(value){
    const resolve=pending.current;pending.current=null;setOpen(false);resolve?.(value);
  }
  function ask(){
    if(pending.current)return Promise.resolve(null);
    return new Promise(resolve=>{pending.current=resolve;setOpen(true)});
  }
  return {ask,form:open?<BirthDateForm endpoint={endpoint} finish={finish}/>:null};
}
function BirthDateForm({endpoint,finish}){
  const [values,setValues]=useState({day:'',month:'',year:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const lock=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
  async function submit(){
    if(lock.current)return;
    const {day,month,year}=values;
    if(!day||!month||year.length!==4){setError(ageMessages.DATE_INVALID);return}
    const birthDate=year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
    lock.current=true;setBusy(true);setError('');Keyboard.dismiss();
    const request=new AbortController();
    const timeout=setTimeout(()=>request.abort(),12000);
    try{
      const response=await fetch(endpoint+'/registration/check',{signal:request.signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({birthDate})});
      const data=await response.json();
      if(!response.ok||data.eligible!==true)throw Error(ageMessages[data.code]||'تعذّر التحقق من العمر. حاول مجددًا.');
      if(alive.current)finish(birthDate);
    }catch(e){if(alive.current)setError(uiError(e,'تعذّر التحقق من العمر. حاول مجددًا.'))}
    finally{clearTimeout(timeout);lock.current=false;if(alive.current)setBusy(false)}
  }
  return <ScrollView keyboardShouldPersistTaps="handled" style={s.screen} contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>{ui('تاريخ الميلاد')}</Text>
    <Text style={s.note}>{ui('يجب أن يكون عمرك ١٨ سنة على الأقل لإنشاء حساب كليبي.')}</Text>
    <View style={s.row}>{[['day','اليوم',2,'DD'],['month','الشهر',2,'MM'],['year','السنة',4,'YYYY']].map(([id,label,max,placeholder])=>
      <View key={id} style={s.part}><Text style={s.label}>{ui(label)}</Text><TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui(label)} placeholder={placeholder}
        value={values[id]} maxLength={max} keyboardType="number-pad" editable={!busy} style={s.input}
        onChangeText={text=>{setValues(prev=>({...prev,[id]:digits(text).replace(/\D/g,'')}));setError('')}}/></View>)}</View>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{ui(error)}</Text>}
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={submit} style={s.button}><Text style={s.white}>{ui('متابعة التسجيل')}</Text></TouchableOpacity>
    <TouchableOpacity accessibilityRole="button" onPress={()=>finish(null)} style={s.back}><Text style={s.label}>{ui('رجوع')}</Text></TouchableOpacity>
  </ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:theme.canvas},content:{flexGrow:1,justifyContent:'center',alignSelf:'center',width:'100%',maxWidth:470,padding:24,gap:15},
  title:{fontSize:24,color:theme.ink,fontWeight:'700'},note:{color:theme.secondary,fontSize:16,lineHeight:24},row:{flexDirection:'row',gap:10},part:{flex:1,gap:4},
  label:{color:theme.ink,fontSize:15},input:{backgroundColor:theme.paper,color:theme.ink,borderColor:theme.line,borderWidth:1,borderRadius:9,padding:10,fontSize:18,textAlign:'center'},
  error:{color:theme.danger},button:{backgroundColor:'#11685b',padding:13,alignItems:'center',borderRadius:12},white:{color:'#fff',fontWeight:'700'},back:{alignItems:'center',padding:10}});

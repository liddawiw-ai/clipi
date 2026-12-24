import React,{useRef,useState} from 'react';
import {Alert,StyleSheet,TextInput,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {normalizeRoomNumber} from './ClipiHub';
import {ui,uiError} from './interface-language.mjs';
import {theme} from './ClipiTheme';

export default function RechargeAgentAccess({request,accountActions}){
  const [number,setNumber]=useState(''),[account,setAccount]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);

  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{await action()}catch(e){setError(uiError(e))}
    finally{lock.current=false;setBusy(false)}
  }

  const label=ui('معرّف حساب وكيل الشحن');
  const accountLabel=account?[account.name||ui('مستخدم كليبي'),account.number].join(' · '):'';
  const action=ui(account?.active?'إيقاف صلاحية الشحن':'تعيين وكيل شحن');
  function confirm(){
    const {number,uid,active}=account;
    Alert.alert(action,accountLabel,[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('تأكيد'),onPress:()=>void run(async()=>{
        const result=await request('rechargeAgentAccessSet',{number,uid,active:!active});
        setAccount(result.account);
      })},
    ]);
  }

  return <View style={s.panel}>
    <Text style={s.label}>{label}</Text>
    <TextInput style={s.input} placeholder={label} placeholderTextColor={theme.secondary}
      accessibilityLabel={label} keyboardType="number-pad" value={number} editable={!busy} maxLength={15}
      onChangeText={value=>{setNumber(normalizeRoomNumber(value));setAccount(null);setError('')}}/>
    <Action label={ui('البحث عن الحساب')} disabled={busy||!/^\d{3,15}$/.test(number)} onPress={()=>void run(async()=>{
      setAccount(null);
      setAccount((await request('rechargeAgentAccessLookup',{number})).account);
    })}/>
    {!!account&&<>
      <Text selectable style={s.label}>{accountLabel}</Text>
      <Text style={s.label}>{ui(account.active?'صلاحية الشحن مفعّلة':'صلاحية الشحن غير مفعّلة')}</Text>
      <Action label={action} disabled={busy} onPress={confirm}/>
      {account.active&&accountActions?.(account)}
    </>}
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}

function Action({label,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={[s.button,disabled&&s.disabled]}><Text style={s.label}>{label}</Text></TouchableOpacity>;
}

const s=StyleSheet.create({
  panel:{gap:12,padding:14},
  label:{color:theme.ink,fontSize:15,fontWeight:'700'},
  input:{color:theme.ink,minHeight:48,borderWidth:1,borderColor:theme.line,borderRadius:10,paddingHorizontal:12},
  button:{backgroundColor:theme.mint,minHeight:44,borderRadius:10,alignItems:'center',justifyContent:'center',paddingHorizontal:10},
  disabled:{opacity:.45},
  error:{color:'#B42318'},
});

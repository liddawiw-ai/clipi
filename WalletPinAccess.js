import SecretInput from './SecretInput';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {ui} from './interface-language.mjs';
import {createWalletKey,walletErrorMessage} from './WalletDeviceAccess';
import {theme} from './ClipiTheme';

const device=requireOptionalNativeModule('ClipiWalletDevice');
const digits=value=>value.replace(/[٠-٩]/g,digit=>'٠١٢٣٤٥٦٧٨٩'.indexOf(digit)).replace(/\D/g,'');
const six=value=>/^\d{6}$/.test(value);

function Action({label,onPress,disabled,selected}) {
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
  accessibilityState={{disabled,selected}} style={[s.button,selected&&s.selected,disabled&&s.disabled]}>
  <Text style={s.text}>{ui(label)}</Text>
 </Pressable>;
}
function PinField({label,value,onChange,busy}) {
 return <View style={s.field}>
  <Text style={s.text}>{ui(label)}</Text>
  <SecretInput accessibilityLabel={ui(label)} placeholder={ui(label)} placeholderTextColor={theme.secondary}
   keyboardType="number-pad" autoCorrect={false} editable={!busy} maxLength={6}
   value={value} onChangeText={x=>onChange(digits(x))} style={s.input}/>
 </View>;
}
export default function WalletPinAccess({uid,security,grant,opened,manage,onUpdate,onBack,attemptedDeviceOnEntry}) {
 const [local,setLocal]=useState(undefined),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [pinMode,setPinMode]=useState(false),[editingPin,setEditingPin]=useState(false);
 const [chosenKind,setKind]=useState(null),[pin,setPin]=useState(''),[confirm,setConfirm]=useState(''),[current,setCurrent]=useState('');
 const [appState,setAppState]=useState(AppState.currentState);
 const kind=chosenKind??security.kind??'credential';
 const active=useRef(true),running=useRef(false);
 useEffect(()=>{
  active.current=true;
  setLocal(undefined);
  let current=true;
  Promise.resolve().then(()=>device?.getKey?.(uid)).then(id=>{
   if(current)setLocal(id||null);
  }).catch(()=>{if(current)setLocal(null);});
  return ()=>{current=false;active.current=false;};
 },[uid]);
 useEffect(()=>{
  if(opened)return;
  const subscription=AppState.addEventListener('change',setAppState);
  setAppState(AppState.currentState);
  return ()=>subscription.remove();
 },[opened]);

 const run=useCallback(task=>{
  if(running.current)return;
  running.current=true;setBusy(true);setMessage('');
  return Promise.resolve().then(task).catch(error=>{
   if(active.current)setMessage(walletErrorMessage(error));
  }).finally(()=>{
   running.current=false;
   if(active.current)setBusy(false);
  });
 },[]);
 const apply=useCallback((result,keepOpen=true)=>{
  if(!active.current)return;
  setPin('');setConfirm('');setCurrent('');setEditingPin(false);
  onUpdate(result,keepOpen);
 },[onUpdate]);
 const sign=security.pinConfigured?device?.signWithWalletLimit:device?.sign;
 const findingDevice=Boolean(sign&&security.bound&&local===undefined);
 const hasDevice=Boolean(sign&&security.bound&&local&&(!security.keyId||security.keyId===local));
 const showPin=pinMode||(!findingDevice&&!hasDevice);
 const unlockDevice=useCallback(()=>{
  if(!hasDevice||AppState.currentState!=='active')return;
  attemptedDeviceOnEntry.current=true;
  return run(async()=>{
   const {challenge}=await manage({op:'securityDeviceStart',keyId:local});
   if(!active.current||AppState.currentState!=='active')return;
   let signature;
   try{
    signature=await (security.pinConfigured?device.signWithWalletLimit(local,challenge):device.sign(local,challenge));
   }catch(error){
    if(!active.current)return;
    if(error?.code==='WALLET_DEVICE_LOCKOUT'&&security.pinConfigured){
     setPinMode(true);
     setMessage(ui('توقّف فتح المحفظة بالجهاز. أدخل رقم المحفظة السري.'));
     void manage({op:'securityDeviceLock',challenge}).catch(()=>{});
     return;
    }
    if(security.kind==='credential'&&security.pinConfigured&&error?.code==='WALLET_AUTH'){
     setPinMode(true);
     setMessage(ui('أدخل الرقم السري للمحفظة للمتابعة.'));
     return;
    }
    if(error?.code==='WALLET_KEY'&&security.pinConfigured)setPinMode(true);
    throw error;
   }
   if(!active.current)return;
   apply(await manage({op:'securityDeviceUnlock',challenge,signature}));
  });
 },[apply,attemptedDeviceOnEntry,hasDevice,local,manage,run,security.kind,security.pinConfigured]);
 useEffect(()=>{
  if(!opened&&!pinMode&&hasDevice&&appState==='active'&&!attemptedDeviceOnEntry.current)void unlockDevice();
 },[opened,pinMode,hasDevice,appState,attemptedDeviceOnEntry,unlockDevice]);
 function unlockPin(){
  attemptedDeviceOnEntry.current=true;
  return run(async()=>{
   const result=await manage({op:'securityUnlockPin',pin});
   setPinMode(false);
   apply(result);
  });
 }
 function savePin() {
  return run(async()=>apply(await manage({op:'securitySetPin',pin,currentPin:current,grant})));
 }
 function enableDevice() {
  return run(async()=>{
   const key=await createWalletKey(kind);
   const {challenge}=await manage({op:'securityEnableStart',grant,kind,keyId:key.id,publicKey:key.publicKey});
   const signature=await device.sign(key.id,challenge);
   const result=await manage({op:'securityEnable',challenge,signature,grant});
   await device.activateKey(uid,key.id);
   if(active.current)setLocal(key.id);
   apply(result);
  });
 }
 if(!opened)return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.title}>{ui('فتح محفظة الأرباح')}</Text>
  {findingDevice&&!pinMode&&<Text accessibilityLiveRegion="polite" style={s.text}>{ui('جارٍ التحقق...')}</Text>}
  {hasDevice&&!pinMode&&<Action label={security.kind==='biometric'?'فتح بالبصمة':'فتح بقفل شاشة الجهاز'} disabled={busy} onPress={unlockDevice}/>}
  {security.pinConfigured&&(hasDevice||findingDevice)&&!pinMode&&<Action label="استخدام الرقم السري للمحفظة" disabled={busy} onPress={()=>{attemptedDeviceOnEntry.current=true;setPinMode(true);}}/>}
  {security.pinConfigured&&showPin&&<>
   <PinField label="الرقم السري للمحفظة" value={pin} onChange={setPin} busy={busy}/>
   <Action label="فتح المحفظة" disabled={busy||!six(pin)} onPress={unlockPin}/>
  </>}
  {!security.pinConfigured&&!hasDevice&&!findingDevice&&<Text style={s.text}>{ui('افتح هذه المحفظة من جهازها المعتمد ثم عيّن رقمًا سريًا.')}</Text>}
  {!!message&&<Text accessibilityRole="alert" style={s.error}>{message}</Text>}
  {onBack&&<Action label="رجوع" onPress={onBack}/>}
 </View>;

 return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.title}>{ui('حماية محفظة الأرباح')}</Text>
  {!editingPin
   ?<Action label={security.pinConfigured?'تغيير الرقم السري':'تعيين رقم سري للمحفظة'} disabled={busy} onPress={()=>{setMessage('');setEditingPin(true);}}/>
   :<>
    {security.pinConfigured&&<PinField label="الرقم السري الحالي للمحفظة" value={current} onChange={setCurrent} busy={busy}/>}
    <PinField label="رقم سري جديد للمحفظة من 6 أرقام" value={pin} onChange={setPin} busy={busy}/>
    <PinField label="أعد كتابة الرقم السري للمحفظة" value={confirm} onChange={setConfirm} busy={busy}/>
    <Action label="حفظ الرقم السري" disabled={busy||!six(pin)||pin!==confirm||Boolean(security.pinConfigured&&!six(current))} onPress={savePin}/>
    <Action label="إلغاء" disabled={busy} onPress={()=>{setEditingPin(false);setPin('');setConfirm('');setCurrent('');}}/>
   </>}
  {security.pinConfigured&&!editingPin&&device&&<>
   {security.bound&&<Text style={s.text}>{ui(security.kind==='biometric'?'البصمة مفعّلة':'فتح المحفظة بقفل الجهاز مفعّل')}</Text>}
   <View style={s.methods}>
    <Action label="بصمة الوجه أو الإصبع" selected={kind==='biometric'} disabled={busy} onPress={()=>setKind('biometric')}/>
    <Action label="قفل شاشة الجهاز" selected={kind==='credential'} disabled={busy} onPress={()=>setKind('credential')}/>
   </View>
   <Action label={security.bound?'تغيير طريقة فتح المحفظة':'تفعيل طريقة فتح المحفظة'} disabled={busy||!grant} onPress={enableDevice}/>
  </>}
  {!!message&&<Text accessibilityRole="alert" style={s.error}>{message}</Text>}
 </View>;
}

const s=StyleSheet.create({
 panel:{backgroundColor:theme.paper,borderRadius:14,padding:18,gap:10,marginVertical:9},
 title:{fontSize:19,fontWeight:'900',color:theme.ink},text:{color:theme.ink,lineHeight:23},
 field:{gap:5},input:{padding:12,borderWidth:1,borderColor:theme.line,borderRadius:10,color:theme.ink},
 button:{backgroundColor:theme.canvas,borderColor:theme.line,borderWidth:1,borderRadius:9,padding:10},
 selected:{backgroundColor:theme.mint},disabled:{opacity:.5},methods:{flexDirection:'row',flexWrap:'wrap',gap:8},
 error:{color:theme.danger,lineHeight:23}
});

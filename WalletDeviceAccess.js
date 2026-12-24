import SecretInput from './SecretInput';
import React,{useEffect,useRef,useState} from 'react';
import {StyleSheet,TextInput,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {ui,uiError} from './interface-language.mjs';
import {theme} from './ClipiTheme';

const device=requireOptionalNativeModule('ClipiWalletDevice');
const digitInput=text=>text.replace(/[٠-٩]/g,digit=>'٠١٢٣٤٥٦٧٨٩'.indexOf(digit)).replace(/\D/g,'');
const methods=[['biometric','بصمة الوجه أو الإصبع'],['credential','قفل شاشة الجهاز']];
const errorStages={
 'wallet/app-check-init':['تعذّر تشغيل فحص حماية التطبيق.','W-INIT'],
 'wallet/app-check-token':['تعذّر الحصول على تأكيد الحماية من Firebase.','W-TOKEN'],
 'wallet/app-check-rejected':['رفض Google Play التحقق من النسخة أو الجهاز.','W-ATTEST'],
 'wallet/network':['تعذّر الاتصال بسيرفر المحفظة.','W-NET'],
 WALLET_AUTH:['تعذّرت مصادقة الجهاز. حاول مرة أخرى.','W-AUTH'],
 WALLET_KEY:['مفتاح المحفظة غير متاح على هذا الجهاز.','W-KEY'],
 WALLET_SIGNATURE:['تعذّر تأكيد مفتاح المحفظة.','W-KEY'],
 WALLET_KEY_SETUP:['تعذّر إعداد مفتاح المحفظة. جرّب اختيار قفل شاشة الجهاز.','W-KEY-SETUP'],
};

export function walletErrorMessage(error){
 const stage=errorStages[error?.code];
 if(Array.isArray(stage))return ui(stage[0])+' ('+stage[1]+')';
 const message=uiError(error,'تعذّر تأكيد حماية المحفظة.');
 return Number.isInteger(error?.status)&&error.status>=400&&error.status<=599
  ?message+' (W-'+error.status+')':message;
}
export async function createWalletKey(kind){
 try{return await device.createKey(kind);}
 catch{throw Object.assign(new Error('Wallet key setup failed'),{code:'WALLET_KEY_SETUP'});}
}

export default function WalletDeviceAccess({uid,manage,grant,onUnlock,onBack}){
 const [status,setStatus]=useState(null),[local,setLocal]=useState(null);
 const [mode,setMode]=useState('unlock'),[kind,setKind]=useState('credential');
 const [email,setEmail]=useState(''),[code,setCode]=useState(''),[pin,setPin]=useState('');
 const [pending,setPending]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const lock=useRef(false),alive=useRef(true);

 async function run(task){
  if(lock.current)return;
  lock.current=true;setBusy(true);setMessage('');
  try{await task();}
  catch(error){if(alive.current)setMessage(walletErrorMessage(error));}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function refresh(){
  const [key,next]=await Promise.all([
   device.getKey(uid).catch(()=>{throw Object.assign(new Error('Wallet key unavailable'),{code:'WALLET_KEY'});}),
   manage({op:'status'}),
  ]);
  if(alive.current){setStatus(next);setLocal(key);}
  return {status:next,local:key};
 }
 useEffect(()=>{
  alive.current=true;
  if(device&&uid)void run(refresh);
  return()=>{alive.current=false;};
 },[uid]);
 if(!device||!uid)return <View style={s.panel}>
  <Text style={s.label}>{ui('حماية المحفظة تحتاج نسخة أندرويد تدعم مفتاح الجهاز.')}</Text>
  {onBack&&<Action label="رجوع" onPress={onBack}/>}
 </View>;
 const changeMode=next=>{setMode(next);setPending(null);setEmail('');setCode('');setPin('');setMessage('');};
 function openRecovery(){
  return run(async()=>{
   const next=status||(await refresh()).status;
   if(!alive.current)return;
   if(!next.recoveryEmail){
    setMessage(ui('لا يوجد بريد استرداد مؤكّد. افتح المحفظة لإضافة بريدك أول مرة.'));
    return;
   }
   changeMode('recover');
  });
 }
 const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
 const emailLabel=mode==='recover'?'بريد الاسترداد المرتبط بالمحفظة':'البريد الإلكتروني للاسترداد';
 const emailInput=<>
  <Text style={s.label}>{ui(emailLabel)}</Text>
  <TextInput placeholderTextColor={theme.secondary} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
    editable={!busy} keyboardType="email-address" placeholder={ui(emailLabel)}
    accessibilityLabel={ui(emailLabel)} style={s.input}/>
 </>;
 function unlock(){
  return run(async()=>{
   const current=status?{status,local}:await refresh();
   if(!current.status.bound&&current.status.pinConfigured&&pin.length!==6)return;
   const key=current.status.bound?null:await createWalletKey(kind);
   const id=key?.id||current.local;
   if(!id)throw Error(ui('المحفظة مرتبطة بجهاز آخر.'));
   const {challenge}=await manage({op:'challenge',publicKey:key?.publicKey});
   try{
    const signature=await device.sign(id,challenge);
    const result=await manage({op:'unlock',challenge,signature,pin});
    if(key)await device.activateKey(uid,id);
    if(alive.current){setStatus(old=>({...old,bound:true}));setLocal(id);await onUnlock(result.grant);}
   }finally{if(alive.current)setPin('');}
  });
 }
 function startEmail(purpose){
  return run(async()=>{
   const key=purpose==='recover'?await createWalletKey(kind):null;
   const result=await manage({op:'sendEmail',purpose,email:email.trim(),publicKey:key?.publicKey,grant});
   if(alive.current){setPending({...result,key,purpose});setCode('');}
  });
 }
 function confirmEmail(){
  return run(async()=>{
   const signature=pending.key?await device.sign(pending.key.id,pending.challenge):undefined;
   const result=await manage({op:'confirmEmail',purpose:pending.purpose,challenge:pending.challenge,signature,code,grant});
   if(pending.key)await device.activateKey(uid,pending.key.id);
   if(!alive.current)return;
   if(pending.key)setLocal(pending.key.id);
   setStatus(old=>({...old,bound:true,recoveryEmail:result.recoveryEmail}));
   setMode('unlock');setPending(null);setCode('');setEmail('');
   if(result.grant)await onUnlock(result.grant);
  });
 }
 function rotate(){
  return run(async()=>{
   const key=await createWalletKey(kind);
   const {challenge}=await manage({op:'rotateStart',publicKey:key.publicKey,grant});
   const signature=await device.sign(key.id,challenge);
   const result=await manage({op:'rotate',challenge,signature,grant});
   await device.activateKey(uid,key.id);
   if(alive.current){setLocal(key.id);setMode('unlock');await onUnlock(result.grant);}
  });
 }

 const kinds=<View style={s.row}>{methods.map(([id,label])=>
  <Action key={id} label={label} disabled={busy} selected={kind===id} onPress={()=>setKind(id)}/>)}</View>;
 const confirmation=pending&&<View>
  <Text style={s.label}>{ui('رمز التأكيد أُرسل إلى')} · {pending.recoveryEmail}</Text>
  <TextInput placeholderTextColor={theme.secondary} value={code} onChangeText={text=>setCode(digitInput(text))} keyboardType="number-pad" maxLength={8}
    placeholder={ui('رمز التأكيد')} accessibilityLabel={ui('رمز التأكيد')} style={s.input}/>
  <Action label={pending.purpose==='recover'?'إلغاء المفاتيح القديمة وربط هذا الجهاز':'تأكيد بريد الاسترداد'} disabled={busy||code.length!==8} onPress={confirmEmail}/>
 </View>;

 if(grant)return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.heading}>{ui('بريد استرداد المحفظة')}</Text>
  {status?.recoveryEmail&&<Text style={s.label}>{status.recoveryEmail}</Text>}
  {mode==='email'?pending?confirmation:<>
    {emailInput}
    <Action label="إرسال رمز التأكيد" disabled={busy||!validEmail} onPress={()=>startEmail('verify')}/>
   </>:<Action label={status?.recoveryEmail?'تغيير بريد الاسترداد':'إضافة بريد استرداد'} disabled={busy} onPress={()=>changeMode('email')}/>}
  {mode==='email'&&<Action label="إلغاء" disabled={busy} onPress={()=>changeMode('unlock')}/>}
  {mode==='rotate'?<>
    {kinds}
    <Action label="تأكيد المفتاح الجديد" disabled={busy} onPress={rotate}/>
    <Action label="إلغاء" disabled={busy} onPress={()=>changeMode('unlock')}/>
   </>:mode!=='email'&&<Action label="تغيير مفتاح المحفظة" disabled={busy} onPress={()=>changeMode('rotate')}/>}
  {!!message&&<Text accessibilityRole="alert" style={s.error}>{message}</Text>}
 </View>;

 return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.heading}>{ui('محفظة Clipi محمية')}</Text>
  {mode!=='recover'&&<>
   {status&&!status.bound&&<>
    <Text style={s.label}>{ui('اختر وسيلة فتح المحفظة على جهازك المعتمد.')}</Text>{kinds}
    {status.pinConfigured&&<SecretInput placeholderTextColor={theme.secondary} value={pin} onChangeText={text=>setPin(digitInput(text))} keyboardType="number-pad" maxLength={6}
      placeholder={ui('الرقم السري الحالي')} accessibilityLabel={ui('الرقم السري الحالي')} style={s.input}/>}
   </>}
   <Action label="فتح المحفظة" disabled={busy||!!(status&&!status.bound&&status.pinConfigured&&pin.length!==6)} onPress={unlock}/>
   <Action label="استرداد المحفظة" disabled={busy} onPress={openRecovery}/>
   {status?.bound&&!local&&<Text style={s.label}>{ui('المحفظة مرتبطة بجهاز آخر.')}</Text>}
  </>}
  {mode==='recover'&&<>
   <Text style={s.label}>{ui('استرداد المحفظة يلغي صلاحية جميع المفاتيح القديمة.')}</Text>
   {pending?confirmation:<>
    {emailInput}
    {kinds}
    <Action label="إرسال رمز التأكيد" disabled={busy||!validEmail} onPress={()=>startEmail('recover')}/>
   </>}
   <Action label="إلغاء" disabled={busy} onPress={()=>changeMode('unlock')}/>
  </>}
  {busy&&<Text accessibilityLiveRegion="polite" style={s.label}>{ui('جارٍ التحقق...')}</Text>}
  {!!message&&<Text accessibilityRole="alert" style={s.error}>{message}</Text>}
  {onBack&&<Action label="رجوع" disabled={busy} onPress={onBack}/>}
 </View>;
}
function Action({label,onPress,disabled,selected}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled}
  style={[s.action,selected&&s.selected,disabled&&{opacity:.5}]} onPress={onPress}><Text style={s.text}>{ui(label)}</Text></Pressable>;
}
const s=StyleSheet.create({
 panel:{backgroundColor:theme.paper,padding:18,borderRadius:14,marginVertical:9,gap:8},
 row:{flexDirection:'row',flexWrap:'wrap',gap:8},heading:{fontSize:19,fontWeight:'900',color:theme.ink},
 input:{borderWidth:1,borderColor:theme.line,minHeight:46,borderRadius:9,padding:9,color:theme.ink,marginVertical:6},
 label:{color:theme.secondary,lineHeight:22},error:{color:theme.danger,lineHeight:22},
 action:{backgroundColor:theme.canvas,borderColor:theme.line,borderWidth:1,minHeight:44,padding:10,borderRadius:9,justifyContent:'center'},
 selected:{backgroundColor:theme.mint},text:{fontWeight:'800',color:theme.ink}
});

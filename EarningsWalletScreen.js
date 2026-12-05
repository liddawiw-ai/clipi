import {uiError,ui as appText,interfaceLocale} from './interface-language.mjs';
import {theme} from './ClipiTheme';
import React,{useEffect,useState,useRef} from 'react';
import {View,Text,TextInput,TouchableOpacity,ScrollView,Alert,StyleSheet,AppState} from 'react-native';
import auth from '@react-native-firebase/auth';
import functions from '@react-native-firebase/functions';
import * as LocalAuthentication from 'expo-local-authentication';
import appCheck from '@react-native-firebase/app-check';
import PayoutPicker from './PayoutPicker';
let attestation;
const call=name=>async payload=>{
 if(!attestation){
  const client=appCheck(),provider=client.newReactNativeFirebaseAppCheckProvider();
  provider.configure({android:{provider:'playIntegrity'},apple:{provider:'appAttestWithDeviceCheckFallback'}});
  attestation=client.initializeAppCheck({provider,isTokenAutoRefreshEnabled:true}).catch(e=>{attestation=null;throw e});
 }
 await attestation;
 return functions().httpsCallable(name)(payload);
};
const money=n=>'$'+((n||0)/100).toFixed(2);
const monthlyGoals=[{points:1000,valueMinor:2000},{points:2000},{points:3000},{points:4000}];
const diamondsPerGoalDollar=700;
const goalDiamonds=valueMinor=>Math.floor(valueMinor*diamondsPerGoalDollar/100);
export default function EarningsWalletScreen({onBack,request}){
 const [unlocked,setUnlocked]=useState(false),[unlocking,setUnlocking]=useState(false),[lockError,setLockError]=useState('');
 const lockRef=useRef(false);
 const authenticatingRef=useRef(false);
 const requestEpochRef=useRef(0);
 const [data,setData]=useState(null),[pin,setPin]=useState(''),[oldPin,setOldPin]=useState(''),[busy,setBusy]=useState(false);
 const [conversion,setConversion]=useState(null);
 async function load(){
  setBusy(true);
  const epoch=requestEpochRef.current;
  try{const r=await call('getEarningsWallet')({});if(epoch===requestEpochRef.current&&!lockRef.current)setData(r.data)}
  catch{if(epoch===requestEpochRef.current&&!lockRef.current)setData(null)}
  finally{setBusy(false)}
 }
 useEffect(()=>{
  let active=true;
  const subscription=AppState.addEventListener('change',state=>{
   if(state==='background'||(state==='inactive'&&!authenticatingRef.current)){
    lockRef.current=true;
    requestEpochRef.current+=1;
    if(active){setUnlocked(false);setData(null);setPin('');setOldPin('');setConversion(null)}
   }
  });
  return ()=>{active=false;subscription.remove()};
 },[]);
 async function unlockWallet(){
  if(unlocking)return;
  setUnlocking(true);setLockError('');
  lockRef.current=false;
  authenticatingRef.current=true;
  try{
   const result=await LocalAuthentication.authenticateAsync({
    promptMessage:'فتح محفظة Clipi',
    cancelLabel:'إلغاء',
    disableDeviceFallback:false,
    fallbackLabel:'رمز الجهاز',
   });
   if(result.success&&!lockRef.current){
    setUnlocked(true);
    await load();
   }else setLockError('لم ينجح التحقق. حاول مجددًا أو استخدم وسيلة قفل الجهاز إذا عرضها النظام.');
  }catch(e){setLockError('تعذر التحقق من الجهاز: '+e.message)}
  finally{authenticatingRef.current=false;setUnlocking(false)}
 }
 if(!unlocked)return <View style={[S.page,S.lockScreen]}>
  <Text style={S.lockIcon}>🔐</Text>
  <Text style={S.heading}>{appText("محفظة Clipi محمية")}</Text>
  <Text style={S.label}>{appText("افتح المحفظة ببصمة الوجه أو الإصبع أو رمز قفل الجهاز عند إتاحته من نظام التشغيل.")}</Text>
  <TouchableOpacity disabled={unlocking} onPress={unlockWallet} style={S.button}><Text style={S.buttonText}>{unlocking?appText('جارٍ التحقق...'):appText('فتح المحفظة بأمان')}</Text></TouchableOpacity>
  {!!lockError&&<Text style={S.error}>{lockError}</Text>}
  <TouchableOpacity onPress={onBack} style={S.button}><Text style={S.buttonText}>{appText("رجوع")}</Text></TouchableOpacity>
 </View>;

 async function savePin(){
  if(!/^\d{6}$/.test(pin))return Alert.alert(appText('الرقم السري'),appText('أدخل 6 أرقام'));
  setBusy(true);
  try{await call('setEarningsWalletPin')({pin,currentPin:oldPin});setPin('');setOldPin('');Alert.alert(appText('تم'),appText('تم حفظ الرقم السري'));await load()}
  catch(e){Alert.alert(appText('خطأ'),uiError(e))}finally{setBusy(false)}
 }
 const locale=interfaceLocale();
 const quantity=value=>value.toLocaleString(locale);
 const btn=(title,fn)=><TouchableOpacity disabled={busy} onPress={fn} style={S.button}><Text style={S.buttonText}>{appText(title)}</Text></TouchableOpacity>;
 return <ScrollView style={S.page} contentContainerStyle={S.body}>
  {btn('❮ رجوع',onBack)}
  <Text accessibilityRole="header" style={S.heading}>{appText('النقاط والسحب النقدي')}</Text>
  <View style={S.panel}>
   <Text style={S.section}>{appText('النقاط المتاحة')}</Text>
   <Text style={S.number}>{data?quantity(data.availablePoints):'…'}{appText(' نقطة')}</Text>
   {data&&<Text style={S.label}>{appText('نقاط معلقة: ')}{quantity(data.pendingPoints||0)}</Text>}
   {!data&&!busy&&<Text style={S.label}>{appText('تعذّر تأكيد الرصيد')}</Text>}
   {btn('تحديث المحفظة',load)}
  </View>
  <View style={S.panel}>
   <Text accessibilityRole="header" style={S.section}>{appText('تحويل')}</Text>
   <View style={S.options}>
    {[['diamonds','تحويل إلى ألماس'],['cash','تحويل إلى نقدي']].map(([method,label])=>
     <TouchableOpacity key={method} accessibilityRole="button" accessibilityState={{selected:conversion===method}}
       style={[S.option,conversion===method&&S.selected]} onPress={()=>setConversion(value=>value===method?null:method)}>
       <Text style={S.buttonText}>{appText(label)}</Text>
     </TouchableOpacity>)}
   </View>
   {conversion==='diamonds'&&<>
    <Text accessibilityLiveRegion="polite" style={S.label}>{appText('لكل دولار من قيمة الهدف تحصل على ')}{quantity(diamondsPerGoalDollar)}{appText(' ماسة')}</Text>
    <Text style={S.label}>{appText('تحويل الأهداف إلى ألماس لم يُفعّل بعد.')}</Text>
   </>}
   {conversion==='cash'&&<Text style={S.label}>{appText('السحب الحالي يعتمد على الرصيد المؤكد. تسوية الأهداف الشهرية لم تُفعّل بعد.')}</Text>}
  </View>
  {(!data||data.role==='host')&&<View style={S.panel}>
   <Text accessibilityRole="header" style={S.section}>{appText('أهداف المضيف الشهرية')}</Text>
   <View style={S.options}>{monthlyGoals.map(({points,valueMinor})=><View key={points} style={S.goal}>
    <Text style={S.buttonText}>{quantity(points)}{appText(' نقطة')}</Text>
    {valueMinor!==undefined&&<>
      <Text style={S.label}>{money(valueMinor)} · {appText('نقدي')}</Text>
      <Text style={S.label}>{quantity(goalDiamonds(valueMinor))}{appText(' ماسة')}</Text>
    </>}
   </View>)}</View>
   <Text style={S.label}>{appText('يُحتسب أعلى هدف مكتمل خلال الشهر.')}</Text>
   <Text style={S.label}>{appText('عند إغلاق الشهر برصيد من ٥٠٠ إلى ٩٩٩ نقطة، يكون خيار الهدف الأول ١٠ دولارات أو ترحيل التقدّم إلى الشهر التالي.')}</Text>
  </View>}
  {conversion==='cash'&&<PayoutPicker verifyEmail={()=>auth().currentUser.sendEmailVerification()} request={request} call={call} data={data} reload={load}/>}
  {data&&<View style={S.panel}>
   <Text style={S.heading}>{appText("🔐 الرقم السري للمحفظة")}</Text>
   {data?.pinConfigured&&<TextInput style={S.input} secureTextEntry keyboardType="number-pad" maxLength={6} value={oldPin} onChangeText={setOldPin} placeholder={appText("الرقم الحالي")}/>}
   <TextInput style={S.input} secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={setPin} placeholder={appText("الرقم الجديد - 6 أرقام")}/>
   {btn(data?.pinConfigured?'تغيير الرقم السري':'إنشاء الرقم السري',savePin)}
   <Text style={S.label}>{appText("يستخدم السحب النقاط المتاحة في محفظة الأرباح.")}</Text>
  </View>}
 </ScrollView>
}
const S=StyleSheet.create({
 lockScreen:{justifyContent:'center',padding:24,alignItems:'center',backgroundColor:theme.canvas},lockIcon:{fontSize:62,marginBottom:18},error:{color:theme.danger,textAlign:'center',marginTop:12},
 page:{flex:1,backgroundColor:theme.canvas},body:{padding:18,paddingTop:45,paddingBottom:35},
 panel:{backgroundColor:theme.paper,padding:18,borderRadius:14,marginVertical:10},
 heading:{fontSize:21,fontWeight:'900',color:theme.ink,marginBottom:12},
 number:{fontSize:28,fontWeight:'900',color:theme.ink,marginBottom:8},
 section:{fontSize:17,color:theme.ink,fontWeight:'900',marginBottom:8},
 label:{color:theme.secondary,marginVertical:5,lineHeight:21},
 button:{backgroundColor:theme.mint,padding:14,borderRadius:12,marginTop:9,alignItems:'center'},
 options:{flexDirection:'row',flexWrap:'wrap',gap:8},
 option:{flexGrow:1,minHeight:44,justifyContent:'center',alignItems:'center',padding:8,borderRadius:10,borderColor:theme.line,borderWidth:1},
 goal:{width:'47%',backgroundColor:theme.canvas,padding:9,borderRadius:9},
 selected:{backgroundColor:theme.mint},
 buttonText:{color:theme.ink,fontWeight:'900'},
 input:{backgroundColor:theme.paper,padding:13,borderRadius:9,marginVertical:7,color:theme.ink}
});

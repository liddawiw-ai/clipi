import {uiError,ui as appText,interfaceLocale} from './interface-language.mjs';
import {theme} from './ClipiTheme';
import React,{useCallback,useEffect,useState,useRef} from 'react';
import {View,Text,TextInput,TouchableOpacity,ScrollView,Alert,StyleSheet,AppState,Platform} from 'react-native';
import auth from '@react-native-firebase/auth';
import functions from '@react-native-firebase/functions';
import WalletDeviceAccess from './WalletDeviceAccess';
import appCheck from '@react-native-firebase/app-check';
import PayoutPicker from './PayoutPicker';
let attestation;
async function initializeAttestation(){
 if(!attestation){
  const client=appCheck(),provider=client.newReactNativeFirebaseAppCheckProvider();
  provider.configure({android:{provider:'playIntegrity'},apple:{provider:'appAttestWithDeviceCheckFallback'}});
  attestation=client.initializeAppCheck({provider,isTokenAutoRefreshEnabled:true}).catch(e=>{attestation=null;throw e});
 }
 return attestation;
}
const call=name=>async payload=>{
 await initializeAttestation();
 return functions().httpsCallable(name)(payload);
};
const workerOps={getEarningsWallet:'walletRead',getWalletOverview:'walletOverview',setEarningsWalletPin:'walletSavePin'};
const android=Platform.OS==='android';
async function walletRequest(request,op,payload){
 try{await initializeAttestation();}
 catch{throw Object.assign(new Error('App Check initialization failed'),{code:'wallet/app-check-init'});}
 let token;
 try{({token}=await appCheck().getToken());}
 catch(error){
  const rejected=/app attestation failed|\b403\b|permission.denied/i.test(error?.message||'');
  throw Object.assign(new Error('App Check token unavailable'),{code:rejected?'wallet/app-check-rejected':'wallet/app-check-token'});
 }
 if(!token)throw Object.assign(new Error('App Check token unavailable'),{code:'wallet/app-check-token'});
 try{return await request(op,payload,token);}
 catch(error){
  if(error instanceof TypeError&&!error.status)
   throw Object.assign(new Error('Wallet network request failed'),{code:'wallet/network'});
  throw error;
 }
}
const money=n=>'$'+((n||0)/100).toFixed(2);
const monthlyGoals=[{points:1000,valueMinor:2000},{points:2000},{points:3000},{points:4000}];
const diamondsPerGoalDollar=700;
const goalDiamonds=valueMinor=>Math.floor(valueMinor*diamondsPerGoalDollar/100);
export default function EarningsWalletScreen({onBack,request,renderWallet}){
 const [grant,setGrant]=useState(null);
 const grantRef=useRef(null);
 const lockRef=useRef(true);
 const requestEpochRef=useRef(0);
 const [data,setData]=useState(null),[pin,setPin]=useState(''),[oldPin,setOldPin]=useState(''),[busy,setBusy]=useState(false);
 const [conversion,setConversion]=useState(null),[balanceError,setBalanceError]=useState('');
 const uid=auth().currentUser?.uid;
 const isOverview=!!renderWallet;
 const manage=useCallback(async payload=>android
   ?walletRequest(request,'walletManageDevice',{device:payload})
   :(await call('manageWalletDevice')(payload)).data,[request]);
 const clear=useCallback(()=>{
  lockRef.current=true;requestEpochRef.current+=1;grantRef.current=null;
  setGrant(null);setData(null);setBalanceError('');setPin('');setOldPin('');setConversion(null);setBusy(false);
 },[]);
 const protectedCall=useCallback(name=>async payload=>{
  if(!grantRef.current)throw Error('محفظة Clipi محمية');
  const input={...payload,deviceGrant:grantRef.current};
  try{
   if(android&&workerOps[name])return {data:await walletRequest(request,workerOps[name],input)};
   return await call(name)(input);
  }catch(error){
   if((error.code==='functions/permission-denied'||error.status===403)&&['getEarningsWallet','getWalletOverview'].includes(name))clear();
   throw error;
  }
 },[clear,request]);
 const protectedRequest=useCallback((op,payload={})=>{
  if(!grantRef.current)throw Error('محفظة Clipi محمية');
  const input={...payload,deviceGrant:grantRef.current};
  return android?walletRequest(request,op,input):request(op,input);
 },[request]);
 const load=useCallback(async()=>{
  setBusy(true);
  const epoch=++requestEpochRef.current;
  try{
   const result=await protectedCall(isOverview?'getWalletOverview':'getEarningsWallet')({});
   if(epoch===requestEpochRef.current&&!lockRef.current){setData(result.data);setBalanceError('');}
  }catch(error){
   if(epoch===requestEpochRef.current&&!lockRef.current){
    setData(null);setBalanceError(uiError(error,'تعذّر تأكيد الرصيد'));
   }
  }finally{if(epoch===requestEpochRef.current)setBusy(false);}
 },[isOverview,protectedCall]);
 function unlock(next){
  if(!next||AppState.currentState==='background'||auth().currentUser?.uid!==uid)return;
  grantRef.current=next;lockRef.current=false;setGrant(next);
 }
 useEffect(()=>{
  if(!grant)return;
  void load();
  if(!isOverview)return;
  const timer=setInterval(load,15_000);
  return ()=>clearInterval(timer);
 },[grant,isOverview,load]);
 useEffect(()=>{
  if(!grant)return;
  const timer=setTimeout(clear,295_000);
  return ()=>clearTimeout(timer);
 },[clear,grant]);
 useEffect(()=>{
  const subscription=AppState.addEventListener('change',state=>{if(state==='background')clear();});
  return ()=>{subscription.remove();grantRef.current=null;lockRef.current=true;requestEpochRef.current+=1;};
 },[clear]);
 const access=<WalletDeviceAccess key={grant?'settings':'locked'} uid={uid} manage={manage} grant={grant} onUnlock={unlock} onBack={onBack}/>;

 async function savePin(){
  if(!/^\d{6}$/.test(pin))return Alert.alert(appText('الرقم السري'),appText('أدخل 6 أرقام'));
  setBusy(true);
  try{await protectedCall('setEarningsWalletPin')({pin,currentPin:oldPin});setPin('');setOldPin('');Alert.alert(appText('تم'),appText('تم حفظ الرقم السري'));await load()}
  catch(e){Alert.alert(appText('خطأ'),uiError(e))}finally{setBusy(false)}
 }
 const locale=interfaceLocale();
 const quantity=value=>value.toLocaleString(locale);
 const btn=(title,fn,disabled=busy)=><TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={fn} style={S.button}><Text style={S.buttonText}>{appText(title)}</Text></TouchableOpacity>;
 const lockButton=btn('قفل المحفظة',clear,false);
 if(!grant)return <ScrollView style={S.page} contentContainerStyle={S.body}>{access}</ScrollView>;
 if(renderWallet)return renderWallet(lockButton,access,data,balanceError,load);
 return <ScrollView style={S.page} contentContainerStyle={S.body}>
  {btn('❮ رجوع',onBack,false)}
  {lockButton}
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
  {conversion==='cash'&&<PayoutPicker verifyEmail={()=>auth().currentUser.sendEmailVerification()} request={protectedRequest} call={protectedCall} data={data} reload={load}/>}
  {data&&<View style={S.panel}>
   <Text style={S.heading}>{appText("🔐 الرقم السري للمحفظة")}</Text>
   {data?.pinConfigured&&<><Text style={S.label}>{appText("الرقم السري الحالي للمحفظة")}</Text><TextInput accessibilityLabel={appText("الرقم السري الحالي للمحفظة")} placeholderTextColor={theme.secondary} style={S.input} secureTextEntry keyboardType="number-pad" maxLength={6} value={oldPin} onChangeText={setOldPin} placeholder={appText("الرقم السري الحالي للمحفظة")}/></>}
   <Text style={S.label}>{appText("رقم سري جديد للمحفظة من 6 أرقام")}</Text>
   <TextInput accessibilityLabel={appText("رقم سري جديد للمحفظة من 6 أرقام")} placeholderTextColor={theme.secondary} style={S.input} secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={setPin} placeholder={appText("رقم سري جديد للمحفظة من 6 أرقام")}/>
   {btn(data?.pinConfigured?'تغيير الرقم السري':'إنشاء الرقم السري',savePin)}
   <Text style={S.label}>{appText("يستخدم السحب النقاط المتاحة في محفظة الأرباح.")}</Text>
  </View>}
  {access}
 </ScrollView>
}
const S=StyleSheet.create({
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

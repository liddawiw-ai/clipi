import {uiError,ui as appText,interfaceLocale} from './interface-language.mjs';
import {theme} from './ClipiTheme';
import React,{useCallback,useEffect,useState,useRef} from 'react';
import {View,Text,TextInput,TouchableOpacity,ScrollView,Alert,StyleSheet,AppState,Platform} from 'react-native';
import {randomUUID} from 'expo-crypto';
import auth from '@react-native-firebase/auth';
import functions from '@react-native-firebase/functions';
import WalletDeviceAccess,{walletErrorMessage} from './WalletDeviceAccess';
import WalletPinAccess from './WalletPinAccess';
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
async function readPhoneWallet(request, device){
 const controller=new AbortController();
 let timer;
 try{
  const timeout=new Promise((_,reject)=>{
   timer=setTimeout(()=>{
    reject(Object.assign(new Error('Wallet read timed out'),{code:'wallet/network'}));
    controller.abort();
   },12_000);
  });
  return await Promise.race([
   timeout,
   request('walletManageDevice',{device},undefined,controller.signal)
  ]);
 }finally{clearTimeout(timer)}
}
const money=n=>'$'+((n||0)/100).toFixed(2);
const monthlyGoals=[{points:1000,valueMinor:2000},{points:2000},{points:3000},{points:4000}];
const diamondsPerGoalDollar=700;
const goalDiamonds=valueMinor=>Math.floor(valueMinor*diamondsPerGoalDollar/100);
const phonePointExample=[1000,10000,50000,100000,200000];
function GiftEarnings({data,locale}) {
 const {hostRate,agentRate,pointsPerUsd,hostUnits,agentUnits,manages,affiliated,platformUnits}=data;
 const platformRate=100-hostRate-agentRate;
 const points=units=>(units/100).toLocaleString(locale,{maximumFractionDigits:2});
 const usd=units=>{
  const value=units/100/pointsPerUsd;
  try{return new Intl.NumberFormat(locale,{style:'currency',currency:'USD',maximumFractionDigits:4}).format(value);}
  catch{return '$'+value.toFixed(4);}
 };
 const amount=(label,units)=><View style={S.earnRow}>
  <Text style={S.label}>{appText(label)}</Text>
  <Text style={S.giftTotal}>{appText('النقاط')} {points(units)}  ·  {appText('المبلغ')} {usd(units)}</Text>
 </View>;
 const column=(value,key)=> <Text key={key} style={S.tableCell}>{value}</Text>;
 return <>
  <View style={S.panel}>
   <Text accessibilityRole="header" style={S.section}>{appText('أرباح الهدايا')}</Text>
   {amount('أرباح المضيف من الهدايا',hostUnits)}
   {(manages||agentUnits>0)&&amount('نقاط عمولة الوكيل',agentUnits)}
   {Number.isFinite(platformUnits)&&<Text style={S.label}>{appText('إجمالي حصة التطبيق من الهدايا')} · {points(platformUnits)} 💎</Text>}
   <Text style={S.label}>{appText('حصة المضيف من هدايا الألماس')} · {hostRate}%</Text>
   <Text style={S.label}>{appText('حصة الوكيل من هدايا الألماس')} · {agentRate}%</Text>
   <Text style={S.label}>{appText('تزيد قيمة عمولة الوكيل مع زيادة أرباح الهدايا.')}</Text>
   <Text style={S.label}>{appText('حصة التطبيق من هدايا الألماس')} · {platformRate}%</Text>
   {!affiliated&&<Text style={S.label}>{appText('حصة التطبيق مع مضيف مستقل')} · {100-hostRate}%</Text>}
  </View>
  <View style={S.panel}>
   <Text accessibilityRole="header" style={S.section}>{appText('جدول توزيع هدايا الوكالة')}</Text>
   <View style={S.tableRow}>
    {['ماس الهدايا','نقاط المضيف','عمولة الوكيل','حصة التطبيق'].map(label=>column(appText(label),label))}
   </View>
   {phonePointExample.map(diamonds=><View key={diamonds} style={S.tableRow}>
    {[diamonds.toLocaleString(locale),points(diamonds*hostRate),points(diamonds*agentRate),points(diamonds*platformRate)].map(column)}
   </View>)}
  </View>
 </>;
}
export default function EarningsWalletScreen({request,playStore=false}){
 const [grant,setGrant]=useState(null);
 const grantRef=useRef(null);
 const exchangeRef=useRef({nonce:null,inFlight:false});
 const lockRef=useRef(true);
 const requestEpochRef=useRef(0);
 const [data,setData]=useState(null),[pin,setPin]=useState(''),[oldPin,setOldPin]=useState(''),[busy,setBusy]=useState(false);
 const [conversion,setConversion]=useState(null),[balanceError,setBalanceError]=useState('');
 const uid=auth().currentUser?.uid;
 const [security,setSecurity]=useState(null),[securityError,setSecurityError]=useState('');
 const opened=android?Boolean(security&&(!security.protected||grant)):Boolean(grant);
 const accountEpoch=useRef(0);
 const loadSecurity=useCallback(async()=>{
  const epoch=++accountEpoch.current;
  setSecurityError('');
  try{
   const next=await readPhoneWallet(request,{op:'securityStatus'});
   if(typeof next?.protected!=='boolean')throw new Error('Invalid wallet protection status');
   if(epoch===accountEpoch.current&&auth().currentUser?.uid===uid)setSecurity(next);
  }catch(error){
   if(epoch===accountEpoch.current)setSecurityError(walletErrorMessage(error));
  }
 },[request,uid]);
 const manage=useCallback(async payload=>{
  if(!android)return (await call('manageWalletDevice')(payload)).data;
  const input={device:payload};
  if(payload.op==='securityUnlockPin')return request('walletManageDevice',input);
  try{return await walletRequest(request,'walletManageDevice',input);}
  catch(error){
   if(payload.op==='securitySetPin'&&error?.code?.startsWith('wallet/app-check-'))
    return request('walletManageDevice',input);
   throw error;
  }
 },[request]);
 const clear=useCallback(()=>{
  lockRef.current=true;requestEpochRef.current+=1;grantRef.current=null;
  setGrant(null);setData(null);setBalanceError('');setPin('');setOldPin('');setConversion(null);setBusy(false);
 },[]);
 const protectedCall=useCallback(name=>async payload=>{
  if(!grantRef.current)throw Error('محفظة Clipi محمية');
  const input={...payload,deviceGrant:grantRef.current};
  try{
   return await call(name)(input);
  }catch(error){
   if(error.code==='functions/permission-denied'&&name==='getEarningsWallet')clear();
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
   const next=android
    ?await readPhoneWallet(request,{op:'securityRead',grant:grantRef.current})
    :(await protectedCall('getEarningsWallet')({})).data;
   if(!Number.isSafeInteger(next?.availablePoints)||next.availablePoints<0)
    throw new Error('Invalid wallet balance');
   if(epoch===requestEpochRef.current){setData(next);setBalanceError('');}
  }catch(error){
   if(epoch===requestEpochRef.current){
    if(android&&error.status===403){clear();setSecurity(null);void loadSecurity();}
    else{setData(null);setBalanceError(uiError(error,'تعذّر تأكيد الرصيد'));}
   }
  }finally{if(epoch===requestEpochRef.current)setBusy(false);}
 },[request,protectedCall,clear,loadSecurity]);
 function unlock(next){
  if(!next||AppState.currentState==='background'||auth().currentUser?.uid!==uid)return;
  grantRef.current=next;lockRef.current=false;setGrant(next);
 }
 function applySecurity(result,keepOpen){
  if(auth().currentUser?.uid!==uid)return;
  accountEpoch.current+=1;
  if(result.status)setSecurity(result.status);
  if(keepOpen&&result.grant)unlock(result.grant);
  else if(!keepOpen)clear();
 }
 useEffect(()=>{
  if(android)void loadSecurity();
  return ()=>{accountEpoch.current+=1;};
 },[loadSecurity]);
 useEffect(()=>{if(opened)void load();},[opened,grant,load]);
 useEffect(()=>{
  if(!grant)return;
  const timer=setTimeout(clear,295_000);
  return ()=>clearTimeout(timer);
 },[clear,grant]);
 useEffect(()=>{
  const subscription=AppState.addEventListener('change',state=>{
   if(state==='background'){if(android)accountEpoch.current+=1;clear();}
   if(android&&state==='active')void loadSecurity();
  });
  return ()=>{subscription.remove();grantRef.current=null;lockRef.current=true;requestEpochRef.current+=1;};
 },[clear,loadSecurity]);
 const access=<WalletDeviceAccess key={grant?'settings':'locked'} uid={uid} manage={manage} grant={grant} onUnlock={unlock}/>;

 async function savePin(){
  if(!/^\d{6}$/.test(pin))return Alert.alert(appText('الرقم السري'),appText('أدخل 6 أرقام'));
  setBusy(true);
  try{await protectedCall('setEarningsWalletPin')({pin,currentPin:oldPin});setPin('');setOldPin('');Alert.alert(appText('تم'),appText('تم حفظ الرقم السري'));await load()}
  catch(e){Alert.alert(appText('خطأ'),uiError(e))}finally{setBusy(false)}
 }
 const exchangePolicy=data?.giftEarnings;
 const exchangeAvailable=Number.isSafeInteger(exchangePolicy?.exchangeAvailableUnits)&&exchangePolicy.exchangeDiamonds===1000;
 const canExchange=exchangeAvailable&&exchangePolicy.exchangeAvailableUnits>=100_000&&Boolean(grant);
 async function exchangePoints(){
  const operation=exchangeRef.current;
  if(operation.inFlight||!grantRef.current||auth().currentUser?.uid!==uid||AppState.currentState!=='active')return;
  operation.inFlight=true;
  operation.nonce??=randomUUID();
  const epoch=requestEpochRef.current;
  setBusy(true);
  try{
   await protectedRequest('walletExchangePoints',{nonce:operation.nonce});
   operation.nonce=null;
   if(epoch!==requestEpochRef.current)return;
   Alert.alert(appText('تم'),appText('تم إضافة ١٠٠٠ ماسة إلى رصيدك.'));
   await load();
  }catch(error){
   if(error.status===409)operation.nonce=null;
   if(epoch===requestEpochRef.current){
    Alert.alert(appText('خطأ'),uiError(error,'تعذّر تبديل النقاط. أعد المحاولة.'));
    if(error.status===409)await load();
   }
  }finally{
   operation.inFlight=false;
   if(epoch===requestEpochRef.current)setBusy(false);
  }
 }
 function confirmExchange(){
  Alert.alert(appText('تبديل النقاط إلى ألماس'),
   appText('سيتم خصم ١٠٠٠ نقطة من أرباح الهدايا وإضافة ١٠٠٠ ماسة إلى رصيدك.'),[
    {text:appText('إلغاء'),style:'cancel'},
    {text:appText('تأكيد التبديل'),onPress:exchangePoints}
   ]);
 }
 const locale=interfaceLocale();
 const quantity=value=>value.toLocaleString(locale);
 const btn=(title,fn,disabled=busy)=><TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={fn} style={S.button}><Text style={S.buttonText}>{appText(title)}</Text></TouchableOpacity>;
 const phoneAccess=security&&<WalletPinAccess uid={uid} security={security} grant={grant}
   opened={opened} manage={manage} onUpdate={applySecurity}/>;
 if(!opened)return <ScrollView style={S.page} contentContainerStyle={S.body}>
  {android?(phoneAccess||<>
   <Text style={S.label}>{securityError||appText('جارٍ التحقق...')}</Text>
   {!!securityError&&btn('إعادة المحاولة',loadSecurity,false)}
  </>):access}
 </ScrollView>;
 return <ScrollView style={S.page} contentContainerStyle={S.body}>
  {!!grant&&btn('قفل المحفظة',clear,false)}
  <Text accessibilityRole="header" style={S.heading}>{appText('النقاط والسحب النقدي')}</Text>
  {android&&[data?.giftEarnings?.hostRate,data?.giftEarnings?.agentRate,data?.giftEarnings?.hostUnits,data?.giftEarnings?.agentUnits].every(Number.isFinite)&&
   Number.isFinite(data?.giftEarnings?.pointsPerUsd)&&data.giftEarnings.pointsPerUsd>0&&
   <GiftEarnings data={data.giftEarnings} locale={locale}/>}
  <View style={S.panel}>
   <Text style={S.section}>{appText(android?'الرصيد المؤكد للسحب':'النقاط المتاحة')}</Text>
   <Text style={S.number}>{data?quantity(data.availablePoints):'…'}{appText(' نقطة')}</Text>
   {data&&<Text style={S.label}>{appText('نقاط معلقة: ')}{quantity(data.pendingPoints||0)}</Text>}
   {!data&&!busy&&<Text style={S.label}>{balanceError||appText('تعذّر تأكيد الرصيد')}</Text>}
   {btn('تحديث المحفظة',load)}
  </View>
  <View style={S.panel}>
   <Text accessibilityRole="header" style={S.section}>{appText('تحويل')}</Text>
   <View style={S.options}>
    {(android?[['cash','تحويل إلى نقدي']]:[['diamonds','تحويل إلى ألماس'],['cash','تحويل إلى نقدي']]).map(([method,label])=>
     <TouchableOpacity key={method} accessibilityRole="button" accessibilityState={{selected:conversion===method}}
       style={[S.option,conversion===method&&S.selected]} onPress={()=>setConversion(value=>value===method?null:method)}>
       <Text style={S.buttonText}>{appText(label)}</Text>
     </TouchableOpacity>)}
   </View>
   {conversion==='diamonds'&&<>
    <Text accessibilityLiveRegion="polite" style={S.label}>{appText('لكل دولار من قيمة الهدف تحصل على ')}{quantity(diamondsPerGoalDollar)}{appText(' ماسة')}</Text>
    <Text style={S.label}>{appText('تحويل الأهداف إلى ألماس لم يُفعّل بعد.')}</Text>
   </>}
   {playStore&&<View style={S.panel}>
    <Text style={S.section}>{appText('تبديل النقاط إلى ألماس')}</Text>
    <Text style={S.label}>{appText('كل ١٠٠٠ نقطة هدايا = ١٠٠٠ ماسة')}</Text>
    {exchangeAvailable&&<Text style={S.label}>{appText('نقاط الهدايا المتاحة للتبديل: ')}{quantity(exchangePolicy.exchangeAvailableUnits/100)}</Text>}
    {exchangeAvailable&&!grant&&<Text style={S.label}>{appText('عيّن رقمًا سريًا وافتح المحفظة لتبديل النقاط.')}</Text>}
    {data&&!exchangeAvailable&&<Text style={S.label}>{appText('تبديل النقاط غير متاح حاليًا.')}</Text>}
    {btn('تبديل ١٠٠٠ نقطة',confirmExchange,busy||!canExchange)}
   </View>}
   {conversion==='cash'&&<Text style={S.label}>{appText(android?'السحب يعتمد على الرصيد المؤكد للسحب.':'السحب الحالي يعتمد على الرصيد المؤكد. تسوية الأهداف الشهرية لم تُفعّل بعد.')}</Text>}
  </View>
  {!android&&(!data||data.role==='host')&&<View style={S.panel}>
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
  {conversion==='cash'&&(!android||grant)&&<PayoutPicker verifyEmail={()=>auth().currentUser.sendEmailVerification()} request={protectedRequest} call={protectedCall} data={data} reload={load}/>}
  {conversion==='cash'&&android&&!grant&&<Text style={S.label}>{appText('عيّن رقمًا سريًا للمحفظة قبل طلب السحب.')}</Text>}
  {!android&&data&&<View style={S.panel}>
   <Text style={S.heading}>{appText("🔐 الرقم السري للمحفظة")}</Text>
   {data?.pinConfigured&&<><Text style={S.label}>{appText("الرقم السري الحالي للمحفظة")}</Text><TextInput accessibilityLabel={appText("الرقم السري الحالي للمحفظة")} placeholderTextColor={theme.secondary} style={S.input} secureTextEntry keyboardType="number-pad" maxLength={6} value={oldPin} onChangeText={setOldPin} placeholder={appText("الرقم السري الحالي للمحفظة")}/></>}
   <Text style={S.label}>{appText("رقم سري جديد للمحفظة من 6 أرقام")}</Text>
   <TextInput accessibilityLabel={appText("رقم سري جديد للمحفظة من 6 أرقام")} placeholderTextColor={theme.secondary} style={S.input} secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={setPin} placeholder={appText("رقم سري جديد للمحفظة من 6 أرقام")}/>
   {btn(data?.pinConfigured?'تغيير الرقم السري':'إنشاء الرقم السري',savePin)}
   <Text style={S.label}>{appText("يستخدم السحب النقاط المتاحة في محفظة الأرباح.")}</Text>
  </View>}
  {android?phoneAccess:access}
 </ScrollView>
}
const S=StyleSheet.create({
 earnRow:{marginVertical:5},giftTotal:{fontSize:18,fontWeight:'800',color:theme.ink},
 tableRow:{flexDirection:'row',borderBottomWidth:1,borderBottomColor:theme.line},
 tableCell:{flex:1,textAlign:'center',paddingVertical:9,paddingHorizontal:2,color:theme.ink},
 page:{flex:1,backgroundColor:theme.canvas},body:{padding:18,paddingBottom:35},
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

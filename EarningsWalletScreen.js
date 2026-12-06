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
async function walletRequest(request,op,payload,signal){
 try{await initializeAttestation();}
 catch{throw Object.assign(new Error('App Check initialization failed'),{code:'wallet/app-check-init'});}
 let token;
 try{({token}=await appCheck().getToken());}
 catch(error){
  const rejected=/app attestation failed|\b403\b|permission.denied/i.test(error?.message||'');
  throw Object.assign(new Error('App Check token unavailable'),{code:rejected?'wallet/app-check-rejected':'wallet/app-check-token'});
 }
 if(!token)throw Object.assign(new Error('App Check token unavailable'),{code:'wallet/app-check-token'});
 try{return await request(op,payload,token,signal);}
 catch(error){
  if(error instanceof TypeError&&!error.status)
   throw Object.assign(new Error('Wallet network request failed'),{code:'wallet/network'});
  throw error;
 }
}
async function readWalletWithDeadline(read){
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
   read(controller.signal)
  ]);
 }finally{clearTimeout(timer)}
}
const readPhoneWallet=(request,device)=>readWalletWithDeadline(
 signal=>request('walletManageDevice',{device},undefined,signal));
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
   <Text style={S.label}>{appText('نسب توزيع هدايا الألماس المعروضة معتمدة للمرحلة التجريبية. قد ترتفع أو تنخفض عند مراجعة السياسة وفقًا لرسوم الدفع وتكاليف تشغيل التطبيق والخوادم. تسري أي نسب جديدة على الهدايا المرسلة من تاريخ سريانها.')}</Text>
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
 const exchangeRef=useRef({nonce:null,points:null,inFlight:false});
 const lockRef=useRef(true);
 const requestEpochRef=useRef(0);
 const [data,setData]=useState(null),[pin,setPin]=useState(''),[oldPin,setOldPin]=useState(''),[busy,setBusy]=useState(false);
 const [conversion,setConversion]=useState(null),[balanceError,setBalanceError]=useState('');
 const [exchangeInput,setExchangeInput]=useState('1000'),[exchangeError,setExchangeError]=useState('');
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
  const invoke=signal=>android?walletRequest(request,op,input,signal):request(op,input,undefined,signal);
  return op==='hostEarnings'?readWalletWithDeadline(invoke):invoke();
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
 const exchangePointsRequested=Number(exchangeInput);
 const validExchange=/^\d+$/.test(exchangeInput)&&Number.isSafeInteger(exchangePointsRequested*100)&&
  exchangePointsRequested>=1000&&exchangePointsRequested%1000===0;
 const enoughPoints=exchangeAvailable&&validExchange&&exchangePolicy.exchangeAvailableUnits>=exchangePointsRequested*100;
 const supportedAmount=exchangePointsRequested===1000||exchangePolicy?.exchangeSupportsMultiples===true;
 const retryExchange=Boolean(exchangeRef.current.nonce&&exchangeRef.current.points===exchangePointsRequested);
 const canExchange=(retryExchange||(enoughPoints&&supportedAmount))&&Boolean(grant)&&!busy;
 function openExchange(){
  const operation=exchangeRef.current;
  setExchangeInput(String(operation.points??1000));
  setExchangeError('');
  setConversion('exchange');
 }
 async function exchangePoints(points){
  const operation=exchangeRef.current;
  if(operation.inFlight||!grantRef.current||auth().currentUser?.uid!==uid||AppState.currentState!=='active')return;
  if(operation.nonce&&operation.points!==points)return;
  operation.inFlight=true;
  operation.points=points;
  operation.nonce??=randomUUID();
  const epoch=requestEpochRef.current;
  setExchangeError('');
  setBusy(true);
  try{
   const receipt=await protectedRequest('walletExchangePoints',{nonce:operation.nonce,points});
   if(receipt?.nonce!==operation.nonce||receipt.points!==points||receipt.diamonds!==points)
    throw new Error('Unexpected points exchange receipt');
   operation.nonce=null;
   operation.points=null;
   if(epoch!==requestEpochRef.current)return;
   Alert.alert(appText('تم التبديل'), quantity(points)+' '+appText('ماسة أُضيفت إلى رصيدك.'));
   await load();
  }catch(error){
   if([400,403,409].includes(error.status)){operation.nonce=null;operation.points=null;}
   if(epoch===requestEpochRef.current){
    setExchangeError(walletErrorMessage(error));
    if(error.status===409)await load();
   }
  }finally{
   operation.inFlight=false;
   if(epoch===requestEpochRef.current)setBusy(false);
  }
 }
 function confirmExchange(){
  if(!canExchange)return;
  const points=exchangePointsRequested;
  Alert.alert(appText('تأكيد التبديل'),
   quantity(points)+' '+appText('نقطة')+' → '+quantity(points)+' '+appText('ماسة'),[
    {text:appText('إلغاء'),style:'cancel'},
    {text:appText('تحويل'),onPress:()=>exchangePoints(points)}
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
 const actionPage=(title,body)=><View style={S.page}>
  <View style={S.actionHeader}>
   {btn('رجوع إلى المحفظة',()=>setConversion(null),false)}
   <Text accessibilityRole="header" style={S.section}>{appText(title)}</Text>
  </View>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={S.body}>{body}</ScrollView>
 </View>;
 if(conversion==='exchange'&&playStore)return actionPage('تبديل النقاط بالألماس',<>
  <View style={S.panel}>
   <Text style={S.label}>{appText('كل ١٠٠٠ نقطة هدايا = ١٠٠٠ ماسة')}</Text>
   <Text style={S.label}>{appText('نقاط الهدايا المتاحة للتبديل: ')}{exchangeAvailable?quantity(exchangePolicy.exchangeAvailableUnits/100):'…'}</Text>
   <Text style={S.label}>{appText('عدد النقاط')}</Text>
   <TextInput accessibilityLabel={appText('عدد النقاط')} style={S.input} keyboardType="number-pad"
    placeholder={appText('أدخل عدد النقاط')} placeholderTextColor={theme.secondary}
    value={exchangeInput} maxLength={16} editable={!busy&&!exchangeRef.current.nonce}
    onChangeText={value=>setExchangeInput(value.replace(/[٠-٩۰-۹]/g,digit=>
     String(digit.charCodeAt(0)-(digit<'۰'?0x660:0x6f0))).replace(/[\s,٬]/g,''))}/>
   {validExchange&&<Text style={S.number}>{quantity(exchangePointsRequested)} {appText('ماسة')}</Text>}
   {!validExchange&&<Text style={S.label}>{appText('أدخل عدد نقاط من مضاعفات ١٠٠٠.')}</Text>}
   {exchangeAvailable&&validExchange&&!enoughPoints&&!retryExchange&&<Text style={S.label}>{appText('رصيد نقاط الهدايا غير كافٍ لهذا التبديل.')}</Text>}
   {exchangeAvailable&&validExchange&&enoughPoints&&!supportedAmount&&!retryExchange&&<Text style={S.label}>{appText('تبديل أكثر من ١٠٠٠ نقطة غير متاح حاليًا.')}</Text>}
   {!exchangeAvailable&&<Text style={S.label}>{busy?appText('جارٍ التحقق...'):balanceError||appText('تعذّر تأكيد الرصيد')}</Text>}
   {!grant&&<Text style={S.label}>{appText('عيّن رقمًا سريًا وافتح المحفظة لتبديل النقاط.')}</Text>}
   {!!exchangeError&&<Text accessibilityRole="alert" style={S.label}>{exchangeError}</Text>}
   {btn('تحويل',confirmExchange,!canExchange)}
   {!exchangeAvailable&&!busy&&btn('إعادة المحاولة',load,false)}
  </View>
  {!grant&&phoneAccess}
 </>);
 if(conversion==='cash')return actionPage('سحب الأرباح',android&&!grant?
  <View style={S.panel}>
   <Text style={S.label}>{appText('عيّن رقمًا سريًا للمحفظة قبل طلب السحب.')}</Text>
   {phoneAccess}
  </View>:
  <PayoutPicker verifyEmail={()=>auth().currentUser.sendEmailVerification()} request={protectedRequest} call={protectedCall}
    data={data} reload={load} confirmedUsdMinor={android?data?.availablePoints:undefined}/>);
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
    {(android?[['cash','سحب الأرباح']]:[['diamonds','تحويل إلى ألماس'],['cash','سحب الأرباح']]).map(([method,label])=>
     <TouchableOpacity key={method} accessibilityRole="button" accessibilityState={{selected:conversion===method}}
       style={[S.option,conversion===method&&S.selected]} onPress={()=>setConversion(value=>value===method?null:method)}>
       <Text style={S.buttonText}>{appText(label)}</Text>
     </TouchableOpacity>)}
   </View>
   {conversion==='diamonds'&&<>
    <Text accessibilityLiveRegion="polite" style={S.label}>{appText('لكل دولار من قيمة الهدف تحصل على ')}{quantity(diamondsPerGoalDollar)}{appText(' ماسة')}</Text>
    <Text style={S.label}>{appText('تحويل الأهداف إلى ألماس لم يُفعّل بعد.')}</Text>
   </>}
   {playStore&&btn('تبديل النقاط بالألماس',openExchange,false)}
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
 actionHeader:{paddingHorizontal:18,paddingBottom:10,backgroundColor:theme.canvas,gap:10},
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

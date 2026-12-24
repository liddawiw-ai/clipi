import React,{useEffect,useRef,useState} from 'react';
import {Alert,StyleSheet,TextInput,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {normalizeRoomNumber} from './ClipiHub';
import {ui,uiError} from './interface-language.mjs';
import {theme} from './ClipiTheme';
import DiamondFundingChoice from './DiamondFundingChoice';
import CopyableId from './CopyableId';

function Field({label,...props}){
  return <View style={s.field}>
    <Text style={s.label}>{ui(label)}</Text>
    <TextInput {...props} accessibilityLabel={ui(label)} placeholder={ui(label)}
      placeholderTextColor={theme.secondary} keyboardType="number-pad" style={s.input}/>
  </View>;
}
function Button({label,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[s.button,disabled&&s.disabled]}>
    <Text style={s.buttonText}>{ui(label)}</Text>
  </TouchableOpacity>;
}

const paymentMethods={bank:'تحويل بنكي',cliq:'كليك'};

const rechargeModes={
  deduct:{history:'ownerDiamondDeductionHistory',lookup:'ownerDiamondDeductionLookup',submit:'ownerDiamondDeduct',
    action:'خصم الألماس الحقيقي',confirm:'تأكيد خصم الألماس الحقيقي',success:'تم خصم الألماس الحقيقي'},
  owner:{history:'ownerDiamondHistory',lookup:'ownerDiamondLookup',submit:'ownerDiamondRecharge',
    action:'شحن الألماس',confirm:'تأكيد شحن الألماس',success:'تم شحن الألماس'},
  trial:{history:'phoneTrialGrantHistory',lookup:'ownerDiamondLookup',submit:'phoneTrialGrant',
    action:'منح ألماس تجريبي',confirm:'تأكيد منح الألماس التجريبي',success:'تم منح الألماس التجريبي'},
  agent:{history:'rechargeAgentTransfers',lookup:'rechargeAgentRecipient',submit:'rechargeAgentTransfer',
    action:'تحويل الألماس',confirm:'تأكيد تحويل الألماس',success:'تم تحويل الألماس'},
  stock:{history:'rechargeAgentAllocations',submit:'rechargeAgentAllocate',
    action:'تخصيص رصيد للوكيل',confirm:'تأكيد تخصيص رصيد الشحن',success:'تم تخصيص الرصيد للوكيل'},
};

export default function OwnerDiamondRecharge({request,newId,mode:initialMode='owner',assignedAccount,allowFundingChoice=false}){
  const [mode,setMode]=useState(initialMode);
  const currentMode=useRef(mode);
  const flow=rechargeModes[mode];
  const deduct=mode==='deduct';
  const [number,setNumber]=useState(''),[account,setAccount]=useState(assignedAccount??null),[quantity,setQuantity]=useState('');
  const [history,setHistory]=useState([]),[historyError,setHistoryError]=useState('');
  const [pending,setPending]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [receipt,setReceipt]=useState(null),[stock,setStock]=useState(null),[method,setMethod]=useState(null);
  const lock=useRef(false);

  async function loadHistory(){
    try{
      const result=await request(flow.history);
      if(currentMode.current!==mode)return;
      setHistory(result.recharges);
      if(Number.isSafeInteger(result.stock))setStock(result.stock);
      setHistoryError('');
    }catch(e){if(currentMode.current===mode)setHistoryError(uiError(e))}
  }
  useEffect(()=>{void loadHistory()},[request,flow.history]);

  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{await action()}catch(e){setError(uiError(e))}
    finally{lock.current=false;setBusy(false)}
  }

  function lookup(){
    void run(async()=>{
      setReceipt(null);setAccount(null);setQuantity('');
      const result=await request(flow.lookup,{number});
      setAccount(result.account);
    });
  }

  function submit(fields){
    void run(async()=>{
      setPending(fields);
      let result;
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),15000);
      try{result=await request(flow.submit,fields,undefined,controller.signal)}
      catch(e){
        if([400,401,403,409].includes(e.status))setPending(null);
        throw e;
      }finally{clearTimeout(timeout)}
      const done=result.receipt;
      if(done?.nonce!==fields.nonce||done.uid!==fields.uid||done.number!==fields.number||done.diamonds!==fields.diamonds||(mode==='agent'&&done.method!==fields.method)){
        throw Error(ui(deduct?'تعذّر تأكيد الخصم. أعد التحقق من نفس العملية.':'تعذّر تأكيد الشحن. أعد التحقق من نفس العملية.'));
      }
      setPending(null);setReceipt(done);setQuantity('');setMethod(null);
      if(Number.isSafeInteger(result.stock))setStock(result.stock);
      if(deduct&&Number.isSafeInteger(result.balance))setAccount(previous=>({...previous,balance:result.balance}));
      void loadHistory();
    });
  }

  const diamonds=Number(quantity);
  const validQuantity=Number.isSafeInteger(diamonds)&&diamonds>0&&Number.isSafeInteger(diamonds*100);
  const exceedsStock=mode==='agent'&&Number.isSafeInteger(stock)&&diamonds>stock;
  const exceedsBalance=deduct&&(!Number.isSafeInteger(account?.balance)||diamonds>account.balance);
  const awaitingMethod=mode==='agent'&&!paymentMethods[method];
  function confirm(){
    if(!account||!validQuantity||exceedsStock||exceedsBalance||awaitingMethod||lock.current)return;
    const details=[account.name,account.number,diamonds+' 💎'].filter(Boolean).join(' · ');
    const message=deduct?details+'\n'+ui('سيُخصم هذا المبلغ من رصيد الألماس الحقيقي للحساب.'):mode==='agent'?details+'\n'+ui('أؤكد أنني استلمت المبلغ خارج التطبيق')+' · '+ui(paymentMethods[method]):details;
    Alert.alert(ui(flow.confirm),message,[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('تأكيد'),onPress:()=>submit({uid:account.uid,number:account.number,diamonds,nonce:newId(),...(mode==='agent'?{method}:{})})},
    ]);
  }

  function changeFunding(value){
    const next=value==='paid'?'owner':'trial';
    if(next===mode||lock.current||pending)return;
    currentMode.current=next;
    setMode(next);setQuantity('');setHistory([]);setHistoryError('');setReceipt(null);setError('');
  }

  return <View style={s.panel}>
    {allowFundingChoice&&<DiamondFundingChoice value={mode==='owner'?'paid':'trial'} onChange={changeFunding} disabled={busy||!!pending}/>}
    {mode==='agent'&&<Text style={s.label}>{ui('رصيد الشحن لدى الوكيل')} · {stock??'…'} 💎</Text>}
    {!assignedAccount&&<>
    <Field label={mode==='agent'?'معرّف حساب المستلم':'معرّف حساب المضيف'} value={number} maxLength={15} editable={!busy&&!pending}
      onChangeText={value=>{setNumber(normalizeRoomNumber(value));setAccount(null);setReceipt(null);setError('')}}/>
    <Button label="البحث عن الحساب" onPress={lookup} disabled={busy||!!pending||!/^[0-9]{3,15}$/.test(number)}/>
    </>}
    {!!account&&<>
      <CopyableId id={account.number} style={s.label}>{[account.name||ui('مستخدم كليبي'),account.number].join(' · ')}</CopyableId>
      {deduct&&<Text style={s.label}>{ui('رصيد الألماس الحقيقي المتاح')} · {account.balance} 💎</Text>}
      <Field label="عدد الألماسات" value={quantity} maxLength={14} editable={!busy&&!pending}
        onChangeText={value=>setQuantity(normalizeRoomNumber(value))}/>
      {mode==='agent'&&<View style={s.field} accessibilityRole="radiogroup">
        <Text style={s.label}>{ui('طريقة استلام المبلغ خارج التطبيق')}</Text>
        {Object.entries(paymentMethods).map(([key,label])=><TouchableOpacity key={key} accessibilityRole="radio"
          accessibilityState={{checked:method===key,disabled:busy||!!pending}} disabled={busy||!!pending}
          style={[s.button,method!==key&&s.unselected]} onPress={()=>setMethod(key)}>
          <Text style={s.buttonText}>{method===key?'✓ ':''}{ui(label)}</Text>
        </TouchableOpacity>)}
      </View>}
      {pending
        ?<Button label={deduct?"إعادة التحقق من الخصم":"إعادة التحقق من الشحن"} onPress={()=>submit(pending)} disabled={busy}/>
        :<Button label={flow.action} onPress={confirm} disabled={busy||!validQuantity||exceedsStock||exceedsBalance||awaitingMethod}/>}
    </>}
    {exceedsStock&&<Text style={s.error}>{ui('رصيد الشحن لدى الوكيل غير كافٍ.')}</Text>}
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    {!!receipt&&<Text accessibilityLiveRegion="polite" selectable style={s.label}>
      {ui(flow.success)} · {receipt.diamonds} 💎 · {receipt.number}{'\n'}{receipt.nonce}
    </Text>}
    <Text accessibilityRole="header" style={s.label}>{ui(deduct?'آخر عمليات الخصم':'آخر عمليات الشحن')}</Text>
    <Button label="تحديث السجل" onPress={()=>void loadHistory()}/>
    {!!historyError&&<Text style={s.error}>{historyError}</Text>}
    {history.map(item=><Text key={item.nonce} selectable style={s.entry}>
      {[item.name,item.number,item.diamonds+' 💎',paymentMethods[item.method]?ui(paymentMethods[item.method]):null,new Date(item.created*1000).toLocaleString()].filter(Boolean).join(' · ')}
    </Text>)}
  </View>;
}
const s=StyleSheet.create({
  panel:{gap:12,padding:14},
  field:{gap:6},
  label:{color:theme.ink,fontSize:15,fontWeight:'700'},
  input:{color:theme.ink,minHeight:48,borderWidth:1,borderColor:theme.line,borderRadius:10,paddingHorizontal:12},
  button:{backgroundColor:theme.mint,minHeight:44,borderRadius:10,alignItems:'center',justifyContent:'center',paddingHorizontal:10},
  buttonText:{color:theme.ink,fontWeight:'700'},
  unselected:{backgroundColor:theme.paper,borderColor:theme.line,borderWidth:1},
  disabled:{opacity:.45},
  entry:{color:theme.ink,paddingVertical:8,borderBottomWidth:1,borderBottomColor:theme.line},
  error:{color:'#B42318'},
});

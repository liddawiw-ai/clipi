import React,{useEffect,useRef,useState} from 'react';
import {Alert,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {normalizeRoomNumber} from './ClipiHub';
import {ui,uiError} from './interface-language.mjs';
import {theme} from './ClipiTheme';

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

export default function OwnerDiamondRecharge({request,newId}){
  const [number,setNumber]=useState(''),[account,setAccount]=useState(null),[quantity,setQuantity]=useState('');
  const [history,setHistory]=useState([]),[historyError,setHistoryError]=useState('');
  const [pending,setPending]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [receipt,setReceipt]=useState(null);
  const lock=useRef(false);

  async function loadHistory(){
    try{
      setHistory((await request('ownerDiamondHistory')).recharges);
      setHistoryError('');
    }catch(e){setHistoryError(uiError(e))}
  }
  useEffect(()=>{void loadHistory()},[request]);

  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{await action()}catch(e){setError(uiError(e))}
    finally{lock.current=false;setBusy(false)}
  }

  function lookup(){
    void run(async()=>{
      setReceipt(null);setAccount(null);setQuantity('');
      const result=await request('ownerDiamondLookup',{number});
      setAccount(result.account);
    });
  }

  function submit(fields){
    void run(async()=>{
      setPending(fields);
      let result;
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),15000);
      try{result=await request('ownerDiamondRecharge',fields,undefined,controller.signal)}
      catch(e){
        if([400,401,403,409].includes(e.status))setPending(null);
        throw e;
      }finally{clearTimeout(timeout)}
      const done=result.receipt;
      if(done?.nonce!==fields.nonce||done.uid!==fields.uid||done.number!==fields.number||done.diamonds!==fields.diamonds){
        throw Error(ui('تعذّر تأكيد الشحن. أعد التحقق من نفس العملية.'));
      }
      setPending(null);setReceipt(done);setQuantity('');
      void loadHistory();
    });
  }

  const diamonds=Number(quantity);
  const validQuantity=Number.isSafeInteger(diamonds)&&diamonds>0&&Number.isSafeInteger(diamonds*100);
  function confirm(){
    if(!account||!validQuantity||lock.current)return;
    Alert.alert(ui('تأكيد شحن الألماس'),[account.name,account.number,diamonds+' 💎'].filter(Boolean).join(' · '),[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('تأكيد الشحن'),onPress:()=>submit({uid:account.uid,number:account.number,diamonds,nonce:newId()})},
    ]);
  }

  return <View style={s.panel}>
    <Field label="معرّف حساب المضيف" value={number} maxLength={15} editable={!busy&&!pending}
      onChangeText={value=>{setNumber(normalizeRoomNumber(value));setAccount(null);setReceipt(null);setError('')}}/>
    <Button label="البحث عن الحساب" onPress={lookup} disabled={busy||!!pending||!/^[0-9]{3,15}$/.test(number)}/>
    {!!account&&<>
      <Text style={s.label} selectable>{[account.name||ui('مستخدم كليبي'),account.number].join(' · ')}</Text>
      <Field label="عدد الألماسات" value={quantity} maxLength={14} editable={!busy&&!pending}
        onChangeText={value=>setQuantity(normalizeRoomNumber(value))}/>
      {pending
        ?<Button label="إعادة التحقق من الشحن" onPress={()=>submit(pending)} disabled={busy}/>
        :<Button label="شحن الألماس" onPress={confirm} disabled={busy||!validQuantity}/>}
    </>}
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    {!!receipt&&<Text accessibilityLiveRegion="polite" selectable style={s.label}>
      {ui('تم شحن الألماس')} · {receipt.diamonds} 💎 · {receipt.number}{'\n'}{receipt.nonce}
    </Text>}
    <Text accessibilityRole="header" style={s.label}>{ui('آخر عمليات الشحن')}</Text>
    <Button label="تحديث السجل" onPress={()=>void loadHistory()}/>
    {!!historyError&&<Text style={s.error}>{historyError}</Text>}
    {history.map(item=><Text key={item.nonce} selectable style={s.entry}>
      {[item.name,item.number,item.diamonds+' 💎',new Date(item.created*1000).toLocaleString()].filter(Boolean).join(' · ')}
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
  disabled:{opacity:.45},
  entry:{color:theme.ink,paddingVertical:8,borderBottomWidth:1,borderBottomColor:theme.line},
  error:{color:'#B42318'},
});

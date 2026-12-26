import React,{useRef,useState} from 'react';
import {StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';
import {normalizeRoomNumber} from './ClipiHub';

export default function FounderTestDiamondGrant({request,newId}){
  const [number,setNumber]=useState(''),[account,setAccount]=useState(null),[amount,setAmount]=useState('');
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[confirmation,setConfirmation]=useState(null);
  const lock=useRef(false),retry=useRef(null),confirmed=useRef(null);
  const quantity=Number(amount);
  const valid=/^[0-9]{1,15}$/.test(number);
  const validAmount=/^[0-9]{1,13}$/.test(amount)&&Number.isSafeInteger(quantity*100)&&quantity>0;
  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice('');
    try{await action()}catch(error){setNotice(uiError(error))}
    finally{lock.current=false;setBusy(false)}
  }
  function search(){
    setAccount(null);setAmount('');confirmed.current=null;setConfirmation(null);
    void run(async()=>{
      const result=await request('/account-number',{op:'supervisorAccountState',number});
      const person=result?.person;
      if(!result?.canManagePi||!person?.uid?.startsWith('pi:')||person.number!==number)
        throw Error(ui('حساب Pi غير متاح للمنح'));
      setAccount(person);
    });
  }
  function confirm(){
    if(!account||!validAmount||lock.current||confirmed.current)return;
    const fields={op:'piOwnerGrantDiamonds',uid:account.uid,number:account.number,diamonds:quantity};
    const key=JSON.stringify(fields);
    const challenge={};confirmed.current=challenge;
    setConfirmation({challenge,fields,key});
  }
  function submit(){
    const entry=confirmation;
    if(!entry||confirmed.current!==entry.challenge||lock.current)return;
    confirmed.current=null;setConfirmation(null);
    const {fields,key}=entry;
    void run(async()=>{
      if(retry.current?.key!==key)retry.current={key,token:newId()};
      const result=await request('/account-number',{...fields,token:retry.current.token});
      const receipt=result?.receipt;
      if(receipt?.uid!==fields.uid||receipt?.number!==fields.number||receipt?.diamonds!==fields.diamonds)
        throw Error(ui('تعذّر تأكيد منح الألماس. أعد المحاولة.'));
      retry.current=null;setAmount('');setNotice(ui('تم منح الألماس التجريبي'));
    });
  }
  const action=(label,press,disabled)=><TouchableOpacity accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={press} style={[styles.button,disabled&&styles.disabled]}><Text style={styles.label}>{ui(label)}</Text></TouchableOpacity>;
  return <View style={styles.panel}>
    <Text style={styles.label}>{ui('رصيد تفاعلي فقط، لا يُحتسب دعماً حقيقياً أو نقاط الغرفة ولا يمكن سحبه.')}</Text>
    <TextInput accessibilityLabel="ID" placeholder="ID" style={styles.input} keyboardType="number-pad" maxLength={15} value={number} editable={!busy} onChangeText={value=>{confirmed.current=null;setConfirmation(null);setNumber(normalizeRoomNumber(value));setAccount(null);setAmount('');setNotice('')}}/>
    {action('البحث عن الحساب',search,busy||!valid)}
    {account&&<>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={styles.label}>{[account.name,account.number].filter(Boolean).join(' · ')}</Text>
      <TextInput accessibilityLabel={ui('كمية ألماس التفاعل')} placeholder={ui('كمية ألماس التفاعل')} style={styles.input} keyboardType="number-pad" value={amount} maxLength={13} editable={!busy} onChangeText={value=>{confirmed.current=null;setConfirmation(null);setAmount(normalizeRoomNumber(value))}}/>
      {action('منح الألماس التجريبي',confirm,busy||!validAmount||!!confirmation)}
      {confirmation&&<View style={styles.panel}>
        <Text style={styles.label}>{[account.name,account.number,confirmation.fields.diamonds.toLocaleString()+' 💎'].filter(Boolean).join(' · ')}</Text>
        {action('تأكيد',submit,busy)}
        {action('إلغاء',()=>{confirmed.current=null;setConfirmation(null)},busy)}
      </View>}
    </>}
    {!!notice&&<Text accessibilityLiveRegion="polite" style={styles.label}>{notice}</Text>}
  </View>;
}
const styles=StyleSheet.create({
  panel:{padding:14,gap:10},button:{minHeight:44,padding:10,borderRadius:10,backgroundColor:theme.mint,justifyContent:'center',alignItems:'center'},
  disabled:{opacity:.5},label:{color:theme.ink,fontWeight:'700'},input:{minHeight:46,backgroundColor:theme.paper,borderColor:theme.line,borderWidth:1,borderRadius:8,paddingHorizontal:10,color:theme.ink},
});

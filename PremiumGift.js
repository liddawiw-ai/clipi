import React,{useRef,useState} from 'react';
import {StyleSheet,TextInput,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {randomUUID} from 'expo-crypto';
import {ui,uiError} from './interface-language.mjs';
import {normalizeRoomNumber} from './ClipiHub';
import {premiumItemDays} from './premium-catalog.mjs';
import {theme} from './ClipiTheme';

export default function PremiumGift({request,sku,label,onComplete}){
  const [number,setNumber]=useState(''),[recipient,setRecipient]=useState(null);
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
  const lock=useRef(false);
  async function advance(){
    if(lock.current||!number)return;
    lock.current=true;
    setBusy(true);
    setStatus('');
    try{
      if(recipient){
        await request('/account-number',{op:'premiumGift',number,sku,
          recipient:recipient.recipient,requestId:recipient.requestId});
        setRecipient(null);
        setNumber('');
        setStatus(ui('تم إهداء الامتياز'));
        onComplete();
      }else{
        const account=await request('/account-number',{op:'premiumGiftPreview',number});
        setRecipient({...account,requestId:randomUUID()});
      }
    }catch(error){setStatus(uiError(error));}
    finally{lock.current=false;setBusy(false);}
  }
  return <View style={s.panel}>
    <Text style={s.text}>{ui('إهداء امتياز')+' · '+label}</Text>
    <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('معرّف حساب المستلم')} placeholder={ui('معرّف حساب المستلم')} keyboardType="number-pad"
      style={s.field} editable={!busy} value={number} onChangeText={value=>{
        setNumber(normalizeRoomNumber(value).replace(/\D/g,'').slice(0,15));
        setRecipient(null);
        setStatus('');
      }}/>
    {recipient&&<Text style={s.text}>{recipient.name||ui('المستخدم')}{' · '}{recipient.number}
      {premiumItemDays(sku)?' · '+ui('أسبوع واحد'):''}</Text>}
    <Pressable accessibilityRole="button" disabled={busy||!number} onPress={advance} style={s.action}>
      <Text style={s.text}>{ui(recipient?'تأكيد الإهداء':'تحقق من المستلم')}</Text>
    </Pressable>
    {!!status&&<Text accessibilityLiveRegion="polite" style={s.text}>{status}</Text>}
  </View>;
}
const s=StyleSheet.create({
  panel:{gap:8,padding:10,borderWidth:1,borderColor:theme.line,borderRadius:12},
  field:{minHeight:44,borderWidth:1,borderColor:theme.line,color:theme.ink,borderRadius:8,padding:8},
  action:{minHeight:44,padding:8,justifyContent:'center',backgroundColor:theme.mint,borderRadius:8},
  text:{color:theme.ink}
});

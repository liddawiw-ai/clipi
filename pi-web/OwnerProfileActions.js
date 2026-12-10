import React,{useRef,useState} from 'react';
import {StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {Alert} from './services';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';

export default function OwnerProfileActions({uid,request,onNumberChanged,onPhotoRemoved}){
  const [editing,setEditing]=useState(false),[number,setNumber]=useState('');
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
  const pending=useRef(false);
  const valid=/^[1-9][0-9]{0,6}$/.test(number);

  async function submit(op,fields,onDone,message){
    if(pending.current)return;
    pending.current=true;setBusy(true);setStatus('');
    try{
      const result=await request('/account-number',{op,uid,...fields});
      onDone(result);
      setEditing(false);setNumber('');setStatus(ui(message));
    }catch(error){setStatus(uiError(error));}
    finally{pending.current=false;setBusy(false);}
  }

  function removePhoto(){
    Alert.alert(ui('إزالة صورة الحساب'),ui('هل تريد إزالة صورة هذا الحساب؟'),[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('إزالة'),style:'destructive',onPress:()=>void submit('ownerRemoveProfilePhoto',
        {token:crypto.randomUUID()},onPhotoRemoved,'تمت إزالة صورة الحساب')},
    ]);
  }

  return <View style={styles.panel}>
    {!editing&&<TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action} onPress={()=>{setEditing(true);setStatus('');}}>
      <Text style={styles.label}>{ui('تغيير الـ ID')}</Text>
    </TouchableOpacity>}
    {editing&&<>
      <TextInput accessibilityLabel={ui('الـ ID الجديد')} placeholder={ui('من خانة واحدة إلى 7 خانات')}
        keyboardType="number-pad" style={styles.input} value={number} editable={!busy}
        onChangeText={value=>setNumber(value.replace(/[٠-٩۰-۹]/g,char=>String(char.charCodeAt(0)&15)).replace(/\D/g,'').slice(0,7))}/>
      <TouchableOpacity accessibilityRole="button" disabled={!valid||busy} style={styles.action}
        onPress={()=>void submit('piOwnerChangePublicNumber',{number},onNumberChanged,'تم تغيير الـ ID')}>
        <Text style={styles.label}>{ui('حفظ')}</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action} onPress={()=>setEditing(false)}>
        <Text style={styles.label}>{ui('إلغاء')}</Text>
      </TouchableOpacity>
    </>}
    {onPhotoRemoved&&<TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action} onPress={removePhoto}>
      <Text style={[styles.label,{color:theme.danger}]}>{ui('إزالة صورة الحساب')}</Text>
    </TouchableOpacity>}
    {status&&<Text accessibilityLiveRegion="polite" style={styles.label}>{status}</Text>}
  </View>;
}

const styles=StyleSheet.create({
  panel:{gap:6,marginVertical:8},action:{minHeight:42,backgroundColor:theme.mint,borderRadius:10,padding:9,justifyContent:'center'},
  label:{color:theme.ink,fontWeight:'700'},input:{minHeight:44,padding:10,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line,borderRadius:10,color:theme.ink},
});

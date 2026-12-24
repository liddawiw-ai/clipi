import {ui as localizeRaw} from './interface-language.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {Alert} from './services';
import OwnerProfileActions from './OwnerProfileActions';
import {normalizeRoomNumber} from './ClipiHub';
import {theme} from './ClipiTheme';
import {ui,uiError} from './interface-language.mjs';

const periods=[[24,'24 ساعة'],[168,'أسبوع'],[720,'30 يومًا'],[null,'تجميد دائم']];

function Action({label,onPress,disabled,selected}){
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled,selected}}
    style={[styles.button,selected&&styles.selected,disabled&&styles.disabled]} onPress={onPress} disabled={disabled}>
    <Text style={styles.label}>{ui(label)}</Text>
  </TouchableOpacity>;
}

export default function AccountModeration({target,request,newId,onPhotoRemoved}){
  const [number,setNumber]=useState('');
  const [data,setData]=useState(null);
  const [hours,setHours]=useState(24);
  const [reason,setReason]=useState('');
  const [diamonds,setDiamonds]=useState('');
  const [deleteNumber,setDeleteNumber]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const lock=useRef(false),retry=useRef(null);
  const uid=target?.uid;
  async function read(fields){
    const result=await request('/account-number',{op:'supervisorAccountState',...fields});
    setData(result);
  }
  async function run(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice('');
    try{await action()}catch(error){setNotice(uiError(error))}
    finally{lock.current=false;setBusy(false)}
  }
  useEffect(()=>{
    if(uid)void run(()=>read({uid}));
  },[uid]);
  const person=data?.person;
  function confirmPhotoRemoval(){
    if(!person||!data.canRemoveProfilePhoto||busy)return;
    const key='profilePhoto:'+person.uid;
    Alert.alert(ui('إزالة صورة الحساب'),ui('ستُستبدل صورة الحساب الحالية بالصورة الافتراضية.'),[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('إزالة'),style:'destructive',onPress:()=>void run(async()=>{
        if(retry.current?.key!==key)retry.current={key,token:newId()};
        await request('/account-number',{op:'ownerRemoveProfilePhoto',uid:person.uid,token:retry.current.token});
        retry.current=null;
        onPhotoRemoved?.(person.uid);
        setNotice(ui('تمت إزالة صورة الحساب'));
      })},
    ]);
  }
  function ownerAction(op,extra,message){
    if(!person||busy)return;
    const fields={op,uid:person.uid,number:person.number,...extra};
    const key=JSON.stringify(fields);
    const deleting=op==='piOwnerDeleteAccount';
    Alert.alert(ui(deleting?'حذف حساب Pi':'منح ألماس التفاعل'),
      [person.name,person.number,deleting?ui('سيُزال دخول هذا الحساب وملفه العام. سيُحتفظ بسجل العمليات.'):String(extra.diamonds)+' 💎'].filter(Boolean).join(' · '),[
        {text:ui('إلغاء'),style:'cancel'},
        {text:ui('تأكيد'),style:deleting?'destructive':'default',onPress:()=>void run(async()=>{
          if(retry.current?.key!==key)retry.current={key,token:newId()};
          await request('/account-number',{...fields,token:retry.current.token});
          retry.current=null;
          setDiamonds('');setDeleteNumber('');setReason('');setNotice(ui(message));
          await read({uid:person.uid});
        })}
      ]);
  }
  function confirm(action){
    if(!person||!data.canAct||busy||!reason.trim())return;
    const fields={action,uid:person.uid,reason:reason.trim(),...(action==='accountFreeze'?{hours}:{})};
    const key=JSON.stringify(fields);
    const label=action==='accountFreeze'?'تأكيد تجميد الحساب':'تأكيد رفع التجميد';
    const interval=action==='accountFreeze'?ui(periods.find(([value])=>value===hours)?.[1]):'';
    Alert.alert(ui(label),[person.name||target?.name,person.number,interval].filter(Boolean).join(' · '),[
      {text:ui('إلغاء'),style:'cancel'},
      {text:ui('تأكيد'),style:'destructive',onPress:()=>void run(async()=>{
        if(retry.current?.key!==key)retry.current={key,token:newId()};
        const result=await request('/account-number',{op:'supervisorAccountAction',...fields,token:retry.current.token});
        retry.current=null;setReason('');
        const message=action==='accountThaw'?'تم رفع التجميد':result.sessionsSynced===false
          ?'تم تجميد الحساب وتعذّر إنهاء بعض الجلسات فورًا.':'تم تجميد الحساب';
        setNotice(ui(message));
        await read({uid:person.uid});
      })},
    ]);
  }
  return <View style={styles.panel}>
    {!target&&<>
      <TextInput value={number} keyboardType="number-pad" maxLength={15} style={styles.input}
        accessibilityLabel={'ID'} placeholder={'ID'} placeholderTextColor={theme.secondary}
        editable={!busy} onChangeText={value=>{setNumber(normalizeRoomNumber(value));setData(null);setReason('');setDiamonds('');setDeleteNumber('');setNotice('')}}/>
      <Action label={localizeRaw("البحث عن الحساب")} disabled={busy||!/^[0-9]{1,15}$/.test(number)}
        onPress={()=>void run(()=>read({number}))}/>
    </>}
    {target&&!person&&<Action label={localizeRaw("تحديث حالة الحساب")} disabled={busy} onPress={()=>void run(()=>read({uid}))}/>}
    {!!person&&<>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={styles.label}>{[person.name||target?.name,person.number].filter(Boolean).join(' · ')}</Text>
      <Text style={styles.label}>{ui(data.deleted?'حُذف حساب Pi':data.deletionPending?'الحذف بانتظار الإكمال':person.freezeId?'الحساب مجمّد':person.reportSuspended?'الحساب موقوف بقرار بلاغ':'الحساب نشط')}
        {person.expires?' · '+new Date(person.expires*1000).toLocaleString():person.freezeId?' · '+ui('تجميد دائم'):''}</Text>
      {data.canManagePi&&<>
        <OwnerProfileActions key={person.uid} uid={person.uid} request={request} onNumberChanged={({number:next})=>{
          setData(previous=>({...previous,person:{...previous.person,number:next}}));
          setNumber(next);setDeleteNumber('');
        }}/>
        <TextInput value={diamonds} keyboardType="number-pad" maxLength={13} style={styles.input}
          accessibilityLabel={ui('كمية ألماس التفاعل')} placeholder={ui('كمية ألماس التفاعل')} editable={!busy}
          onChangeText={value=>setDiamonds(normalizeRoomNumber(value))}/>
        <Action label={localizeRaw("منح ألماس التفاعل")} disabled={busy||!Number.isSafeInteger(Number(diamonds)*100)||Number(diamonds)<1}
          onPress={()=>ownerAction('piOwnerGrantDiamonds',{diamonds:Number(diamonds)},'تم منح ألماس التفاعل')}/>
      </>}
      {(data.canDeletePi||data.deletionPending)&&<>
        {data.deletionPending&&<TextInput value={reason} maxLength={400} style={styles.input} editable={!busy}
          accessibilityLabel={ui('سبب الإجراء')} placeholder={ui('سبب الإجراء')} onChangeText={setReason}/>}
        <TextInput value={deleteNumber} keyboardType="number-pad" maxLength={15} style={styles.input}
          accessibilityLabel={ui('اكتب ID الحساب لتأكيد الحذف')} placeholder={ui('اكتب ID الحساب لتأكيد الحذف')}
          editable={!busy} onChangeText={value=>setDeleteNumber(normalizeRoomNumber(value))}/>
        <Action label={data.deletionPending?localizeRaw('استكمال حذف حساب Pi'):localizeRaw('حذف حساب Pi')} disabled={busy||deleteNumber!==person.number||!reason.trim()}
          onPress={()=>ownerAction('piOwnerDeleteAccount',{confirmNumber:deleteNumber,reason:reason.trim()},'حُذف حساب Pi')}/>
      </>}
      {data.canRemoveProfilePhoto&&<Action label={localizeRaw("إزالة صورة الحساب")} disabled={busy} onPress={confirmPhotoRemoval}/>}
      {data.canAct&&<>
        <View style={styles.periods}>{periods.map(([value,label])=>
          <Action key={label} label={label} disabled={busy} selected={hours===value} onPress={()=>setHours(value)}/>)}</View>
        <TextInput value={reason} maxLength={400} style={styles.input} editable={!busy} onChangeText={setReason}
          accessibilityLabel={ui('سبب الإجراء')} placeholder={ui('سبب الإجراء')} placeholderTextColor={theme.secondary}/>
        <Action label={localizeRaw("تجميد الحساب")} disabled={busy||!reason.trim()} onPress={()=>confirm('accountFreeze')}/>
        {!!person.freezeId&&<Action label={localizeRaw("رفع التجميد")} disabled={busy||!reason.trim()} onPress={()=>confirm('accountThaw')}/>}
      </>}
    </>}
    {!!notice&&<Text accessibilityLiveRegion="polite" style={styles.label}>{notice}</Text>}
  </View>;
}
const styles=StyleSheet.create({
  panel:{padding:14,gap:10},
  periods:{flexDirection:'row',flexWrap:'wrap',gap:6},
  button:{paddingHorizontal:14,minHeight:44,justifyContent:'center',alignItems:'center',backgroundColor:theme.paper,borderColor:theme.line,borderWidth:1,borderRadius:8},
  selected:{backgroundColor:theme.mint,borderColor:theme.accent},
  disabled:{opacity:.5},
  input:{minHeight:46,borderWidth:1,borderColor:theme.line,borderRadius:8,paddingHorizontal:10,color:theme.ink},
  label:{color:theme.ink,fontWeight:'700'},
});

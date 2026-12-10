import React,{useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import {ui as t,uiError} from './interface-language.mjs';

function Action({label,press,disabled=false}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={press} style={[s.action,disabled&&s.disabled]}>
    <Text style={s.actionLabel}>{t(label)}</Text>
  </Pressable>;
}
function Note({children}){return <Text style={s.note}>{children}</Text>;}
function Heading({children}){return <Text accessibilityRole="header" style={s.heading}>{children}</Text>;}
function Field({label,value,change,maxLength=350}){
  return <TextInput style={s.input} accessibilityLabel={t(label)} placeholder={t(label)} placeholderTextColor={theme.secondary}
    value={value} onChangeText={change} maxLength={maxLength} multiline={maxLength>60}/>;
}
function FamilyPanel({data,change,busy,rooms,enterRoom,refresh}){
  const [name,setName]=useState(''),[notice,setNotice]=useState(null),[kind,setKind]=useState('audio');
  const nonce=useRef(null);
  const family=data.family;
  const memberLimit=data.memberLimit??50;
  if(!family)return <>
    <Field label="اسم العائلة الجديدة" value={name} change={setName} maxLength={45}/>
    <Action label="إنشاء عائلة" disabled={busy||name.trim().length<2}
      press={()=>{nonce.current??=crypto.randomUUID();void change('familyCreate',{name,nonce:nonce.current});}}/>
    <Heading>{t('العائلات المتاحة')}</Heading>
    <Action label="تحديث العائلات والطلبات" disabled={busy} press={refresh}/>
    {!data.families.length&&<Note>{t('لا توجد عائلات متاحة حاليًا')}</Note>}
    {data.families.map(item=><View style={s.card} key={item.id}>
      <Heading>{item.name}</Heading><Note>{item.memberCount} / {memberLimit} · {t('الأعضاء')}</Note>
      {item.requestStatus==='pending'?<Note>{t('بانتظار القبول')}</Note>:
        item.requestStatus==='rejected'?<Note>{t('تم رفض طلب الانضمام')}</Note>:
        item.memberCount>=memberLimit?<Note>{t('العائلة ممتلئة')}</Note>:
        <Action label="طلب الانضمام" disabled={busy} press={()=>change('familyJoin',{id:item.id})}/>}
    </View>)}
  </>;
  const familyRooms=rooms.filter(room=>family.members.includes(room.ownerUid)&&(room.type==='video'?'video':'audio')===kind);
  return <>
    <View style={s.card}><Heading>{family.name}</Heading><Note>{family.memberCount} / {memberLimit} · {t('الأعضاء')}</Note></View>
    {family.canEdit&&<View style={s.card}>
      <Heading>{t('طلبات الانضمام للعائلة')}</Heading>
      <Action label="تحديث العائلات والطلبات" disabled={busy} press={refresh}/>
      {!family.requests?.length&&<Note>{t('لا توجد طلبات انضمام قيد الانتظار')}</Note>}
      {family.requests?.map(item=><View key={item.id} style={s.request}>
        <Note>{[item.name||t('مستخدم كليبي'),item.number].filter(Boolean).join(' · ')}</Note>
        <View style={s.requestActions}>
          <Action label="قبول الطلب" disabled={busy||family.memberCount>=memberLimit}
            press={()=>change('familyDecision',{id:item.id,decision:'accepted'})}/>
          <Action label="رفض الطلب" disabled={busy}
            press={()=>change('familyDecision',{id:item.id,decision:'rejected'})}/>
        </View>
      </View>)}
      {family.memberCount>=memberLimit&&<Note>{t('العائلة ممتلئة')}</Note>}
    </View>}
    <View style={s.card}><Heading>{t('إعلان العائلة')}</Heading>
      <Note>{family.notice||t('لا يوجد إعلان حاليًا')}</Note>
      {family.canEdit&&<>
        <Field label="إعلان العائلة" value={notice??family.notice} change={setNotice}/>
        <Action label="حفظ الإعلان" disabled={busy||notice===null} press={()=>change('familyNotice',{notice})}/>
      </>}
    </View>
    <Note>{t('سجّلوا حضور اليوم')} · {family.checkedIn} / {family.memberCount}</Note>
    <Heading>{t('غرف العائلة')}</Heading>
    <View style={s.requestActions}>{[['audio','صوتي'],['video','البث الحي']].map(([id,label])=>
      <Action key={id} label={label} disabled={kind===id} press={()=>setKind(id)}/>)}</View>
    {!familyRooms.length&&<Note>{t('لا توجد غرف مفتوحة حاليًا')}</Note>}
    {!!familyRooms.length&&<HubRows items={familyRooms.map(room=>({label:room.name||t('الغرفة'),onPress:()=>enterRoom(room)}))}/>}
    {!family.canEdit&&<Action label="مغادرة العائلة" disabled={busy} press={()=>change('familyLeave')}/>}
  </>;
}
export default function FamilyScreen({request,rooms,onEnter}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const active=useRef(null);
  useEffect(()=>{
    const controller=new AbortController();
    active.current={signal:controller.signal,pending:false};
    void change('family');
    return ()=>{controller.abort();active.current=null;};
  },[request]);
  async function change(action,fields={}){
    const session=active.current;
    if(!session||session.pending)return;
    session.pending=true;setBusy(true);setError('');
    try{
      const result=await request('/account-number',{op:'piFamily',action,...fields},session.signal);
      if(!session.signal.aborted)setData(result);
    }catch(cause){
      if(!session.signal.aborted)setError(uiError(cause));
    }finally{
      session.pending=false;
      if(!session.signal.aborted)setBusy(false);
    }
  }
  return <View style={s.body}>
    {error&&<><Note>{error}</Note><Action label="إعادة المحاولة" disabled={busy} press={()=>change('family')}/></>}
    {!data&&!error&&<Note>{t('جارٍ التحميل…')}</Note>}
    {data&&<FamilyPanel data={data} change={change} busy={busy} rooms={rooms} enterRoom={onEnter}
      refresh={()=>change('family')}/>}
  </View>;
}

const s=StyleSheet.create({
  body:{gap:12,padding:14},card:{borderRadius:16,padding:13,gap:7,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line},
  heading:{fontSize:18,fontWeight:'800',color:theme.ink,textAlign:'auto'},
  request:{gap:6,borderTopWidth:1,borderColor:theme.line,paddingTop:8},
  requestActions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  note:{color:theme.secondary,fontSize:14,lineHeight:21,textAlign:'auto'},
  input:{minHeight:44,borderWidth:1,borderColor:theme.line,borderRadius:10,backgroundColor:theme.paper,padding:10,color:theme.ink,textAlign:'auto'},
  action:{backgroundColor:theme.mint,borderRadius:10,paddingHorizontal:10,minHeight:44,justifyContent:'center'},
  disabled:{opacity:.55},actionLabel:{color:theme.ink,fontWeight:'700',textAlign:'center'},
});

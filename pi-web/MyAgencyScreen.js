import React,{useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {Alert} from './services';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import AgencyBroadcastDetails from './AgencyBroadcastDetails';
import CopyableId from './CopyableId';
import {ui as t,uiError} from './interface-language.mjs';

const statusLabel={pending:'طلب الانضمام قيد المراجعة',approved:'تم قبول طلب الانضمام',
  rejected:'تم رفض طلب الانضمام',closed:'تم إغلاق طلب الانضمام'};

export default function MyAgencyScreen({request,onReport}){
  const [data,setData]=useState(null),[issue,setIssue]=useState('');
  const [section,setSection]=useState(null);
  const [expanded,setExpanded]=useState(false),[busy,setBusy]=useState(false);
  const active=useRef(false),sending=useRef(false),requestKey=useRef(null);
  useEffect(()=>{
    active.current=true;
    void refresh();
    return ()=>{active.current=false;};
  },[request]);
  async function refresh(){
    if(sending.current)return;
    sending.current=true;setBusy(true);setIssue('');
    try{
      const result=await request('/account-number',{op:'agencyMembership'});
      if(active.current)setData(result);
    }catch(error){if(active.current)setIssue(uiError(error,'تعذّر تحميل الوكالات'));}
    finally{sending.current=false;if(active.current)setBusy(false);}
  }
  async function change(op,input){
    if(sending.current)return;
    sending.current=true;setBusy(true);setIssue('');
    try{
      await request('/account-number',{op,...input});
      if(op==='agencyJoinRequest')requestKey.current=null;
      const result=await request('/account-number',{op:'agencyMembership'});
      if(active.current){setData(result);setExpanded(false);}
    }catch(error){if(active.current)setIssue(uiError(error,'تعذّر حفظ التغيير'));}
    finally{sending.current=false;if(active.current)setBusy(false);}
  }
  function apply(agency){
    Alert.alert(t('طلب الانضمام'),agency.name,[
      {text:t('إلغاء'),style:'cancel'},
      {text:t('إرسال الطلب'),onPress:()=>{
        if(requestKey.current?.agencyId!==agency.id)requestKey.current={agencyId:agency.id,nonce:crypto.randomUUID()};
        void change('agencyJoinRequest',requestKey.current);
      }}
    ]);
  }
  const row=(label,onPress)=><HubRows items={[{label,onPress:busy?undefined:onPress}]}/>;
  const label=(text,header=false)=><Text accessibilityRole={header?'header':undefined}
    style={{color:theme.ink,textAlign:'right',fontSize:header?18:15,fontWeight:header?'700':'400'}}>{text}</Text>;
  const openReport=onReport||setSection;
  if(section&&data?.membership)return <AgencyBroadcastDetails section={section} request={request} onBack={()=>{setSection(null);void refresh();}}/>;
  return <View style={{gap:12,padding:16}}>
    {!!issue&&<Text accessibilityRole="alert" style={{textAlign:'right',color:theme.ink}}>{issue}</Text>}
    {!data&&busy&&label(t('جارٍ تحميل الوكالات…'))}
    {data?.membership&&<>
      {label(data.membership.name,true)}
      {row(t('بيانات البث الصوتي'),()=>openReport('audio'))}
      {row(t('بيانات البث الحي'),()=>openReport('video'))}
      {row(t('بيانات الوكالة'),()=>openReport('agency'))}
    </>}
    {data?.application&&(!data.membership||data.application.status==='pending')&&
      label(data.application.name+' · '+t(statusLabel[data.application.status]))}
    {data&&!data.membership&&data.application?.status!=='pending'&&
      row(t(expanded?'إخفاء الوكالات المتاحة':'تقديم على وكالة'),()=>setExpanded(value=>!value))}
    {expanded&&data?.agencies?.map(agency=><View key={agency.id}>
      {row(agency.name+(agency.area?' · '+agency.area:''),()=>apply(agency))}
    </View>)}
    {expanded&&!data?.agencies?.length&&label(t('ما في وكالات مسجّلة حاليًا'))}
    {!!data?.managed?.length&&<>
      {label(t('طلبات الانضمام لوكالتي'),true)}
      {!data.inbox.length&&label(t('لا توجد طلبات بانتظار قرارك'))}
      {data.inbox.map(item=><View key={item.id} style={{gap:8}}>
        {label(item.name+' · '+(item.applicantName||t('رقم حساب المضيف')))}
        {item.number&&<CopyableId value={item.number} textStyle={{color:theme.ink,textAlign:'right',fontSize:15}}/>}
        <HubRows items={[
          {label:t('موافقة'),onPress:busy?undefined:()=>change('agencyJoinDecision',{requestId:item.id,decision:'approved'})},
          {label:t('رفض'),onPress:busy?undefined:()=>change('agencyJoinDecision',{requestId:item.id,decision:'rejected'})}
        ]}/>
      </View>)}
    </>}
    {row(t(issue?'إعادة المحاولة':'تحديث الطلبات'),refresh)}
  </View>;
}

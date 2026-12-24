import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {Text} from './ControlSurface';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import {interfaceLocale,ui as t,uiError} from './interface-language.mjs';

const headings={audio:'بيانات البث الصوتي',video:'بيانات البث الحي',agency:'بيانات الوكالة'};
const currentMonth=()=>new Date().toISOString().slice(0,7);
function nextMonth(value,step){
  const [year,month]=value.split('-').map(Number);
  return new Date(Date.UTC(year,month-1+step,1)).toISOString().slice(0,7);
}
function duration(seconds){
  const format=value=>value.toLocaleString(interfaceLocale());
  const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60,remaining=seconds%60;
  return format(hours)+' '+t('ساعة')+' · '+format(minutes)+' '+t('دقيقة')+
    (remaining?(' · '+format(remaining)+' '+t('ثانية')):'');
}

export default function AgencyBroadcastDetails({section,request,onBack}){
  const [month,setMonth]=useState(currentMonth);
  const [report,setReport]=useState(null),[issue,setIssue]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let current=true;
    setReport(null);setIssue('');
    request('agencyBroadcastReport',{month}).then(result=>{if(current)setReport(result);})
      .catch(error=>{if(current)setIssue(uiError(error,'تعذّر تحميل بيانات البث'));});
    return ()=>{current=false;};
  },[month,request,revision]);
  const details=section==='agency'?null:report?.[section];
  const count=value=>value.toLocaleString(interfaceLocale());
  const label=(title,value)=><Text style={{color:theme.ink,textAlign:'right',fontSize:15}}>{t(title)}{value!=null?' · '+value:''}</Text>;
  return <View style={{gap:12,padding:16}}>
    <HubRows items={[{label:t('رجوع إلى وكالتي'),onPress:onBack}]}/>
    <Text accessibilityRole="header" style={{color:theme.ink,textAlign:'right',fontSize:19,fontWeight:'700'}}>{t(headings[section])}</Text>
    {label('شهر التقرير',month)}
    <HubRows items={[
      {label:t('الشهر السابق'),onPress:()=>setMonth(value=>nextMonth(value,-1))},
      ...(month<currentMonth()?[{label:t('الشهر التالي'),onPress:()=>setMonth(value=>nextMonth(value,1))}]:[])
    ]}/>
    {label('يبدأ الشهر حسب التوقيت العالمي UTC.')}
    {!!issue&&<>
      <Text accessibilityRole="alert" style={{color:theme.ink,textAlign:'right'}}>{issue}</Text>
      <HubRows items={[{label:t('إعادة المحاولة'),onPress:()=>setRevision(value=>value+1)}]}/>
    </>}
    {!report&&!issue&&label('جارٍ تحميل بيانات البث…')}
    {report&&section==='agency'&&<>
      {label('اسم الوكالة',report.agency.name)}
      {!!report.agency.area&&label('الحي أو المنطقة',report.agency.area)}
      {!!report.agency.audio&&label('بيانات الغرف الصوتية',report.agency.audio)}
      {!!report.agency.live&&label('بيانات البث المباشر',report.agency.live)}
      {label('شرط ساعات البث للراتب',t(report.meetsBroadcastRequirement?'مكتمل':'غير مكتمل'))}
      {label('البث الصوتي المحتسب',duration(report.audio.broadcastSeconds)+' / '+duration(report.audio.targetSeconds))}
      {label('البث الحي المحتسب',duration(report.video.broadcastSeconds)+' / '+duration(report.video.targetSeconds))}
    </>}
    {details&&<>
      {label('ساعات البث المحتسبة للراتب',duration(details.broadcastSeconds))}
      {label('المطلوب هذا الشهر',duration(details.targetSeconds))}
      {label('المتبقي لإكمال شرط الساعات',duration(details.remainingSeconds))}
      {label('مدة الحضور في الغرف',duration(details.attendanceSeconds))}
      {label('أيام الدخول إلى الغرف',count(details.daysEntered))}
      {label('أيام البث المحتسبة',count(details.broadcastDays))}
      {label('أيام استخدام المايك',count(details.micDays))}
      {label('مدة استخدام المايك',duration(details.micSeconds))}
      {section==='video'&&label('مدة استخدام الكاميرا',duration(details.cameraSeconds))}
      {!details.days.length&&label('ما في نشاط مسجّل لهذا الشهر.')}
      {details.days.map(day=><View key={day.date} style={{gap:4,padding:10,borderWidth:1,borderRadius:8,borderColor:theme.line}}>
        {label(day.date)}
        {label('البث المحتسب',duration(day.broadcastSeconds))}
        {label('مدة الحضور في الغرف',duration(day.attendanceSeconds))}
        {label('مدة استخدام المايك',duration(day.micSeconds))}
        {section==='video'&&label('مدة استخدام الكاميرا',duration(day.cameraSeconds))}
      </View>)}
    </>}
  </View>;
}

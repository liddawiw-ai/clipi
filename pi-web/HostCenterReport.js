import {ui as localizeRaw} from './interface-language.mjs';
import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import {interfaceLocale,isRTL,ui as t,uiError} from './interface-language.mjs';

const utcDay=()=>new Date().toISOString().slice(0,10);
const shiftMonth=(month,step)=>{
  const [year,index]=month.split('-').map(Number);
  return new Date(Date.UTC(year,index-1+step,1)).toISOString().slice(0,7);
};

function duration(seconds){
  const values=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60];
  return values.map(value=>String(value).padStart(2,'0')).join(':');
}

function Option({label,selected,onPress}){
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={onPress}
    style={[styles.option,selected&&styles.selected]}>
    <Text style={[styles.label,selected&&styles.selectedText]}>{t(label)}</Text>
  </Pressable>;
}

function Metric({label,value}){
  return <View style={[styles.metric,isRTL()&&styles.rtlRow]}>
    <Text style={styles.label}>{t(label)}</Text>
    <Text style={styles.value}>{value}</Text>
  </View>;
}

export default function HostCenterReport({section,request}){
  const today=utcDay();
  const currentMonth=today.slice(0,7);
  const [month,setMonth]=useState(currentMonth);
  const [period,setPeriod]=useState('month');
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      controller.abort();
      setResult({month,revision,error:new Error(t('تعذّر تحميل بيانات البث'))});
    },12000);
    async function load(){
      try{
        const report=await request('/account-number',{op:'hostCenterReport',month},controller.signal);
        if(!report||typeof report!=='object'||
          (section==='gifts'&&!Array.isArray(report.gifts))||
          ((section==='audio'||section==='video')&&!Array.isArray(report[section]?.days)))
          throw new Error(t('تعذّر تحميل بيانات البث'));
        if(!controller.signal.aborted)setResult({month,revision,report});
      }catch(error){
        if(!controller.signal.aborted)setResult({month,revision,error});
      }finally{
        clearTimeout(timer);
      }
    }
    void load();
    return ()=>{clearTimeout(timer);controller.abort();};
  },[month,request,revision,section]);

  const selected=result?.month===month&&result?.revision===revision?result:null;
  if(selected?.error)return <View style={styles.wrapper}>
    <Text accessibilityRole="alert" style={styles.copy}>{uiError(selected.error,'تعذّر تحميل بيانات البث')}</Text>
    <HubRows items={[{label:t('إعادة المحاولة'),onPress:()=>setRevision(value=>value+1)}]}/>
  </View>;
  const report=selected?.report;
  if(!report)return <Text accessibilityLiveRegion="polite" style={[styles.copy,styles.wrapper]}>{t('جارٍ تحميل بيانات البث…')}</Text>;
  if(section==='agency')return <View style={styles.wrapper}>
    {report.agency?<View style={styles.panel}>
      <Metric label={localizeRaw("اسم الوكالة")} value={report.agency.name}/>
      {!!report.agency.area&&<Metric label={localizeRaw("الحي أو المنطقة")} value={report.agency.area}/>}
      {!!report.agency.audio&&<Metric label={localizeRaw("بيانات الغرف الصوتية")} value={report.agency.audio}/>}
      {!!report.agency.live&&<Metric label={localizeRaw("بيانات البث المباشر")} value={report.agency.live}/>}
    </View>:<Text style={styles.copy}>{t('ما عندك عضوية وكالة حاليًا')}</Text>}
  </View>;

  const number=value=>value.toLocaleString(interfaceLocale());
  const daily=period==='today';
  const gifts=section==='gifts'?report.gifts.filter(item=>!daily||item.date===today):[];
  const activity=section==='gifts'?null:report[section];
  const days=activity?.days.filter(day=>!daily||day.date===today)??[];
  return <View style={styles.wrapper}>
    <View style={[styles.options,isRTL()&&styles.rtlRow]}>
      <Option label={localizeRaw("اليوم")} selected={daily} onPress={()=>{setMonth(currentMonth);setPeriod('today');}}/>
      <Option label={localizeRaw("شهري")} selected={period==='month'} onPress={()=>setPeriod('month')}/>
      <Option label={localizeRaw("السجل اليومي")} selected={period==='history'} onPress={()=>setPeriod('history')}/>
    </View>
    <Text style={styles.copy}>{daily?today:month} · {report.timeZone}</Text>
    {!daily&&<HubRows items={[
      {label:t('الشهر السابق'),onPress:()=>setMonth(value=>shiftMonth(value,-1))},
      ...(month<currentMonth?[{label:t('الشهر التالي'),onPress:()=>setMonth(value=>shiftMonth(value,1))}]:[]),
    ]}/>}
    {section==='gifts'?<View style={styles.panel}>
      <Metric label={localizeRaw("ألماس Pi المستلم من الهدايا")} value={number(gifts.reduce((sum,item)=>sum+item.diamonds,0))}/>
      <Text style={styles.copy}>{t('هذا إجمالي الهدايا المسجّلة للفترة. يُعرض الاستحقاق المؤكد في محفظة الأرباح.')}</Text>
      {period==='history'&&gifts.map(item=><Metric key={item.date} label={item.date} value={number(item.diamonds)}/>)}
    </View>:<View style={styles.panel}>
      <Metric label={localizeRaw("مدة البث الفعلي")} value={duration(daily?(days[0]?.broadcastSeconds??0):activity.broadcastSeconds)}/>
      <Metric label={localizeRaw("الأيام الفعلية")} value={number(daily?Number((days[0]?.broadcastSeconds??0)>=report.qualifyingDaySeconds):activity.qualifyingDays)}/>
      <Metric label={localizeRaw("مدة استخدام المايك")} value={duration(daily?(days[0]?.micSeconds??0):activity.micSeconds)}/>
      {section==='video'&&<Metric label={localizeRaw("مدة استخدام الكاميرا")} value={duration(daily?(days[0]?.cameraSeconds??0):activity.cameraSeconds)}/>}
      {period==='history'&&days.map(day=><Metric key={day.date} label={day.date}
        value={duration(day.broadcastSeconds)+' · '+t(day.broadcastSeconds>=report.qualifyingDaySeconds?'يوم محتسب':'يوم غير محتسب')}/>)}
      {period==='history'&&!days.length&&<Text style={styles.copy}>{t('ما في نشاط مسجّل لهذا الشهر.')}</Text>}
    </View>}
    <HubRows items={[{label:t('تحديث البيانات'),onPress:()=>setRevision(value=>value+1)}]}/>
  </View>;
}

const styles=StyleSheet.create({
  wrapper:{gap:12,padding:16},
  panel:{backgroundColor:theme.paper,borderColor:theme.line,borderWidth:1,borderRadius:18,padding:14,gap:10},
  options:{flexDirection:'row',flexWrap:'wrap',gap:6},
  rtlRow:{flexDirection:'row-reverse'},
  option:{flexGrow:1,alignItems:'center',justifyContent:'center',minHeight:44,paddingHorizontal:10,borderWidth:1,borderColor:theme.line,borderRadius:10},
  selected:{backgroundColor:theme.accent,borderColor:theme.accent},
  selectedText:{color:theme.paper},
  metric:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,minHeight:44,borderBottomWidth:1,borderBottomColor:theme.line},
  label:{color:theme.ink,fontSize:14,flexShrink:1},
  value:{color:theme.accent,fontSize:16,fontWeight:'700',flexShrink:1},
  copy:{color:theme.secondary,fontSize:14,textAlign:'auto',lineHeight:22},
});

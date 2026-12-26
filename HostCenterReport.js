import React,{useEffect,useState} from 'react';
import {StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import {androidHostFinance,welcomeProgress,HOST_MIN_WITHDRAWAL_POINTS,HOST_FINANCE_VERSION} from './android-host-finance.mjs';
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
        const report=await request('hostCenterReport',{month,policyVersion:HOST_FINANCE_VERSION},undefined,controller.signal);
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
      <Metric label="اسم الوكالة" value={report.agency.name}/>
      {!!report.agency.area&&<Metric label="الحي أو المنطقة" value={report.agency.area}/>}
      {!!report.agency.audio&&<Metric label="بيانات الغرف الصوتية" value={report.agency.audio}/>}
      {!!report.agency.live&&<Metric label="بيانات البث المباشر" value={report.agency.live}/>}
    </View>:<Text style={styles.copy}>{t('ما عندك عضوية وكالة حاليًا')}</Text>}
  </View>;

  const number=value=>value.toLocaleString(interfaceLocale());
  const daily=period==='today';
  const finance=androidHostFinance(report,daily?today:null);
  const welcome=welcomeProgress(report.welcome);
  const gifts=section==='gifts'&&finance.verified?report.gifts.filter(item=>!daily||item.date===today):[];
  const available=v=>v===null||v===undefined?'—':number(v);
  const usd=v=>v===null?'—':new Intl.NumberFormat(interfaceLocale(),{style:'currency',currency:'USD',maximumFractionDigits:3}).format(v);
  const target=(value,limit,formatter=available)=>formatter(value)+' / '+formatter(limit);
  const welcomeRow=(label,period,row)=>row?<View style={styles.panel}>
    <Text style={styles.label}>{t(label)}{period?' · '+period:''}</Text>
    <Metric label="ألماس الدعم المدفوع المؤهل" value={target(row.grossDiamonds,row.targetDiamonds)}/>
    <Metric label="مدة الصوت الفعلية" value={target(row.audioSeconds,row.targetAudioSeconds,v=>v===null?'—':duration(v))}/>
    <Metric label="أيام الصوت الفعلية" value={target(row.audioDays,row.targetAudioDays)}/>
    <Metric label="مدة الفيديو الخاص الفعلية" value={target(row.videoSeconds,row.targetVideoSeconds,v=>v===null?'—':duration(v))}/>
    <Metric label="أيام الفيديو الخاص الفعلية" value={target(row.videoDays,row.targetVideoDays)}/>
  </View>:null;
  const activity=section==='gifts'?null:report[section];
  const days=activity?.days.filter(day=>!daily||day.date===today)??[];
  return <View style={styles.wrapper}>
    <View style={[styles.options,isRTL()&&styles.rtlRow]}>
      <Option label="اليوم" selected={daily} onPress={()=>{setMonth(currentMonth);setPeriod('today');}}/>
      <Option label="شهري" selected={period==='month'} onPress={()=>setPeriod('month')}/>
      <Option label="السجل اليومي" selected={period==='history'} onPress={()=>setPeriod('history')}/>
    </View>
    <Text style={styles.copy}>{daily?today:month} · {report.timeZone}</Text>
    {!daily&&<HubRows items={[
      {label:t('الشهر السابق'),onPress:()=>setMonth(value=>shiftMonth(value,-1))},
      ...(month<currentMonth?[{label:t('الشهر التالي'),onPress:()=>setMonth(value=>shiftMonth(value,1))}]:[]),
    ]}/>}
    {section==='gifts'?<View style={styles.panel}>
      <Metric label="ألماس الدعم المدفوع المؤهل" value={available(finance.grossDiamonds)}/>
      <Metric label="نقاط الأرباح المؤهلة" value={available(finance.earnedPoints)}/>
      <Metric label="قيمة الأرباح التقديرية" value={usd(finance.usdEstimate)}/>
      <Metric label="نقاط مؤكدة قابلة للسحب" value={available(finance.withdrawablePoints)}/>
      {finance.verified?<Metric label="الحد الأدنى للسحب" value={number(HOST_MIN_WITHDRAWAL_POINTS)+' · '+usd(10)}/>:<Text style={styles.copy}>{t('لم يتم بعد التحقق من سجل الدعم المدفوع لهذه الفترة.')}</Text>}
      <Text style={styles.copy}>{t('القيمة التقديرية ليست رصيداً مؤكداً للسحب. لا تُحسب الهدايا المجانية أو التجريبية.')}</Text>
      {period==='history'&&gifts.map(item=><Metric key={item.date} label={item.date} value={number(item.diamonds)}/>)}
    </View>:<View style={styles.panel}>
      {report.activityVerified!==true&&<Text style={styles.copy}>{t('سجل النشاط السابق غير مؤكد للأهلية المالية.')}</Text>}
      <Metric label={section==='audio'?'مدة الصوت الفعلية':'مدة الفيديو الخاص الفعلية'} value={duration(daily?(days[0]?.broadcastSeconds??0):activity.broadcastSeconds)}/>
      <Metric label="الأيام الفعلية" value={number(daily?Number((days[0]?.broadcastSeconds??0)>=report.qualifyingDaySeconds):activity.qualifyingDays)}/>
      <Metric label="مدة استخدام المايك" value={duration(daily?(days[0]?.micSeconds??0):activity.micSeconds)}/>
      {section==='video'&&<Metric label="مدة استخدام الكاميرا" value={duration(daily?(days[0]?.cameraSeconds??0):activity.cameraSeconds)}/>}
      {period==='history'&&days.map(day=><Metric key={day.date} label={day.date}
        value={duration(day.broadcastSeconds)+' · '+t(day.broadcastSeconds>=report.qualifyingDaySeconds?'يوم محتسب':'يوم غير محتسب')}/>)}
      {period==='history'&&!days.length&&<Text style={styles.copy}>{t('ما في نشاط مسجّل لهذا الشهر.')}</Text>}
    </View>}
    {section==='gifts'&&welcome&&<View style={styles.panel}>
      <Text style={styles.label}>{t('هدف ترحيب المضيف الجديد')}</Text>
      <Text style={styles.copy}>{t('٧ دولارات إجمالي حصة المضيف للشهر الأول، تُستحق بعد استكمال شروط الشهر الثاني. ليست مكافأة إضافية.')}</Text>
      <Text style={styles.copy}>{t(welcome.status==='qualified'?'تم استيفاء الشروط؛ لم يتم السداد':welcome.status==='notEnrolled'?'لم يثبت تسجيل مضيف جديد مؤهل':welcome.status==='failed'?'لم تكتمل الشروط':'الأهلية قيد التحقق')}</Text>
      {welcomeRow('الشهر الأول',welcome.month1,welcome.first)}
      {welcomeRow('الشهر الثاني',welcome.month2,welcome.second)}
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

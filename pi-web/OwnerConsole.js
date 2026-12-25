import OwnerAdmin from './OwnerAdmin';
import React,{useCallback,useEffect,useState} from 'react';
import {Alert,StyleSheet,Text,TouchableOpacity,View} from 'react-native';
import OwnerLayoutEditor from './OwnerLayoutEditor';
import {OwnerGiftForm,OwnerGiftEditor} from './GiftCatalog';
import {theme} from './ClipiTheme';

const targets=[['both','النسختان'],['pi','Pi Browser'],['phone','أندرويد وGoogle Play']];
const releaseTargets={pi:'Pi Browser',apk:'أندرويد APK',play:'Google Play AAB'};
const releaseStates={dispatching:'جارٍ إرسال الطلب',queued:'بانتظار البناء',in_progress:'جارٍ البناء',
  waiting:'بانتظار الموافقة',pending:'بانتظار البناء',requested:'طُلب البناء',
  success:'اكتمل البناء',failure:'فشل البناء',cancelled:'أُلغي البناء',rejected:'رفض مزود البناء الطلب',unknown:'حالة الطلب غير مؤكدة'};

function Action({label,onPress,disabled=false,selected=false}){
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled,selected}}
    style={[styles.button,selected&&styles.selected,disabled&&styles.disabled]} onPress={onPress} disabled={disabled}>
    <Text style={styles.text}>{label}</Text>
  </TouchableOpacity>;
}

function ReleaseBuilds({request,t}){
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const load=useCallback(async signal=>{
    const result=await request('/account-number',{op:'ownerReleaseList'},signal);
    if(!signal?.aborted)setData(result);
  },[request]);

  useEffect(()=>{
    const controller=new AbortController();
    load(controller.signal).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
    return ()=>controller.abort();
  },[load]);

  async function run(target){
    setBusy(true);
    setError('');
    try{
      if(target)await request('/account-number',{op:'ownerReleaseStart',target});
    }catch(error){
      setError(error.message);
    }
    try{
      await load();
    }catch(error){
      setError(error.message);
    }finally{
      setBusy(false);
    }
  }

  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.title}>{t('بناء إصدار جديد')}</Text>
    {data&&data.targets.length===0&&<Text style={styles.text}>{t('ربط خدمة البناء لم يُفعّل بعد')}</Text>}
    {error&&<Text accessibilityRole="alert" style={styles.text}>{error}</Text>}
    <View style={styles.row}>
      {data?.targets.map(target=><Action key={target} label={t(releaseTargets[target])} disabled={busy}
        onPress={()=>Alert.alert(t('بدء بناء إصدار'),t(releaseTargets[target]),[
          {text:t('إلغاء'),style:'cancel'},
          {text:t('بناء'),onPress:()=>run(target)},
        ])}/>)}
      <Action label={t('تحديث الحالة')} onPress={()=>run()} disabled={busy}/>
    </View>
    {data?.builds.map(build=><Text key={build.id} style={styles.text}>
      {t(releaseTargets[build.target])} · {t(releaseStates[build.conclusion??build.state]??build.conclusion??build.state)}
      {build.runId?' · #'+build.runId:''} · {new Date(build.createdAt).toLocaleString()}
    </Text>)}
  </View>;
}

export default function OwnerConsole({request,endpoint,credentials,translate:t,links}){
  const [admin,setAdmin]=useState(false);
  const [target,setTarget]=useState('both');
  const [editing,setEditing]=useState(false);
  const [layout,setLayout]=useState(null);
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);

  const reload=useCallback(async(signal)=>{
    setError('');
    setLoading(true);
    try{
      const result=await request('/account-number',{op:'ownerGiftCatalog'},signal);
      if(!signal?.aborted)setData(result);
    }catch(error){
      if(!signal?.aborted)setError(error.message);
    }finally{
      if(!signal?.aborted)setLoading(false);
    }
  },[request]);

  useEffect(()=>{
    const controller=new AbortController();
    void reload(controller.signal);
    return ()=>controller.abort();
  },[reload]);

  function confirm(gift,hidden){
    const action=hidden?'إخفاء الهدية':'إعادة إظهار الهدية';
    const destination=targets.find(([id])=>id===target)[1];
    Alert.alert(t(action),t(gift.name)+' · '+t(destination),[
      {text:t('إلغاء'),style:'cancel'},
      {text:t(action),onPress:async()=>{
        setBusy(true);
        setError('');
        try{
          const result=await request('/account-number',{op:'ownerGiftVisibility',id:gift.id,target,hidden});
          setData(result);
        }catch(error){
          setError(error.message);
        }finally{
          setBusy(false);
        }
      }},
    ]);
  }

  if(admin)return <OwnerAdmin request={request} endpoint={endpoint} credentials={credentials} t={t} links={links} onBack={()=>setAdmin(false)}/>;
  if(layout)return <OwnerLayoutEditor kind={layout} request={request} translate={t} onClose={()=>setLayout(null)}/>;
  if(editing==='edit'||typeof editing==='object'&&editing)return <OwnerGiftEditor translate={t} initialGift={editing==='edit'?null:editing} onCancel={()=>setEditing(false)} onSaved={()=>{setEditing(false);void reload();}}/>;
  if(editing)return <OwnerGiftForm translate={t} onCancel={()=>setEditing(false)}
    onCreated={()=>{setEditing(false);void reload();}}/>;

  return <View style={styles.container}>
    <Action label={t('إدارة محتوى التطبيق وعملياته')} onPress={()=>setAdmin(true)}/>
    <Text accessibilityRole="header" style={styles.title}>{t('ترتيب الواجهة')}</Text>
    <View style={styles.row}>
      <Action label={t('ترتيب أزرار الملف الشخصي')} onPress={()=>setLayout('profile')}/>
      <Action label={t('ترتيب الهدايا')} onPress={()=>setLayout('gifts')}/>
    </View>
    <Text accessibilityRole="header" style={styles.title}>{t('إدارة الهدايا')}</Text>
    <View style={styles.row}><Action label={t('إضافة هدية جديدة')} onPress={()=>setEditing(true)} disabled={busy||!data}/><Action label={t('تعديل الهدية')} onPress={()=>setEditing('edit')} disabled={busy||!data}/></View>
    <Text style={styles.text}>{t('اختر النسخة التي تريد إخفاء الهدية فيها أو إظهارها')}</Text>
    <View style={styles.row}>{targets.map(([id,label])=><Action key={id} label={t(label)}
      onPress={()=>setTarget(id)} selected={id===target} disabled={busy}/>)}</View>
    {loading&&<Text style={styles.text}>{t('جاري التحميل')}</Text>}
    {error&&<Text accessibilityRole="alert" style={styles.text}>{error}</Text>}
    {!loading&&error&&<Action label={t('إعادة المحاولة')} onPress={()=>reload()} disabled={busy}/>}
    {data?.gifts.map(gift=>{
      const availability=[];
      if(gift.piPrice!=null)availability.push(['pi',gift.piHidden,gift.piPrice,'Pi Browser']);
      if(gift.phonePrice!=null)availability.push(['phone',gift.phoneHidden,gift.phonePrice,'أندرويد وGoogle Play']);
      const selected=availability.filter(([id])=>target==='both'||id===target);
      return <View key={gift.id} style={styles.card}>
        <Text style={styles.title}>{t(gift.name)}</Text>
        <Text style={styles.text}>{t(gift.category)}</Text>
        {availability.map(([id,hidden,price,label])=><Text style={styles.text} key={id}>
          {t(label)} · {price} 💎 · {t(hidden?'مخفية':'ظاهرة')}
        </Text>)}
        <View style={styles.row}>
          {!!gift.editable&&<Action label={t('تعديل الهدية')} onPress={()=>setEditing(gift)} disabled={busy||loading}/>}
          {selected.some(([,hidden])=>!hidden)&&<Action label={t('إخفاء الهدية')} onPress={()=>confirm(gift,true)} disabled={busy||loading}/>}
          {selected.some(([,hidden])=>hidden)&&<Action label={t('إعادة إظهار الهدية')} onPress={()=>confirm(gift,false)} disabled={busy||loading}/>}
        </View>
      </View>;
    })}
    {!!data?.history.length&&<View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('آخر تعديلات الهدايا')}</Text>
      {data.history.map(entry=><Text key={entry.revision} style={styles.text}>
        {t(entry.name)} · {t(entry.hidden?'إخفاء الهدية':'إعادة إظهار الهدية')} · {t(targets.find(([id])=>id===entry.target)[1])} · {new Date(entry.changedAt).toLocaleString()}
      </Text>)}
    </View>}
    <ReleaseBuilds request={request} t={t}/>
    <Text accessibilityRole="header" style={styles.title}>{t('أقسام التطبيق')}</Text>
    {links.map(([label,open])=><Action key={label} label={t(label)} onPress={open}/>)}
  </View>;
}

const styles=StyleSheet.create({
  container:{gap:10,paddingVertical:12},
  title:{color:theme.text??'#fff',fontSize:17,fontWeight:'700'},
  text:{color:theme.text??'#fff',fontSize:14},
  row:{flexDirection:'row',flexWrap:'wrap',gap:8},
  button:{backgroundColor:'#273650',paddingHorizontal:12,paddingVertical:10,borderRadius:9},
  selected:{backgroundColor:'#365989'},
  disabled:{opacity:0.5},
  card:{padding:12,borderRadius:10,backgroundColor:'#18243a',gap:6},
});

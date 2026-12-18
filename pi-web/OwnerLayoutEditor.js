import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {arrange,giftGroups} from '../owner-layout.mjs';

const labels={
  shortcuts:'اختصارات الملف الشخصي',activities:'أزرار الأنشطة',settings:'أزرار الإعدادات',
  ...giftGroups,
};

function Button({label,onPress,disabled=false,selected=false}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected}}
    disabled={disabled} onPress={onPress} style={[styles.button,selected&&styles.selected,disabled&&styles.disabled]}>
    <Text style={styles.text}>{label}</Text>
  </Pressable>;
}

export default function OwnerLayoutEditor({kind,request,translate:t,onClose}){
  const [platform,setPlatform]=useState('pi');
  const [section,setSection]=useState(kind==='profile'?'shortcuts':'small');
  return <View style={styles.panel}>
    <Text accessibilityRole="header" style={styles.title}>{t(kind==='profile'?'ترتيب أزرار الملف الشخصي':'ترتيب الهدايا')}</Text>
    <View style={styles.row}>
      {[['pi','Pi Browser'],['phone','أندرويد وGoogle Play']].map(([id,name])=><Button key={id}
        label={t(name)} onPress={()=>setPlatform(id)} selected={platform===id}/>)}
      <Button label={t('رجوع')} onPress={onClose}/>
    </View>
    <View style={styles.row}>
      {(kind==='profile'?['shortcuts','activities','settings']:['small','luxury','luck']).map(id=><Button key={id}
        label={t(labels[id])} selected={id===section} onPress={()=>setSection(id)}/>)}
    </View>
    <LayoutSection key={platform+'|'+section} {...{kind,platform,section,request,t}}/>
  </View>;
}

function LayoutSection({kind,platform,section,request,t}){
  const [data,setData]=useState(null);
  const [draft,setDraft]=useState(null);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    request('/account-number',{op:'ownerLayoutEditor',platform,kind},controller.signal).then(result=>{
      if(!controller.signal.aborted)setData(result);
    }).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
    return ()=>controller.abort();
  },[platform,kind,request,retry]);

  if(!data)return error?<View>
    <Text accessibilityRole="alert" style={styles.text}>{error}</Text>
    <Button label={t('إعادة المحاولة')} onPress={()=>{setError('');setRetry(n=>n+1);}}/>
  </View>:<Text style={styles.text}>{t('جاري التحميل')}</Text>;
  const options=data.options[section];
  const current=data.layouts[section]??{order:[],hidden:[],revision:0};
  const selection=draft??current;
  const items=arrange(options,{order:selection.order,hidden:[]});

  function move(index,offset){
    const order=items.map(([id])=>id);
    [order[index],order[index+offset]]=[order[index+offset],order[index]];
    setDraft({...selection,order});
    setStatus('');
  }

  async function save(){
    setBusy(true);
    setError('');
    setStatus('');
    try{
      const available=new Set(options.map(([id])=>id));
      const payload={order:selection.order.filter(id=>available.has(id)),hidden:selection.hidden.filter(id=>available.has(id))};
      const result=await request('/account-number',{op:'ownerLayoutSave',platform,kind,section,
        revision:current.revision,...payload});
      setData(result);
      setDraft(null);
      setStatus(t('تم حفظ الترتيب'));
    }catch(error){
      setError(error.message);
    }finally{
      setBusy(false);
    }
  }

  return <>
    {items.map(([id,name],index)=>{
      const hidden=selection.hidden.includes(id);
      return <View key={id} style={styles.item}>
        <Text style={styles.text}>{t(name)}{hidden?' · '+t('مخفي'):''}</Text>
        <View style={styles.row}>
          <Button label={t('أعلى')+' ↑'} onPress={()=>move(index,-1)} disabled={busy||!index}/>
          <Button label={t('أسفل')+' ↓'} onPress={()=>move(index,1)} disabled={busy||index===items.length-1}/>
          {kind==='profile'&&section!=='settings'&&<Button label={t(hidden?'إظهار':'إخفاء')}
            disabled={busy} onPress={()=>{
              setStatus('');
              setDraft({...selection,hidden:hidden?selection.hidden.filter(item=>item!==id):[...selection.hidden,id]});
            }}/>}
        </View>
      </View>;
    })}
    <View style={styles.row}>
      <Button label={t('حفظ الترتيب')} onPress={save} disabled={busy||!draft}/>
      <Button label={t('استعادة الترتيب الأصلي')} disabled={busy} onPress={()=>{setStatus('');setDraft({order:[],hidden:[]});}}/>
      {error&&<Button label={t('تحديث القائمة')} disabled={busy} onPress={()=>{setData(null);setDraft(null);setError('');setRetry(n=>n+1);}}/>}
    </View>
    {error&&<Text accessibilityRole="alert" style={styles.text}>{error}</Text>}
    {!!status&&<Text accessibilityLiveRegion="polite" style={styles.text}>{status}</Text>}
  </>;
}

const styles=StyleSheet.create({
  panel:{gap:10,paddingVertical:10},
  title:{color:'#fff',fontSize:18,fontWeight:'700'},
  text:{color:'#fff',fontSize:14},
  row:{flexDirection:'row',flexWrap:'wrap',gap:6},
  button:{backgroundColor:'#273650',borderRadius:9,padding:10},
  selected:{backgroundColor:'#365989'},
  disabled:{opacity:0.5},
  item:{backgroundColor:'#18243a',padding:10,borderRadius:9,gap:6},
});

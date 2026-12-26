import React,{useEffect,useRef,useState} from 'react';
import {Image,Modal,Platform,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {draftSections,mediaKinds,ownerEntranceGroup,ownerPriceFieldVisible,ownerSections,parseOwnerPiPrice,pricedCosmetics} from './owner-admin-catalog.mjs';
import {displayPi} from './premium-catalog.mjs';
import {createOwnerId,pickOwnerFile,PreviewClip,uploadOwnerFile} from './OwnerAdminMedia';
import GalaxySweeperEntrance,{galaxySweeperId} from './GalaxySweeperEntrance';

const nav=[
  ['gifts','الهدايا'],['frames','الإطارات'],['entrances','الدخوليات'],['packs','باقات الماس'],
  ['users','المستخدمين'],['hosts','المضيفين والوكالات'],['agents','وكلاء الشحن'],['rooms','الغرف'],
  ['games','الألعاب'],['banners','البنرات والإعلانات'],['notifications','الإشعارات'],
  ['reportsInbox','البلاغات'],['settings','إعدادات التطبيق'],['reports','التقارير'],['audit','سجل التعديلات'],
];
const targets={both:'النسختان',pi:'Pi Browser',phone:'الهاتف / Google Play'};
const metricLabels={gift:'الهدايا المدفوعة',diamonds:'الماس المباع',hostUnits:'أرباح المضيفين بالنقاط',
  agencyUnits:'أرباح الوكالات بالنقاط',cosmetic:'الإطارات والدخوليات وخدمات المتجر'};
const digits=value=>String(value).replace(/[٠-٩۰-۹]/g,x=>String(x.charCodeAt(0)&15));
const normalize=value=>String(value??'').toLocaleLowerCase().trim();
const dateValue=value=>value?new Date(value).toISOString().slice(0,16).replace('T',' '):'';
const decodeDate=value=>{
  const input=digits(value).trim().replace(' ','T');
  return input?Date.parse(input+(input.length===16?'Z':'')):null;
};

function Button({children,onPress,disabled,active,danger}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:Boolean(disabled),selected:Boolean(active)}}
    disabled={disabled} onPress={onPress} style={[styles.button,active&&styles.active,danger&&styles.danger,disabled&&styles.disabled]}>
    <Text style={styles.buttonText}>{children}</Text>
  </Pressable>;
}
function Field({label,value,onChange,numeric=false,decimal=false}){
  return <View style={styles.group}><Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} style={styles.input} value={String(value??'')} onChangeText={onChange}
      placeholderTextColor="#61728a" keyboardType={decimal?'decimal-pad':numeric?'numeric':'default'}/></View>;
}
function initialItem(section){
  const fields=Object.fromEntries(ownerSections[section].fields.map(field=>[field.key,
    field.type==='items'?[]:field.type==='select'?Object.keys(field.choices)[0]:'']));
  return {id:createOwnerId(),revision:0,position:0,platform:'both',enabled:false,fields};
}

function ItemPreview({id,section,data,source,duration,t}){
  const [playing,setPlaying]=useState(false);
  const [key,setKey]=useState(0);
  const video=source('video'),image=source('image'),audio=source('audio');
  const [portrait,setPortrait]=useState('');
  const portraitRef=useRef(null);
  async function choosePortrait(){
    const file=await pickOwnerFile('image');
    if(!file)return;
    portraitRef.current?.release?.();
    portraitRef.current=file;
    setPortrait(file.uri);
  }
  const finish=()=>setPlaying(false);
  useEffect(()=>()=>portraitRef.current?.release?.(),[]);
  if(!['gifts','frames','entrances','banners'].includes(section))return null;
  const previewName=data.nameAr||data.nameEn;
  const galaxyPreview=section==='entrances'&&id===galaxySweeperId;
  return <View style={styles.group}>
    <View style={styles.row}>
      <Button onPress={()=>{setPlaying(true);setKey(value=>value+1);}} disabled={!video&&!image&&!audio}>
        {t(section==='entrances'&&!galaxyPreview?'معاينة ملء الشاشة':'معاينة قبل الحفظ')}
      </Button>
      {section==='frames'&&<Button onPress={choosePortrait}>{t('اختيار صورة شخصية للمعاينة')}</Button>}
    </View>
    {section==='entrances'&&image&&<Image accessibilityLabel={t('صورة الدخولية')} source={{uri:image}} style={{width:112,height:72,borderRadius:8}}/>}
    {playing&&<View accessibilityLabel={previewName} style={galaxyPreview?styles.galaxyStage:section==='frames'?styles.frameStage:styles.stage}>
      {section==='frames'&&(portrait?<Image source={{uri:portrait}} style={styles.portrait}/>:<Text style={styles.avatar}>👤</Text>)}
      {galaxyPreview?<GalaxySweeperEntrance key={key} media={{video,image,audio}} onDone={finish}/>:
        <PreviewClip key={key} video={video} image={image} audio={section==='frames'?null:audio}
          loop={section==='frames'} seconds={duration} full={section==='entrances'} onDone={finish}/>}
      <View style={styles.previewClose}><Button onPress={finish}>{t('إغلاق المعاينة')}</Button></View>
    </View>}
  </View>;
}

function Editor({section,item,t,credentials,endpoint,onCancel,onSave}){
  const config=ownerSections[section];
  const hasPiPrice=pricedCosmetics.has(section);
  const [form,setForm]=useState(()=>({...item,fields:{...item.fields,
    ...(hasPiPrice?{piMicros:item.fields.piMicros?displayPi(item.fields.piMicros):''}:{}),
    ...(section==='entrances'?{entranceGroup:ownerEntranceGroup(item.fields)}:{})}}));
  const [files,setFiles]=useState({});
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const lock=useRef(false), localFiles=useRef({});
  useEffect(()=>()=>Object.values(localFiles.current).forEach(file=>file.release?.()),[]);
  const field=(key,value)=>{setConfirmed(false);setForm(previous=>({...previous,fields:{...previous.fields,[key]:value}}));};
  const flag=(key,value)=>{
    setConfirmed(false);
    setForm(previous=>({...previous,[key]:value,
      ...(section==='packs'&&key==='platform'&&value!=='pi'?{enabled:false}:{})}));
  };
  const allowWebm=section==='gifts'&&form.platform==='pi';
  const fieldsForPlatform=config.fields.filter(f=>ownerPriceFieldVisible(section,form.platform,f.key));
  const platformPicker=<View style={styles.row}>{Object.entries(targets).map(([id,label])=><Button key={id} active={form.platform===id}
    disabled={busy} onPress={()=>flag('platform',id)}>{t(label)}</Button>)}</View>;
  const source=key=>files[key]?.uri||(form.fields[key]?endpoint+form.fields[key]:null);

  async function choose(f){
    try{
      const file=await pickOwnerFile(f.type,allowWebm);
      if(!file)return;
      if(file.size>12*1024*1024){file.release?.();throw Error(t('الحد الأقصى 12 ميغابايت'));}
      localFiles.current[f.key]?.release?.();
      localFiles.current[f.key]=file;
      setFiles({...localFiles.current});
      setConfirmed(false);
    }catch(e){setError(e.message);}
  }

  async function submit(){
    if(lock.current)return;
    if(section==='notifications'&&form.enabled&&!confirmed){setConfirmed(true);return;}
    lock.current=true;setBusy(true);setError('');
    try{
      const fields={...form.fields};
      for(const f of fieldsForPlatform){
        if(hasPiPrice&&f.key==='piMicros'){
          fields.piMicros=parseOwnerPiPrice(digits(String(fields.piMicros??'')).replace(/[,٫]/g,'.'));
          if(!Number.isSafeInteger(fields.piMicros)||fields.piMicros<1||fields.piMicros>1_000_000_000)
            throw Error(t('أدخل سعرًا بالباي من 0.000001 إلى 1000'));
        }else if(f.type==='integer'&&fields[f.key]!=='')fields[f.key]=Number(digits(fields[f.key]));
        if(f.type==='date'&&typeof fields[f.key]==='string'){
          fields[f.key]=decodeDate(fields[f.key]);
          if(Number.isNaN(fields[f.key]))throw Error(t('اكتب التاريخ والوقت بالصيغة الموضحة'));
        }
        if(f.type==='items')fields[f.key]=(fields[f.key]??[]).map(line=>({...line,multiplier:Number(digits(line.multiplier))}));
        if(files[f.key]){
          fields[f.key]=files[f.key].path||(await uploadOwnerFile(endpoint,credentials,f.type,files[f.key],allowWebm));
          files[f.key].path=fields[f.key];
        }
      }
      await onSave({...form,position:Number(digits(form.position)),fields});
    }catch(e){setError(e.message);}
    finally{lock.current=false;setBusy(false);}
  }
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.title}>{t(item.revision?'تعديل العنصر':'إضافة عنصر')}</Text>
    {(hasPiPrice||section==='gifts')&&platformPicker}
    {fieldsForPlatform.map(f=>{
      if(mediaKinds.has(f.type))return <View style={styles.row} key={f.key}>
        <Button disabled={busy} onPress={()=>choose(f)}>{t(f.label)}{source(f.key)?' ✓':''}</Button>
        {source(f.key)&&!f.required&&<Button disabled={busy} onPress={()=>{
          localFiles.current[f.key]?.release?.();delete localFiles.current[f.key];
          setFiles({...localFiles.current});field(f.key,'');
        }}>{t('إزالة الملف')}</Button>}
      </View>;
      if(f.type==='select')return <View style={styles.group} key={f.key}><Text style={styles.label}>{t(f.label)}</Text>
        <View style={styles.row}>{Object.entries(f.choices).map(([id,label])=><Button key={id} disabled={busy}
          active={form.fields[f.key]===id} onPress={()=>field(f.key,id)}>{t(label)}</Button>)}</View></View>;
      if(f.type==='items'){
        const lines=form.fields[f.key]??[];
        return <View style={styles.group} key={f.key}><Text style={styles.label}>{t(f.label)}</Text>
          {lines.map(item=><View key={item.id} style={styles.card}>
            <Field label={t('اسم العنصر')} value={item.name} onChange={name=>field(f.key,lines.map(line=>line.id===item.id?{...line,name}:line))}/>
            <Field label={t('المضاعف')} numeric value={item.multiplier} onChange={multiplier=>field(f.key,lines.map(line=>line.id===item.id?{...line,multiplier}:line))}/>
            <Button danger disabled={busy} onPress={()=>field(f.key,lines.filter(line=>line.id!==item.id))}>{t('إزالة العنصر من المسودة')}</Button>
          </View>)}
          <Button onPress={()=>field(f.key,[...lines,{id:createOwnerId(),name:'',multiplier:1}])} disabled={busy||lines.length>=40}>{t('إضافة عنصر')}</Button>
        </View>;
      }
      return <Field key={f.key} label={t(f.label)+(f.type==='date'?' · YYYY-MM-DD HH:MM UTC':'')}
        numeric={f.type==='integer'} decimal={hasPiPrice&&f.key==='piMicros'} value={f.type==='date'&&typeof form.fields[f.key]==='number'?dateValue(form.fields[f.key]):form.fields[f.key]}
        onChange={value=>field(f.key,value)}/>;
    })}
    <Field label={t('ترتيب الظهور')} value={form.position} numeric onChange={value=>flag('position',value)}/>
    {!hasPiPrice&&section!=='gifts'&&platformPicker}
    {!draftSections.has(section)&&(section!=='packs'||form.platform==='pi')&&<Button active={form.enabled} disabled={busy} onPress={()=>flag('enabled',!form.enabled)}>
      {t(section==='settings'?(form.enabled?'الصيانة مفعّلة':'الصيانة متوقفة'):(form.enabled?'مفعّل':'غير مفعّل'))}
    </Button>}
    <ItemPreview id={form.id} section={section} data={form.fields} source={source} duration={Number(form.fields.seconds)||20} t={t}/>
    {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {confirmed&&<Text accessibilityRole="alert" style={styles.error}>{t(form.fields.recipient?'تأكيد إرسال الإشعار إلى الحساب المحدد':'تأكيد إرسال الإشعار إلى جميع مستخدمي النسخة المحددة')}</Text>}
    <View style={styles.row}>
      <Button disabled={busy} onPress={submit}>{t(busy?'جاري الحفظ':confirmed?'تأكيد الإرسال':draftSections.has(section)?'حفظ المسودة':'حفظ')}</Button>
      <Button disabled={busy} onPress={onCancel}>{t('إلغاء')}</Button>
    </View>
  </View>;
}

function OwnerAgents({request,t}){
  const [query,setQuery]=useState(''),[data,setData]=useState(null),[selected,setSelected]=useState(null);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false);
  const call=(op,fields={})=>request('/account-number',{...fields,op});
  useEffect(()=>{
    const controller=new AbortController();
    request('/account-number',{op:'ownerAdminAgents'},controller.signal).then(result=>{
      if(!controller.signal.aborted)setData(result);
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[request]);
  async function run(fn){
    if(busy)return;
    setBusy(true);setError('');
    try{await fn();}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function load(agent){
    const result=await call('ownerAdminAgents',{query,agent});
    setData(result);
    setSelected(agent?result.agents.find(row=>row.uid===agent):null);
  }
  async function save(remove){
    await call('ownerAdminAgentSave',{...selected,id:selected.uid,commission:Number(digits(selected.commission)),
      position:Number(digits(selected.position)),enabled:Boolean(selected.enabled),remove});
    setConfirm(false);
    await load(remove?null:selected.uid);
  }
  const change=(key,value)=>setSelected(current=>({...current,[key]:value}));
  return <View style={styles.group}>
    <Field label={t('ابحث عن الوكيل برقم الحساب أو الاسم')} value={query} onChange={setQuery}/>
    <Button disabled={busy} onPress={()=>run(()=>load())}>{t('بحث أو اختيار حساب لإضافته')}</Button>
    {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {data?.agents.map(agent=><Button key={agent.uid} disabled={busy} active={selected?.uid===agent.uid}
      onPress={()=>run(async()=>{setConfirm(false);await load(agent.uid);})}>
      {agent.name} · {agent.number} · {t(agent.enabled?'مفعّل':'غير مفعّل')}</Button>)}
    {selected&&<View style={styles.card}>
      <Field label={t('اسم الوكيل')} value={selected.name} onChange={value=>change('name',value)}/>
      <Field label={t('نسبة العمولة المحفوظة')} value={selected.commission} numeric onChange={value=>change('commission',value)}/>
      <Field label={t('ترتيب الظهور')} value={selected.position} numeric onChange={value=>change('position',value)}/>
      <Text style={styles.label}>{t('الرصيد الحقيقي من سجل الشحن')} · {selected.stock}</Text>
      <View style={styles.row}>
        <Button disabled={busy} active={!!selected.enabled} onPress={()=>change('enabled',!selected.enabled)}>{t(selected.enabled?'مفعّل':'غير مفعّل')}</Button>
        <Button disabled={busy} onPress={()=>run(()=>save(false))}>{t('حفظ')}</Button>
        {!!selected.revision&&!selected.deleted&&<Button disabled={busy} danger onPress={()=>setConfirm(true)}>{t('حذف')}</Button>}
      </View>
      {confirm&&<View style={styles.row}>
        <Button disabled={busy} danger onPress={()=>run(()=>save(true))}>{t('تأكيد حذف الوكيل مع حفظ سجل الشحن')}</Button>
        <Button onPress={()=>setConfirm(false)}>{t('إلغاء')}</Button>
      </View>}
      {data?.movements.map(entry=><Text key={entry.nonce} style={styles.label}>
        {entry.number} · {entry.diamonds} 💎 · {entry.method||t('تخصيص رصيد')} · {new Date(entry.created*1000).toLocaleString()}
      </Text>)}
    </View>}
  </View>;
}

const existingLinks={
  users:['إدارة الحسابات','شحن الألماس','خصم الألماس'],
  hosts:['الوكالات','مركز المضيف'],
  agents:['وكلاء الشحن','رصيد وكلاء الشحن'],
  reportsInbox:['الإشراف والبلاغات'],
};
const special={rooms:'ownerAdminRooms',reports:'ownerAdminReports',audit:'ownerAdminAudit',reportsInbox:'ownerAdminCaseList'};
function OwnerUsers({request,t}){
  const [query,setQuery]=useState(''),[results,setResults]=useState([]),[user,setUser]=useState(null);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[action,setAction]=useState(null);
  const [reason,setReason]=useState(''),[amount,setAmount]=useState(''),[nonce,setNonce]=useState('');
  const locked=useRef(false);
  const call=(op,data)=>request('/account-number',{...data,op});
  async function run(callback){
    if(locked.current)return;
    locked.current=true;setBusy(true);setError('');
    try{await callback();}catch(e){setError(e.message);}
    finally{locked.current=false;setBusy(false);}
  }
  async function load(target){setUser((await call('ownerAdminUser',{target})).user);}
  function select(value){setAction(value);setReason('');setAmount('');setNonce(createOwnerId());}
  async function execute(){
    const target=user.uid;
    if(action==='ban'||action==='unban')await call('supervisorAccountAction',{
      uid:target,reason,token:nonce,hours:null,action:action==='ban'?'accountFreeze':'accountThaw',
    });
    else if(action==='delete')await call('piOwnerDeleteAccount',{uid:target,number:user.number,confirmNumber:user.number,reason,token:nonce});
    else await call('ownerAdminUserChange',{target,reason,nonce,action,amount:Number(digits(amount)),revision:user.revision});
    setAction(null);
    if(action==='delete'){setUser(null);setResults(rows=>rows.filter(row=>row.uid!==target));}
    else await load(target);
  }
  const labels={credit:'إضافة ماس',debit:'خصم ماس',verify:'توثيق الحساب',unverify:'إلغاء التوثيق',
    ban:'حظر الحساب',unban:'فك الحظر',delete:'حذف الحساب'};
  return <View style={styles.group}>
    <Field label={t('ابحث باسم المستخدم أو رقمه')} value={query} onChange={setQuery}/>
    <Button disabled={!query.trim()||busy} onPress={()=>run(async()=>{setResults((await call('ownerAdminUsers',{query})).users);setUser(null);setAction(null);})}>{t('بحث')}</Button>
    {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {results.map(row=><Button key={row.uid} onPress={()=>run(()=>load(row.uid))} disabled={busy} active={row.uid===user?.uid}>
      {row.name||row.number} · {row.number}{row.verified?' ✓':''}
    </Button>)}
    {user&&<View style={styles.card}>
      <Text style={styles.title}><Text selectable dataSet={{clipiSelectable:'true'}}>{user.name||user.number}</Text>{user.verified?' ✓':''}</Text>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={styles.label}>{user.number} · {user.uid}</Text>
      <Text style={styles.label}>{t('رصيد الماس')} · {user.balance}</Text>
      <View style={styles.row}>{Object.entries(labels).filter(([key])=>
        (key!=='verify'||!user.verified)&&(key!=='unverify'||user.verified)&&
        (key!=='delete'||(user.uid.startsWith('pi:')&&Platform.OS==='web'))).map(([key,label])=>
        <Button key={key} active={key===action} disabled={busy} danger={['delete','ban','debit'].includes(key)} onPress={()=>select(key)}>{t(label)}</Button>)}</View>
      {!!action&&<View style={styles.group}>
        {['credit','debit'].includes(action)&&<Field label={t('عدد الماس')} value={amount} onChange={setAmount} numeric/>}
        <Field label={t('سبب الإجراء')} value={reason} onChange={setReason}/>
        <Button disabled={!reason.trim()||busy} onPress={()=>run(execute)}>{t('تأكيد')} · {t(labels[action])}</Button>
      </View>}
      {!!user.gifts.length&&<Text style={styles.title}>{t('آخر الهدايا')}</Text>}
      {user.gifts.map((gift,i)=><Text key={i} style={styles.label}>{t(gift.direction==='sent'?'مرسلة':'مستلمة')} · {t(gift.gift)} · {gift.cost}</Text>)}
      {!!user.adjustments.length&&<Text style={styles.title}>{t('آخر تعديلات الرصيد')}</Text>}
      {user.adjustments.map(change=><Text key={change.nonce} style={styles.label}>
        {change.delta} · {change.reason} · {change.actor} · {new Date(change.created*1000).toLocaleString()}
      </Text>)}
    </View>}
  </View>;
}

export default function OwnerAdmin({request,t,links,credentials,endpoint,onBack}){
  const [section,setSection]=useState('gifts'),[query,setQuery]=useState(''),[period,setPeriod]=useState('day');
  const [data,setData]=useState(null),[edit,setEdit]=useState(null),[confirmation,setConfirmation]=useState(null);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
  const [allowed,setAllowed]=useState(false);
  const call=(op,body={},signal)=>request('/account-number',{...body,op},signal);
  useEffect(()=>{
    const controller=new AbortController();
    request('/account-number',{op:'ownerAdminAccess'},controller.signal).then(response=>{
      if(!controller.signal.aborted)setAllowed(response.owner===true);
    }).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
    return ()=>controller.abort();
  },[request]);
  useEffect(()=>{
    if(!allowed||(!ownerSections[section]&&!special[section]))return;
    const controller=new AbortController();
    request('/account-number',{op:special[section]??'ownerAdminList',section,period},controller.signal).then(value=>{
      if(!controller.signal.aborted)setData(value);
    }).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
    return ()=>controller.abort();
  },[request,section,period,reload,allowed]);

  function open(value){setSection(value);setData(null);setError('');setQuery('');setEdit(null);setConfirmation(null);}
  function update(){setData(null);setReload(value=>value+1);}
  async function save(item){await call('ownerAdminSave',{...item,section});setEdit(null);update();}
  async function execute(operation){
    if(busy)return;
    setBusy(true);setError('');
    try{await operation();setConfirmation(null);update();}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const title=nav.find(([id])=>id===section)[1];
  const config=ownerSections[section];
  const match=(...values)=>values.some(value=>normalize(value).includes(normalize(query)));
  const rows=data?.items?.filter(item=>match(item.fields.nameAr,item.fields.nameEn,item.id,item.fields.messageAr))??[];
  const actualLinks=links.filter(([name])=>existingLinks[section]?.includes(name));
  function actionRoom(room,action){
    const apply=()=>execute(()=>call('ownerAdminRoom',{id:room.id,revision:room.revision,action}));
    if(['close','remove'].includes(action))setConfirmation({name:room.name||room.id,label:action==='remove'?'تأكيد حذف الغرفة':'تأكيد إغلاق الغرفة',apply});
    else void apply();
  }

  return <View style={styles.page}>
    <Button onPress={onBack}>{t('رجوع للوحة المالك')}</Button>
    {!allowed?<Text accessibilityRole="alert" style={styles.label}>{error||t('جارٍ التحقق من صلاحية المالك')}</Text>:<>
      <View style={styles.row}>{nav.map(([id,label])=><Button key={id} onPress={()=>open(id)} disabled={busy} active={id===section}>{t(label)}</Button>)}</View>
      <Text accessibilityRole="header" style={styles.title}>{t(title)}</Text>
      {section==='agents'&&<OwnerAgents request={request} t={t}/>}
      {section==='users'&&<OwnerUsers request={request} t={t}/>}
      {actualLinks.map(([label,go])=><Button key={label} onPress={go}>{t(label)}</Button>)}
      {(config||special[section])&&<Field label={t('بحث')} value={query} onChange={setQuery}/>}
      {draftSections.has(section)&&<Text style={styles.label}>{t('هذه الإعدادات تُحفظ كمسودات. تفعيلها يحتاج ربطها بالشاشات والعمليات الحالية.')}</Text>}
      {section==='packs'&&<Text style={styles.label}>{t('يمكن تفعيل باقات Pi. تُحفظ باقات الهاتف إلى حين ربط منتج Google Play المعتمد.')}</Text>}
      {section==='settings'&&<Text style={styles.label}>{t('وضع الصيانة ورسالتها يُطبّقان في التطبيق. إعدادات الأرباح والتحويل والرواتب تُحفظ للمراجعة.')}</Text>}
      {section==='notifications'&&<Text style={styles.label}>{t('يُرسل الإشعار المفعّل في الوقت المحدد. اترك المستلم فارغًا للإرسال للجميع.')}</Text>}
      {section==='reports'&&<View style={styles.row}>
        <Button active={period==='day'} onPress={()=>{setPeriod('day');setData(null);}}>{t('اليوم')}</Button>
        <Button active={period==='month'} onPress={()=>{setPeriod('month');setData(null);}}>{t('هذا الشهر')}</Button>
      </View>}
      {(config||special[section])&&data==null&&!error&&<Text style={styles.label}>{t('جاري التحميل')}</Text>}
      {!!error&&<View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <Button disabled={busy} onPress={()=>{setError('');update();}}>{t('إعادة المحاولة')}</Button></View>}
      {config&&!config.singleton&&!edit&&<Button disabled={!data||busy} onPress={()=>setEdit(initialItem(section))}>{t('إضافة')}</Button>}
      {edit&&<Editor key={edit.id} section={section} item={edit} t={t} credentials={credentials} endpoint={endpoint}
        onSave={save} onCancel={()=>setEdit(null)}/>}
      {!edit&&config&&rows.map(item=><View key={item.id} style={styles.card}>
        <Text style={styles.title}>{item.fields.nameAr||item.fields.nameEn||t(title)}</Text>
        <Text style={styles.label}>{t(item.deleted?'محذوف':item.enabled?'مفعّل':'غير مفعّل')} · {t(targets[item.platform])} · {item.position}</Text>
        {item.changedAt&&<Text style={styles.label}>{new Date(item.changedAt).toLocaleString()}</Text>}
        {!item.deleted&&<View style={styles.row}>
          <Button disabled={busy} onPress={()=>setEdit(item)}>{t('تعديل وترتيب')}</Button>
          {!config.singleton&&<Button danger disabled={busy} onPress={()=>setConfirmation({name:item.fields.nameAr,
            label:'تأكيد الحذف',apply:()=>execute(()=>call('ownerAdminSave',{...item,section,remove:true}))})}>{t('حذف')}</Button>}
        </View>}
      </View>)}
      {confirmation&&<Modal transparent visible onRequestClose={()=>!busy&&setConfirmation(null)}><View style={styles.confirmOverlay}><View style={styles.card}><Text accessibilityRole="alert" style={styles.title}>{t(confirmation.label)} · {confirmation.name}</Text>
        <Text style={styles.label}>{t('يبقى سجل العمليات السابقة محفوظًا')}</Text>
        <View style={styles.row}><Button danger onPress={confirmation.apply} disabled={busy}>{t('تأكيد')}</Button>
          <Button onPress={()=>setConfirmation(null)} disabled={busy}>{t('إلغاء')}</Button></View>
      </View></View></Modal>}
      {data?.rooms?.filter(row=>match(row.name,row.id,row.host)).map(room=><View key={room.id} style={styles.card}>
        <Text style={styles.title}>{room.name||room.id}</Text><Text style={styles.label}>{room.id}</Text>
        <View style={styles.row}><Button disabled={busy} onPress={()=>actionRoom(room,room.pinned?'unpin':'pin')}>{t(room.pinned?'إلغاء التثبيت':'تثبيت')}</Button>
          <Button danger disabled={busy} onPress={()=>actionRoom(room,'close')}>{t('إغلاق')}</Button>
          <Button danger disabled={busy} onPress={()=>actionRoom(room,'remove')}>{t('حذف')}</Button></View>
      </View>)}
      {data?.cases?.filter(row=>match(row.id,row.detail,row.kind,row.target)).map(row=><View key={row.id} style={styles.card}>
        <Text style={styles.title}>{row.kind} · {new Date(row.created*1000).toLocaleString()}</Text>
        <Text style={styles.label}>{row.detail}</Text>
        {!!row.target&&<Text selectable dataSet={{clipiSelectable:'true'}} style={styles.label}>{row.target}</Text>}
        <View style={styles.row}>{(row.decision==='pending'?[['accept','قبول البلاغ'],['reject','رفض البلاغ']]:[['archive','حذف البلاغ من اللوحة']])
          .map(([action,label])=><Button key={action} disabled={busy} danger={action==='archive'} onPress={()=>
            setConfirmation({name:row.kind,label,apply:()=>execute(()=>call('ownerAdminCaseDecision',{id:row.id,revision:row.revision,action}))})}
          >{t(label)}</Button>)}</View>
      </View>)}
      {data?.history?.filter(row=>match(row.actor,row.section,row.id,row.operation)).map(row=><View key={row.section+row.id+row.revision} style={styles.card}>
        <Text style={styles.title}>{row.operation} · {t(ownerSections[row.section]?.label??'الغرف')}</Text>
        <Text selectable dataSet={{clipiSelectable:'true'}} style={styles.label}>{row.actor} · {new Date(row.changedAt).toLocaleString()} · {row.id}</Text>
      </View>)}
      {data?.totals&&<Text style={styles.label}>{t('التقارير تحتسب العمليات منذ تفعيل التسجيل على السيرفر.')}</Text>}
      {data?.totals?.filter(row=>match(metricLabels[row.kind])).map(row=><View key={row.kind} style={styles.card}>
        <Text style={styles.title}>{t(metricLabels[row.kind])}</Text>
        <Text style={styles.label}>{row.count} · {row.kind.endsWith('Units')?row.amount/100:row.amount}</Text>
      </View>)}
      {data?.rankings?.filter(row=>match(row.kind,row.item)).map(row=><Text style={styles.label} key={row.kind+row.item}>
        {row.item} · {row.count} · {row.kind.endsWith('Units')?row.amount/100:row.amount}
      </Text>)}
    </>}
  </View>;
}

const styles=StyleSheet.create({
  confirmOverlay:{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:24},
  page:{gap:12,paddingVertical:12},card:{borderWidth:1,borderColor:'#354b66',padding:14,borderRadius:14,backgroundColor:'#14243a',gap:10},
  group:{gap:7},title:{color:'#fff',fontSize:18,fontWeight:'800',textAlign:'auto'},
  label:{color:'#d6e5f6',fontSize:14,textAlign:'auto'},error:{color:'#ffb8bc',fontSize:14},
  row:{flexDirection:'row',flexWrap:'wrap',gap:8},button:{alignSelf:'flex-start',minHeight:44,justifyContent:'center',backgroundColor:'#263e59',paddingHorizontal:13,borderRadius:9},
  active:{backgroundColor:'#006d69'},danger:{backgroundColor:'#8e3442'},disabled:{opacity:0.6},buttonText:{color:'#fff',fontWeight:'700'},
  input:{color:'#14243a',backgroundColor:'#f5faff',borderRadius:8,padding:11,minHeight:45,textAlign:'auto'},
  stage:{height:350,position:'relative',alignItems:'center',justifyContent:'center',backgroundColor:'#050b17'},
  galaxyStage:{height:350,position:'relative',overflow:'hidden'},
  frameStage:{height:245,width:245,alignSelf:'center',position:'relative',alignItems:'center',justifyContent:'center',backgroundColor:'#152947'},
  portrait:{width:120,height:120,borderRadius:60},avatar:{fontSize:72},previewClose:{position:'absolute',top:6,right:6,zIndex:8},
});

import {ui as localizeRaw} from './interface-language.mjs';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Image,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {ui,uiError,interfaceLocale} from './interface-language.mjs';
import {theme} from './ClipiTheme';

const labels={restore:'إعادة إظهار المحتوى',uphold:'تثبيت الإخفاء',assign:'تعيين مشرف',revoke:'سحب الإشراف',reply:'رد الإدارة',hide:'إخفاء المحتوى',limitLive:'تقييد بدء البث',limitComment:'تقييد التعليق',mute:'كتم',eject:'طرد'};
function Button({label,press,disabled=false}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={press} style={[s.button,disabled&&{opacity:.45}]}><Text style={s.action}>{ui(label)}</Text></TouchableOpacity>;
}
function Field({label,...props}){
  return <TextInput accessibilityLabel={ui(label)} placeholder={ui(label)} placeholderTextColor={theme.secondary} style={s.field} {...props}/>;
}
function Person({p}){
  return <View style={s.row}>{p.avatar?.startsWith('data:image/')?<Image source={{uri:p.avatar}} style={s.photo}/>:<Text>{p.avatar||'👤'}</Text>}
    <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{[p.name,p.number].filter(Boolean).join(' · ')||ui('مستخدم كليبي')}</Text></View>;
}
export function useSupervisorAccess(uid,page,request){
  const [status,setStatus]=useState(null),[tryAgain,retry]=useState(0);
  useEffect(()=>{
    let active=true,seq=0;
    if(!uid){setStatus(null);return}
    function refresh(){
      const key=++seq;
      request('supervisorAccess').then(data=>{if(active&&key===seq)setStatus({uid,...data})}).catch(()=>{if(active&&key===seq)setStatus({uid,failed:true})});
    }
    refresh();
    const timer=['profile','accountSettings','supervisors'].includes(page)?setInterval(refresh,30000):null;
    const listener=AppState.addEventListener('change',state=>{if(state==='active')refresh()});
    return ()=>{active=false;clearInterval(timer);listener.remove()};
  },[uid,page,request,tryAgain]);
  return {access:status?.uid===uid?status:null,retry:()=>retry(i=>i+1)};
}
function useAction(){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),lock=useRef(false);
  async function run(fn){
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try{await fn()}catch(e){setError(uiError(e))}finally{lock.current=false;setBusy(false)}
  }
  return {busy,error,run};
}
function useToken(newId){
  const last=useRef(null);
  return {get(fields){const key=JSON.stringify(fields);if(last.current?.key!==key)last.current={key,value:newId()};return last.current.value},clear(){last.current=null}};
}
function Notice({children}){return children?<Text accessibilityLiveRegion="polite" style={s.text}>{children}</Text>:null}
function CaseCard({item,request,newId,reload,preview}){
  const [reason,setReason]=useState(''),[hours,setHours]=useState(1);
  const {busy,error,run}=useAction(),token=useToken(newId);
  function decide(action){run(async()=>{
    const fields={id:item.id,action,reason:reason.trim(),hours};
    await request('supervisorDecision',{...fields,token:token.get(fields)});
    token.clear();setReason('');await reload();
  })}
  return <View style={s.card}><Text style={s.heading}>{ui(({video:'فيديو',comment:'تعليق',message:'رسالة',room:'غرفة',participant:'مشارك'})[item.kind])}</Text>
    <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{item.detail}</Text>{!!item.excerpt&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{item.excerpt}</Text>}
    {item.media?.startsWith('data:image/')&&<Image resizeMode="contain" source={{uri:item.media}} style={{width:'100%',height:150}}/>}
    {item.kind==='video'&&item.clip&&!item.hidden&&preview?.(item.clip)}
    {!!item.reply&&<Text style={s.text}>{ui('رد الإدارة')} · {item.reply}</Text>}
    <Field label={localizeRaw("سبب الإجراء أو نص الرد")} value={reason} onChangeText={setReason} maxLength={800} multiline/>
    {!item.reply&&<Button label={localizeRaw("إرسال الرد")} disabled={busy||!reason.trim()} press={()=>decide('reply')}/>}
    {item.clip&&!item.hidden&&<Button label={localizeRaw("إخفاء المحتوى وإحالته للمالك")} disabled={busy||!reason.trim()} press={()=>decide('hide')}/>}
    {!!item.hidden&&<Text style={s.text}>{ui('بانتظار مراجعة المالك')}</Text>}
    {!!item.target&&<><Text style={s.text}>{ui('مدة التقييد بالساعات')}</Text><View style={s.row}>{[1,6,24].map(n=><Button key={n} label={(hours===n?'✓ ':'')+String(n)} press={()=>setHours(n)}/>)}</View>
      {['limitComment','limitLive'].map(a=><Button key={a} label={labels[a]} disabled={busy||!reason.trim()} press={()=>decide(a)}/>)}</>}
    <Notice>{error}</Notice></View>;
}
export function Supervisors({manage,request,newId,preview}){
  const [number,setNumber]=useState(''),[person,setPerson]=useState(null),[notice,setNotice]=useState('');
  const [roster,setRoster]=useState(null),[cases,setCases]=useState(null);
  const {busy,error,run}=useAction(),token=useToken(newId);
  const refresh=useCallback(async()=>{
    if(manage)setRoster(await request('supervisorRoster'));
    else setCases((await request('supervisorQueue')).cases);
  },[manage,request]);
  useEffect(()=>{void run(refresh)},[refresh]);
  function lookup(){run(async()=>{setNotice('');setPerson(null);setPerson(await request('supervisorLookup',{number}))})}
  function setRole(){run(async()=>{
    const fields={uid:person.uid,number:person.number,enabled:!person.assigned};
    await request('supervisorSet',{...fields,token:token.get(fields)});token.clear();
    setPerson(null);setNumber('');setNotice(ui(fields.enabled?'تم تعيين المشرف':'تم سحب صلاحية المشرف'));await refresh();
  })}
  return <View style={s.body}>{manage&&<>
    <Field label={localizeRaw("رقم حساب كليبي")} value={number} editable={!busy} keyboardType="number-pad" maxLength={15}
      onChangeText={v=>{setNumber(v.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)));setPerson(null);setNotice('')}}/>
    <Button label={localizeRaw("بحث عن الحساب")} disabled={busy||!/^\d{1,15}$/.test(number)} press={lookup}/>
    {person&&<View style={s.card}><Person p={person}/>{person.owner?<Text>{ui('هذا الحساب مالك التطبيق')}</Text>:
      <Button label={person.assigned?localizeRaw('تأكيد سحب الإشراف'):localizeRaw('تأكيد تعيين المشرف')} disabled={busy} press={setRole}/>}</View>}
    <Notice>{notice}</Notice>
    <Text style={s.heading}>{ui('مشرفو التطبيق')}</Text>{roster?.people.length===0&&<Text style={s.text}>{ui('لا يوجد مشرفون معيّنون')}</Text>}
    {roster?.people.map(p=><View key={p.uid} style={s.card}><Person p={p}/><Button label={localizeRaw("سحب الإشراف")} disabled={busy} press={()=>{setPerson({...p,assigned:true});setNumber(p.number);setNotice('')}}/></View>)}
    {roster?.pending?.map(c=><View key={c.id} style={s.card}><Text style={s.heading}>{ui('بانتظار مراجعة المالك')}</Text>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{c.excerpt||c.detail}</Text><Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{c.reason}</Text>
      {['restore','uphold'].map(action=><Button key={action} label={labels[action]} disabled={busy} press={()=>run(async()=>{
        const fields={id:c.id,action};await request('supervisorResolve',{...fields,token:token.get(fields)});token.clear();await refresh();
      })}/>)}</View>)}
    <Text style={s.heading}>{ui('سجل قرارات الإشراف')}</Text>
    {roster?.events.map(e=><View key={e.id} style={s.card}><Text style={s.heading}>{ui(labels[e.action])}</Text>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{ui('بواسطة')} {e.actorName||e.actorNumber||e.actor} · {ui('الحساب المعني')} {e.targetName||e.targetNumber||e.target}</Text>
      <Text style={s.text}>{new Date(e.created*1000).toLocaleString(interfaceLocale())}{e.expires?' · '+ui('ينتهي')+' '+new Date(e.expires*1000).toLocaleString(interfaceLocale()):''}</Text>
      {!!e.reason&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{e.reason}</Text>}</View>)}
    {roster?.next&&<Button label={localizeRaw("تحميل المزيد")} disabled={busy} press={()=>run(async()=>{const more=await request('supervisorRoster',{before:roster.next});setRoster({...more,events:[...roster.events,...more.events]})})}/>}
  </>}
    {!manage&&cases?.length===0&&<Text style={s.text}>{ui('لا توجد بلاغات إساءة مفتوحة')}</Text>}
    {!manage&&cases?.map(c=><CaseCard key={c.id} item={c} request={request} newId={newId} preview={preview} reload={refresh}/>)}
    <Notice>{error}</Notice><Button label={localizeRaw("تحديث")} disabled={busy} press={()=>run(refresh)}/>
  </View>;
}
export function LiveSupervision({uid,request,newId}){
  const [action,choose]=useState(''),[reason,setReason]=useState(''),[notice,setNotice]=useState('');
  const {busy,error,run}=useAction(),token=useToken(newId);
  if(!action)return <View><Button label={localizeRaw("إجراء إشرافي")} press={()=>{choose('mute');setNotice('')}}/><Notice>{notice}</Notice></View>;
  return <View style={s.card}><View style={s.row}>{['mute','eject'].map(a=><Button key={a} label={(a===action?'✓ ':'')+ui(labels[a])} press={()=>choose(a)}/>)}</View>
    <Field label={localizeRaw("سبب الإجراء")} value={reason} onChangeText={setReason} maxLength={400}/>
    <Button label={localizeRaw("تأكيد")} disabled={busy||!reason.trim()} press={()=>run(async()=>{const fields={uid,action,reason:reason.trim()};await request('supervisorLive',{...fields,token:token.get(fields)});token.clear();setReason('');choose('');setNotice(ui('تم تسجيل الإجراء'))})}/>
    <Button label={localizeRaw("إلغاء")} disabled={busy} press={()=>choose('')}/><Notice>{error}</Notice></View>;
}
const s=StyleSheet.create({body:{width:'100%',gap:10},card:{backgroundColor:theme.paper,padding:12,borderRadius:12,gap:8,borderColor:theme.line,borderWidth:1},
  photo:{width:42,height:42,borderRadius:21},text:{color:theme.ink,fontSize:15},heading:{color:theme.ink,fontWeight:'700',fontSize:17},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},button:{alignSelf:'flex-start',padding:10,minHeight:42,justifyContent:'center',backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line,borderRadius:9},
  action:{color:theme.accent,fontWeight:'700'},field:{padding:10,color:theme.ink,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line,borderRadius:9}});

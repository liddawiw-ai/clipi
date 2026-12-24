import {uiError,ui as appText} from './interface-language.mjs';
import {Alert} from './services';
import {theme} from './ClipiTheme';
import React,{useEffect,useRef,useState} from 'react';
import {ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';

export const caseLabels={'withdrawal-review':'مراجعة سحب الأرباح',help:'طلب مساعدة',comment:'إبلاغ عن تعليق',video:'إبلاغ عن الفيديو',room:'بلاغ عن البث',participant:'بلاغ عن مشارك',message:'بلاغ عن رسالة',purchase:'مشكلة في عملية شراء',deletion:'طلب حذف الحساب'};
  function formatComment(value){
    try{const row=JSON.parse(value);return (row.body||appText('صورة التعليق'))+' · #'+row.id+' · '+row.clip}
    catch{return value}
  }
export function HelpCenter({request,newId,lang='ar',initialKind=null,initialSubject='',reportedComment=null,onBack}){
 const t=appText;
 const [replies,setReplies]=useState({});
 const [kind,choose]=useState(initialKind),[subject,setSubject]=useState(initialSubject),[detail,setDetail]=useState('');
 const [data,setData]=useState(null),[queue,setQueue]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [actions,setActions]=useState([]),[ownerAccess,setOwnerAccess]=useState(false);
 const pending=useRef(false),alive=useRef(true),attempt=useRef(null),revision=useRef(0);
 async function refresh(staff=false){
   const ticket=++revision.current;
   try{
     const result=await request(staff?'caseQueue':'caseList');
     if(!alive.current||ticket!==revision.current)return;
     if(staff){setQueue(result.cases);setActions(result.actions||[]);setOwnerAccess(!!result.ownerAccess)}else{setData(result);setQueue(null)}
   }catch(error){if(alive.current)setMessage(uiError(error))}
 }
 useEffect(()=>{alive.current=true;void refresh();return()=>{alive.current=false}},[]);
 async function submit(){
   if(pending.current||!kind)return;
   pending.current=true;setBusy(true);setMessage('');
   const key=JSON.stringify([kind,subject,detail]);
   if(attempt.current?.key!==key)attempt.current={key,id:newId()};
   try{
     const r=await request('caseCreate',{kind,id:attempt.current.id,subject:subject.trim(),detail:detail.trim(),...(kind==='comment'?{commentId:reportedComment?.id}:{})});
     if(!alive.current)return;
     choose(null);setSubject('');setDetail('');attempt.current=null;
     setMessage(t('رقم الطلب')+' · '+r.id);await refresh();
   }catch(error){if(alive.current)setMessage(uiError(error))}
   finally{pending.current=false;if(alive.current)setBusy(false)}
 }
 function decision(item,action,lift=false){
   const label=lift?(action==='hide'?'إعادة إظهار المحتوى':'رفع إيقاف الحساب'):(action==='hide'?'إخفاء المحتوى':'إيقاف الحساب');
   const perform=async()=>{
     if(pending.current)return;
     pending.current=true;setBusy(true);setMessage('');
     try{await request(lift?'caseLift':'caseDecision',{id:item.id||item.case_id,action});await refresh(true)}
     catch(e){if(alive.current){setMessage(uiError(e));await refresh(true)}}
     finally{pending.current=false;if(alive.current)setBusy(false)}
   };
   Alert.alert(t(label),t('الحساب المعني')+' · '+item.target,[{text:t('إلغاء'),style:'cancel'},{text:t(label),onPress:perform}]);
 }
 function button(label,press,disabled=false){
   return <TouchableOpacity accessibilityRole="button" disabled={disabled} style={[s.button,disabled&&{opacity:.5}]} onPress={press}><Text style={s.action}>{t(label)}</Text></TouchableOpacity>;
 }
 return <ScrollView style={s.page} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
   <View style={s.row}><Text accessibilityRole="header" style={s.title}>{t('دعم كليبي')}</Text>{button(appText('رجوع'),onBack)}</View>
   <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>Liddawiw@gmail.com</Text>
   {kind?<View style={s.card}><Text style={s.title}>{t(caseLabels[kind])}</Text>
     {kind==='deletion'?<Text style={s.text}>{t('سيُرسل طلب حذف حسابك وبياناته المرتبطة إلى فريق كليبي للمراجعة.')}</Text>:<>
       {kind==='purchase'&&<Text style={s.text}>{t('لا ترسل كلمة مرور أو معلومات البطاقة.')}</Text>}
       {kind==='purchase'&&<TextInput style={s.input} accessibilityLabel={t('رقم إيصال العملية')} placeholder={t('رقم إيصال العملية')} value={subject} onChangeText={setSubject} maxLength={128}/>}
       {(kind==='comment'||kind==='video')&&<>
         {kind==='comment'&&<Text style={s.text} numberOfLines={3}>{reportedComment?.body||t('صورة التعليق')}</Text>}
         <View style={s.row}>{['إساءة أو تهديد','سلامة طفل','محتوى غير مناسب'].map(reason=><TouchableOpacity key={reason} accessibilityRole="button" accessibilityState={{selected:detail===t(reason)}} style={s.button} onPress={()=>setDetail(t(reason))}><Text style={s.action}>{detail===t(reason)?'✓ ':''}{t(reason)}</Text></TouchableOpacity>)}</View>
       </>}
       <TextInput style={s.input} accessibilityLabel={t('تفاصيل المشكلة')} placeholder={t('تفاصيل المشكلة')} multiline maxLength={400} value={detail} onChangeText={setDetail}/>
     </>}
     {button(kind==='deletion'?appText('تأكيد طلب الحذف'):appText('إرسال الطلب'),submit,busy||(kind!=='deletion'&&!detail.trim()))}
     {button(appText('إلغاء'),()=>choose(null),busy)}
   </View>:<View style={s.row}>{button(appText('مشكلة في عملية شراء'),()=>choose('purchase'))}{button(appText('طلب حذف الحساب'),()=>choose('deletion'))}</View>}
   {!!message&&<Text selectable dataSet={{clipiSelectable:'true'}} accessibilityLiveRegion="polite" style={s.text}>{appText(message)}</Text>}
   <View style={s.row}><Text style={s.title}>{t(queue?'طلبات بانتظار المراجعة':'صندوق الوارد وطلباتي')}</Text>
     {button(appText('تحديث'),()=>refresh(queue!==null))}
     {data?.staff&&button(queue?appText('طلباتي'):appText('طلبات بانتظار المراجعة'),()=>refresh(queue===null))}
   </View>
   {(queue||data?.cases)?.map(item=><View key={item.id} style={s.card}>
     <Text style={s.text}>{t(caseLabels[item.kind])} · {t(item.reply?'رد الإدارة':item.state==='open'?'جديد':item.state==='reviewed'?'تمت المراجعة':'تمت المعالجة')}</Text>
     <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{t('رقم الطلب')} · {item.id}</Text>
     {!queue&&item.question&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{item.question}</Text>}
     {!!item.reply&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{t('رد الإدارة')} · {item.reply}</Text>}
     {queue&&<><Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{t('مقدّم الطلب')} · {item.uid}</Text>
       {!!item.subject&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{item.kind==='comment'?formatComment(item.subject):item.subject}</Text>}{!!item.detail&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{item.detail}</Text>}
       {ownerAccess&&item.target&&<View style={{gap:6}}>
         <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{t('الحساب المعني')} · {item.target}</Text>
         {!!item.excerpt&&<Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{item.excerpt}</Text>}
         {item.media?.startsWith('data:image/jpeg;base64,')&&<img alt={t('صورة التعليق')} src={item.media} style={{maxWidth:'100%',maxHeight:240,objectFit:'contain'}}/>}
         {item.media&&['heart','spark','clap'].includes(item.media)&&<Text>{({heart:'❤️',spark:'✨',clap:'👏'})[item.media]}</Text>}
         {item.kind==='video'&&item.clip&&!item.decidedHide&&<video src={'/shorts/media/'+encodeURIComponent(item.clip)} controls preload="none" playsInline style={{width:'100%',maxHeight:260}}/>}
         {!item.decidedSuspend&&button('إيقاف الحساب',()=>decision(item,'suspend'),busy)}
         {item.clip&&!item.decidedHide&&button('إخفاء المحتوى',()=>decision(item,'hide'),busy)}
       </View>}
       {['help','withdrawal-review'].includes(item.kind)&&<>
         <TextInput style={s.input} multiline maxLength={800} value={replies[item.id]||''} accessibilityLabel={t('رد الإدارة')} placeholder={t('رد الإدارة')} onChangeText={value=>setReplies(old=>({...old,[item.id]:value}))}/>
         {button(t('إرسال الرد'),async()=>{if(pending.current)return;pending.current=true;setBusy(true);
           try{await request('caseReply',{id:item.id,body:replies[item.id]});await refresh(true)}
           catch(e){setMessage(uiError(e))}finally{pending.current=false;setBusy(false)}},busy||!replies[item.id]?.trim())}
       </>}
       {!['help','deletion','withdrawal-review'].includes(item.kind)&&button(appText('تأكيد المراجعة'),async()=>{try{await request('caseReviewed',{id:item.id});await refresh(true)}catch(e){setMessage(uiError(e))}})}
     </>}
   </View>)}
   {queue&&ownerAccess&&actions.length>0&&<><Text style={s.title}>{t('إجراءات الإشراف السارية')}</Text>
      {actions.map(a=><View key={a.case_id+a.action} style={s.card}><Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{t('الحساب المعني')} · {a.target}</Text>
        <Text selectable dataSet={{clipiSelectable:'true'}} style={s.text}>{t('رقم الطلب')} · {a.case_id}</Text>
        {a.action==='suspend'&&!a.sessions_synced&&button('إعادة محاولة إنهاء الجلسات',()=>decision(a,'suspend'),busy)}
        {button(a.action==='hide'?'إعادة إظهار المحتوى':'رفع إيقاف الحساب',()=>decision(a,a.action,true),busy)}</View>)}
   </>}
   {(queue||data?.cases)?.length===0&&<Text style={s.text}>{t('لا توجد طلبات')}</Text>}
 </ScrollView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:theme.canvas},body:{padding:18,paddingTop:46,gap:12},row:{flexDirection:'row',flexWrap:'wrap',gap:10,alignItems:'center',justifyContent:'space-between'},title:{color:theme.ink,fontWeight:'800',fontSize:19},text:{color:theme.ink,fontSize:15,lineHeight:22},card:{backgroundColor:theme.paper,borderRadius:18,padding:12,gap:8,borderWidth:1,borderColor:theme.line},input:{backgroundColor:theme.paper,color:theme.ink,borderRadius:8,padding:10,borderColor:theme.line,borderWidth:1},button:{alignSelf:'flex-start',backgroundColor:'transparent',borderRadius:0,paddingHorizontal:13,paddingVertical:9,borderBottomWidth:1,borderBottomColor:theme.line},action:{color:theme.accent,fontWeight:'700'}});

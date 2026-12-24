import React,{useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Alert} from './services';
import {HubRows} from './ClipiHub';
import {ProfileTabs} from './ProfileTabs';
import {theme} from './ClipiTheme';
import {interfaceLocale,ui as t,uiError} from './interface-language.mjs';

export default function ProfileMoments({uid,owner,request,openClips,openUpload,initialTab}){
  const [tab,setTab]=useState(initialTab??(owner?'mine':'feed')),[draft,setDraft]=useState('');
  const [rows,setRows]=useState([]),[before,setBefore]=useState(null);
  const [revision,reload]=useState(0),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[issue,setIssue]=useState('');
  const view=useRef({}),nonce=useRef(null),writing=useRef(false);
  const filter={owner:tab==='mine'?owner??uid:undefined,following:tab==='following'};
  useEffect(()=>{
    const controller=new AbortController();
    view.current=controller;
    setLoading(true);setRows([]);setBefore(null);setIssue('');
    request('/account-number',{op:'piProfileCommunity',action:'moments',...filter},controller.signal).then(result=>{
      if(!controller.signal.aborted){setRows(result.rows);setBefore(result.next);}
    }).catch(error=>{if(!controller.signal.aborted)setIssue(uiError(error));})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[request,owner,uid,tab,revision]);
  async function change(action,fields){
    if(writing.current)return;
    writing.current=true;setBusy(true);setIssue('');
    const controller=view.current;
    try{
      const result=await request('/account-number',{op:'piProfileCommunity',action,...fields,...(action==='moments'?filter:{})},controller.signal);
      if(controller!==view.current||controller.signal.aborted)return;
      if(action==='moments'){setRows(current=>[...current,...result.rows]);setBefore(result.next);}
      else{
        if(action==='momentPost'){nonce.current=null;setDraft('');}
        if(action==='momentReport')Alert.alert(t('تم إرسال البلاغ'));
        if(action==='momentDelete')setRows(current=>current.filter(item=>item.id!==fields.id));
        if(action==='momentLike')setRows(current=>current.map(item=>item.id===fields.id&&Boolean(item.liked)!==fields.on
          ?{...item,liked:fields.on,likes:item.likes+(fields.on?1:-1)}:item));
        if(action==='momentPost')reload(value=>value+1);
      }
    }catch(error){if(view.current===controller&&!controller.signal.aborted)setIssue(uiError(error));}
    finally{writing.current=false;if(!controller.signal.aborted)setBusy(false);}
  }
  const buttons=(items)=><HubRows items={items.map(([label,onPress])=>({label:t(label),onPress:busy?undefined:onPress,disabled:busy}))}/>;
  return <View style={s.wrap}>
    {!owner&&<ProfileTabs tabs={[[ 'feed','لحظات المجتمع'],['following','أتابعهم'],['mine','لحظاتي']]} value={tab} onChange={setTab}/>}
    {(!owner||owner===uid)&&<View style={s.card}>
      <TextInput accessibilityLabel={t('اكتب لحظة')} placeholder={t('اكتب لحظة')} placeholderTextColor={theme.secondary}
        value={draft} onChangeText={value=>{nonce.current=null;setDraft(value);}} editable={!busy} maxLength={500} multiline style={s.input}/>
      <Pressable accessibilityRole="button" disabled={busy||!draft.trim()} style={[s.post,(busy||!draft.trim())&&{opacity:.55}]}
        onPress={()=>{nonce.current??=crypto.randomUUID();void change('momentPost',{body:draft,nonce:nonce.current});}}>
        <Text style={s.postLabel}>{t('نشر اللحظة')}</Text>
      </Pressable>
      {buttons([['رفع صورة أو فيديو',openUpload]])}
    </View>}
    {buttons([['المقاطع المنشورة',openClips]])}
    {loading&&<Text style={s.copy}>{t('جارٍ التحميل…')}</Text>}
    {!!issue&&<><Text accessibilityRole="alert" style={s.copy}>{issue}</Text>{buttons([['إعادة المحاولة',()=>reload(value=>value+1)]])}</>}
    {!loading&&!rows.length&&!issue&&<Text style={s.copy}>{t('لا توجد لحظات منشورة بعد')}</Text>}
    {rows.map(item=><View style={s.card} key={item.id}>
      <Text selectable={!!item.name} dataSet={item.name?{clipiSelectable:'true'}:undefined} style={s.name}>{item.name||t('مستخدم كليبي')}</Text>
      <Text style={s.copy}>{new Date(item.created*1000).toLocaleString(interfaceLocale())}</Text>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={s.body}>{item.body}</Text>
      {buttons([
        [(item.liked?'إلغاء الإعجاب':'إعجاب')+' · '+item.likes,()=>change('momentLike',{id:item.id,on:!item.liked})],
        ...(item.uid===uid?[['حذف اللحظة',()=>Alert.alert(t('حذف اللحظة'),t('هل تريد حذف هذه اللحظة؟'),[
          {text:t('إلغاء'),style:'cancel'},{text:t('حذف'),style:'destructive',onPress:()=>change('momentDelete',{id:item.id})},
        ])]]:[['الإبلاغ عن اللحظة',()=>change('momentReport',{id:item.id,nonce:crypto.randomUUID()})]]),
      ])}
    </View>)}
    {before!==null&&buttons([['عرض المزيد',()=>change('moments',{before})]])}
  </View>;
}
const s=StyleSheet.create({
  wrap:{padding:14,gap:12},card:{borderRadius:16,padding:12,gap:6,borderColor:theme.line,borderWidth:1,backgroundColor:theme.paper},
  body:{color:theme.ink,fontSize:17,lineHeight:25,textAlign:'auto'},copy:{color:theme.secondary,textAlign:'auto'},
  name:{color:theme.ink,fontWeight:'800',textAlign:'auto'},
  input:{minHeight:72,textAlignVertical:'top',color:theme.ink,padding:8},
  post:{minHeight:44,backgroundColor:theme.accent,borderRadius:10,alignItems:'center',justifyContent:'center'},
  postLabel:{color:theme.paper,fontWeight:'700'},
});

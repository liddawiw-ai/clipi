import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {arrangeGifts} from '../owner-layout.mjs';
import {theme} from './ClipiTheme';
import {giftFileMime,pickGiftFile,uploadGiftFile} from './gift-file';

const Catalog=createContext(null);
const emptyGifts=[];
const categories=['هدايا صغيرة','فاخر'];

export function GiftCatalogProvider({auth,endpoint,request,userId,owner,children}){
  const value=useMemo(()=>({auth,endpoint,request,userId,owner}),[auth,endpoint,request,userId,owner]);
  return <Catalog.Provider value={value}>{children}</Catalog.Provider>;
}

export function useGiftCatalog(baseGifts=emptyGifts){
  const {request,userId,owner}=useContext(Catalog)??{};
  const [catalog,setCatalog]=useState(null);
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>setRevision(value=>value+1),[]);
  useEffect(()=>{
    if(!userId||!request){setCatalog(null);return;}
    const controller=new AbortController();
    let previous='',pending=false;
    function load(){
      if(pending)return;
      pending=true;
      request('/account-number',{op:'customGiftList'},controller.signal).then(data=>{
        if(controller.signal.aborted||!Array.isArray(data?.gifts))return;
        const snapshot=JSON.stringify(data);
        if(previous!==snapshot){previous=snapshot;setCatalog(data);}
      }).catch(()=>{}).finally(()=>{pending=false;});
    }
    load();
    const timer=setInterval(load,6000);
    return ()=>{clearInterval(timer);controller.abort();};
  },[request,userId,revision]);
  const gifts=useMemo(()=>arrangeGifts(catalog?.gifts.length?[...catalog.gifts,...baseGifts]:baseGifts,catalog?.layouts),[catalog,baseGifts]);
  return {gifts,owner,refresh};
}

export function useProfileLayout(){
  const {request,userId}=useContext(Catalog)??{};
  const [layouts,setLayouts]=useState({});
  useEffect(()=>{
    if(!request||!userId)return;
    const controller=new AbortController();
    request('/account-number',{op:'profileLayout'},controller.signal).then(result=>{
      if(!controller.signal.aborted)setLayouts(result.layouts??{});
    }).catch(()=>{});
    return ()=>controller.abort();
  },[request,userId]);
  return layouts;
}

export function GiftCatalogPanel({baseGifts,translate,children}){
  const {gifts,owner,refresh}=useGiftCatalog(baseGifts);
  const [editing,setEditing]=useState(false);
  if(editing==='edit'&&owner)return <OwnerGiftEditor translate={translate} onCancel={()=>setEditing(false)} onSaved={()=>{refresh();setEditing(false)}}/>;
  return editing&&owner?<OwnerGiftForm translate={translate} onCancel={()=>setEditing(false)}
    onCreated={()=>{refresh();setEditing(false);}}/>:<>
    {owner&&<View style={s.row}><GiftCreateButton translate={translate} onPress={()=>setEditing(true)}/><GiftEditButton translate={translate} onPress={()=>setEditing('edit')}/></View>}
    {children(gifts)}
  </>;
}

export function GiftCreateButton({translate,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={s.button}>
    <Text style={s.buttonText}>＋ {translate('إضافة هدية جديدة')}</Text>
  </TouchableOpacity>;
}

export function GiftEditButton({translate,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,disabled&&s.disabled]}>
    <Text style={s.buttonText}>✎ {translate('تعديل الهدية')}</Text>
  </TouchableOpacity>;
}

// This editor is for existing uploaded legacy gifts (including hidden gifts).
// It previews and replaces only the Pi media, without rewriting price, identity or visibility.
export function OwnerGiftEditor({translate:t,initialGift,onSaved,onCancel}){
  const context=useContext(Catalog);
  const [gifts,setGifts]=useState([]),[gift,setGift]=useState(initialGift??null);
  const [query,setQuery]=useState(''),[loading,setLoading]=useState(!initialGift);
  const [file,setFile]=useState(null),[uri,setUri]=useState(''),[preview,setPreview]=useState(!!initialGift);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false};},[]);
  useEffect(()=>{
    if(!context?.owner||initialGift)return;
    const controller=new AbortController();
    setLoading(true);setError('');
    context.request('/account-number',{op:'ownerGiftCatalog'},controller.signal).then(result=>{
      if(!controller.signal.aborted)setGifts((result.gifts??[]).filter(item=>item.editable&&item.previewPath));
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[context,initialGift]);
  useEffect(()=>{
    if(!file){setUri('');return;}
    const url=URL.createObjectURL(file);setUri(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  if(!context?.owner)return null;
  const choose=async()=>{
    try{
      const next=await pickGiftFile();
      if(!next||!alive.current)return;
      if(next.size>12*1024*1024)throw Error(t('حجم ملف الهدية يجب ألا يتجاوز 12 ميغابايت'));
      if(!['video/mp4','video/webm','image/jpeg','image/png','image/webp'].includes(giftFileMime(next)))throw Error(t('اختر صورة أو فيديو'));
      setFile(next);setError('');
    }catch(e){setError(e.message);}
  };
  async function submit(){
    if(!gift||!file||lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{
      const user=context.auth().currentUser;
      if(user?.uid!==context.userId)throw Error(t('انتهت جلسة الدخول'));
      const token=await user.getIdToken();
      if(context.auth().currentUser?.uid!==user.uid)throw Error(t('انتهت جلسة الدخول'));
      await uploadGiftFile(context.endpoint,new URLSearchParams({replace:gift.id,revision:String(gift.piRevision)}).toString(),token,file);
      if(alive.current&&context.auth().currentUser?.uid===user.uid)onSaved();
    }catch(e){if(alive.current)setError(t(e.message));}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  const button=(label,onPress,disabled=false)=><TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled} style={[s.button,disabled&&s.disabled]}><Text style={s.buttonText}>{label}</Text></TouchableOpacity>;
  const shown=gifts.filter(item=>item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const source=gift&&context.endpoint+gift.previewPath;
  const media=(url,mime,label)=>mime.startsWith('video/')?<video key={url} src={url} controls playsInline preload="metadata" aria-label={label} style={{display:'block',width:'100%',maxHeight:220,objectFit:'contain',background:'#060c16',borderRadius:9}} onError={()=>setError(t('تعذّر تشغيل الفيديو'))}/>:<img src={url} alt={label} style={{display:'block',width:'100%',maxHeight:180,objectFit:'contain',borderRadius:9}}/>;
  return <ScrollView style={s.form} contentContainerStyle={s.formContent} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={s.title}>{t('تعديل الهدية')} · Pi Browser</Text>
    {!gift?<><TextInput accessibilityLabel={t('بحث')} placeholder={t('بحث')} style={s.input} value={query} onChangeText={setQuery}/>
      {loading&&<Text style={s.label}>{t('جاري التحميل')}</Text>}
      {!loading&&!shown.length&&!error&&<Text style={s.label}>{t('لا توجد هدايا')}</Text>}
      {shown.map(item=><TouchableOpacity key={item.id} accessibilityRole="button" onPress={()=>{setGift(item);setFile(null);setPreview(true);setError('')}} style={s.button}>
        <Text style={s.buttonText}>{item.name} · {item.piPrice} 💎 {item.piHidden?'· '+t('مخفية'):''}</Text>
      </TouchableOpacity>)}</>:<>
      <Text selectable style={s.title}>{gift.name}</Text>
      <Text style={s.label}>{t('السعر على باي')} · {gift.piPrice} 💎</Text>
      <Text style={s.label}>{t('الملف الحالي')}</Text>
      {button(t(preview?'إغلاق المعاينة':'معاينة قبل الحفظ'),()=>setPreview(value=>!value),busy)}
      {preview&&source&&media(source,gift.mime,t('الملف الحالي'))}
      {button(t('اختيار ملف بديل'),choose,busy)}
      {file&&uri&&<><Text style={s.label}>{file.name}</Text>{media(uri,giftFileMime(file),t('معاينة قبل الحفظ'))}{button(t('إزالة الملف'),()=>setFile(null),busy)}</>}
      <Text style={s.label}>JPEG · PNG · WebP · MP4 · WebM · 12 MB · {t('الفيديو حتى 20 ثانية')}</Text>
      <Text style={s.label}>{t('سيتم تغيير ملف الهدية في Pi Browser فقط، دون تغيير السعر أو الاسم.')}</Text>
      {button(t(busy?'جارٍ حفظ الهدية…':'حفظ الهدية'),submit,busy||!file)}
      {!initialGift&&button(t('رجوع'),()=>{setGift(null);setFile(null);setPreview(false);setError('')},busy)}
    </>}
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {button(t('إلغاء'),onCancel,busy)}
  </ScrollView>;
}

export function OwnerGiftForm({translate:t,onCreated,onCancel}){
  const context=useContext(Catalog);
  const [name,setName]=useState('');
  const [category,setCategory]=useState(categories[0]);
  const [pi,setPi]=useState('');
  const [phone,setPhone]=useState('');
  const [file,setFile]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const sending=useRef(false);
  if(!context?.owner)return null;
  const validPrice=price=>price===''||(/^\d{1,7}$/.test(price)&&+price>=1&&+price<=1000000);
  const valid=!!(file&&name.trim()&&(pi||phone)&&validPrice(pi)&&validPrice(phone));
  async function pick(){
    try{
      const item=await pickGiftFile();
      if(!item)return;
      if(item.size>12*1024*1024){setError(t('حجم ملف الهدية يجب ألا يتجاوز 12 ميغابايت'));return;}
      setFile(item);setError('');
    }catch(error){setError(t(error.message));}
  }
  async function submit(){
    if(!valid||sending.current)return;
    if(giftFileMime(file)==='video/webm'&&(!pi||phone)){
      setError(t('فيديو WebM متاح لهدايا Pi Browser فقط'));
      return;
    }
    sending.current=true;setBusy(true);setError('');
    try{
      const user=context.auth().currentUser;
      if(user?.uid!==context.userId)throw Error(t('انتهت جلسة الدخول'));
      const token=await user.getIdToken();
      if(context.auth().currentUser?.uid!==user.uid)throw Error(t('انتهت جلسة الدخول'));
      const fields=new URLSearchParams({name:name.trim(),category,pi,phone});
      await uploadGiftFile(context.endpoint,fields.toString(),token,file);
      if(context.auth().currentUser?.uid===user.uid)onCreated();
    }catch(error){setError(t(error.message));}
    finally{sending.current=false;setBusy(false);}
  }
  function button(label,onPress,disabled=false){
    return <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={[s.button,disabled&&s.disabled]}><Text style={s.buttonText}>{label}</Text></TouchableOpacity>;
  }
  function price(title,value,update){
    return <View style={s.field}><Text style={s.label}>{t(title)} · 💎</Text>
      <TextInput accessibilityLabel={t(title)} style={s.input} keyboardType="number-pad" maxLength={7}
        editable={!busy} value={value} onChangeText={text=>update(text.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^0-9]/g,''))}/></View>;
  }
  return <ScrollView style={s.form} contentContainerStyle={s.formContent} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={s.title}>{t('إضافة هدية جديدة')}</Text>
    <Text style={s.label}>{t('اسم الهدية')}</Text>
    <TextInput accessibilityLabel={t('اسم الهدية')} style={s.input} maxLength={50} editable={!busy} value={name} onChangeText={setName}/>
    <Text style={s.label}>{t('نوع الهدية')}</Text>
    <View style={s.row}>{categories.map(value=><TouchableOpacity key={value} accessibilityRole="radio"
      accessibilityState={{selected:category===value}} disabled={busy} onPress={()=>setCategory(value)}
      style={[s.button,category===value&&s.active]}><Text style={s.buttonText}>{t(value)}</Text></TouchableOpacity>)}</View>
    <View style={s.row}>{price('السعر على باي',pi,setPi)}{price('السعر على أندرويد',phone,setPhone)}</View>
    <Text style={s.label}>{t('اترك السعر فارغًا للنسخة التي لا تريد نشر الهدية عليها')}</Text>
    {button(file?file.name:t('اختر صورة أو فيديو'),pick,busy)}
    <Text style={s.label}>JPEG · PNG · WebP · MP4 · WebM · 12 MB · {t('الفيديو حتى 20 ثانية')}</Text>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {button(t(busy?'جارٍ حفظ الهدية…':'حفظ الهدية'),submit,busy||!valid)}
    {button(t('إلغاء'),onCancel,busy)}
  </ScrollView>;
}

const s=StyleSheet.create({
  form:{maxHeight:440},formContent:{gap:6,padding:6},row:{flexDirection:'row',gap:7,flexWrap:'wrap'},
  title:{color:theme.ink,fontSize:17,fontWeight:'900'},label:{color:theme.ink,fontSize:13},
  input:{color:theme.ink,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line,borderRadius:8,minHeight:40,paddingHorizontal:9},
  field:{flex:1,minWidth:120,gap:4},button:{minHeight:40,justifyContent:'center',paddingHorizontal:10,paddingVertical:6,alignItems:'center',
    borderWidth:1,borderColor:theme.line,backgroundColor:theme.paper,borderRadius:10},
  active:{backgroundColor:theme.mint},disabled:{opacity:.5},buttonText:{color:theme.ink,fontWeight:'800',textAlign:'center'},
  error:{color:'#9b1536',fontWeight:'700'},
});

import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {arrangeGifts} from '../owner-layout.mjs';
import {theme} from './ClipiTheme';
import {pickGiftFile,uploadGiftFile} from './gift-file';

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
    request('/account-number',{op:'customGiftList'},controller.signal).then(data=>{
      if(!controller.signal.aborted&&Array.isArray(data?.gifts))setCatalog(data);
    }).catch(()=>{});
    return ()=>controller.abort();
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
  return editing&&owner?<OwnerGiftForm translate={translate} onCancel={()=>setEditing(false)}
    onCreated={()=>{refresh();setEditing(false);}}/>:<>
    {owner&&<GiftCreateButton translate={translate} onPress={()=>setEditing(true)}/>}
    {children(gifts)}
  </>;
}

export function GiftCreateButton({translate,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={s.button}>
    <Text style={s.buttonText}>＋ {translate('إضافة هدية جديدة')}</Text>
  </TouchableOpacity>;
}

export function OwnerGiftForm({translate:t,onCreated,onCancel,gift}){
  const context=useContext(Catalog);
  const [name,setName]=useState(gift?.name??'');
  const [category,setCategory]=useState(gift?.category??categories[0]);
  const [pi,setPi]=useState(String(gift?.piPrice??''));
  const [phone,setPhone]=useState(String(gift?.phonePrice??''));
  const [file,setFile]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const sending=useRef(false);
  if(!context?.owner)return null;
  const validPrice=price=>price===''||(/^\d{1,7}$/.test(price)&&+price>=1&&+price<=1000000);
  const valid=!!((file||gift)&&name.trim()&&(pi||phone)&&validPrice(pi)&&validPrice(phone));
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
    sending.current=true;setBusy(true);setError('');
    try{
      const user=context.auth().currentUser;
      if(user?.uid!==context.userId)throw Error(t('انتهت جلسة الدخول'));
      const token=await user.getIdToken();
      if(context.auth().currentUser?.uid!==user.uid)throw Error(t('انتهت جلسة الدخول'));
      const fields=new URLSearchParams({name:name.trim(),category,pi,phone});
      if(gift){
        fields.set('id',gift.id);
        fields.set('revision',String(gift.revision));
        if(file)fields.set('replace','1');
      }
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
    <Text accessibilityRole="header" style={s.title}>{t(gift?'تعديل الهدية':'إضافة هدية جديدة')}</Text>
    <Text style={s.label}>{t('اسم الهدية')}</Text>
    <TextInput accessibilityLabel={t('اسم الهدية')} style={s.input} maxLength={50} editable={!busy} value={name} onChangeText={setName}/>
    <Text style={s.label}>{t('نوع الهدية')}</Text>
    <View style={s.row}>{categories.map(value=><TouchableOpacity key={value} accessibilityRole="radio"
      accessibilityState={{selected:category===value}} disabled={busy} onPress={()=>setCategory(value)}
      style={[s.button,category===value&&s.active]}><Text style={s.buttonText}>{t(value)}</Text></TouchableOpacity>)}</View>
    <View style={s.row}>{price('السعر على باي',pi,setPi)}{price('السعر على أندرويد',phone,setPhone)}</View>
    <Text style={s.label}>{t('اترك السعر فارغًا للنسخة التي لا تريد نشر الهدية عليها')}</Text>
    {button(file?file.name:t(gift?'استبدال صورة أو فيديو الهدية':'اختر صورة أو فيديو'),pick,busy)}
    {gift&&<Text style={s.label}>{t('اختيار ملف جديد اختياري')}</Text>}
    <Text style={s.label}>JPEG · PNG · WebP · MP4 · MOV · 12 MB · {t('الفيديو حتى 20 ثانية')}</Text>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {button(t(busy?'جارٍ حفظ الهدية…':'حفظ الهدية'),submit,busy||!valid)}
    {button(t('إلغاء'),onCancel,busy)}
  </ScrollView>;
}

export function SelectedGiftEditor({id,translate:t,onCreated,onCancel}){
  const {request}=useContext(Catalog);
  const [gift,setGift]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    request('/account-number',{op:'ownerGiftCatalog'},controller.signal).then(data=>{
      if(controller.signal.aborted)return;
      const item=data.gifts.find(item=>item.id===id&&item.revision!=null);
      if(item)setGift(item);
      else setError('الهدية غير متاحة');
    }).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
    return ()=>controller.abort();
  },[id,request]);
  if(gift)return <OwnerGiftForm gift={gift} translate={t} onCreated={onCreated} onCancel={onCancel}/>;
  return <View style={s.formContent}>
    <Text accessibilityRole={error?'alert':undefined} style={error?s.error:s.label}>{t(error||'جاري التحميل')}</Text>
    <TouchableOpacity accessibilityRole="button" style={s.button} onPress={onCancel}>
      <Text style={s.buttonText}>{t('إلغاء')}</Text>
    </TouchableOpacity>
  </View>;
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

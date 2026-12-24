import React, {useEffect, useRef, useState} from 'react';
import {Alert,Linking,StyleSheet,TextInput,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {theme} from './ClipiTheme';
import {interfaceLocale, ui, uiError} from './interface-language.mjs';

function Action({label, onPress, disabled, role = 'button'}) {
  return <TouchableOpacity accessibilityRole={role} disabled={disabled} onPress={onPress}
    style={[styles.button, disabled && {opacity: .55}]}>
    <Text style={styles.buttonText}>{label}</Text>
  </TouchableOpacity>;
}

const normalizeSearch=value=>value.normalize('NFKC').trim().toLowerCase()
  .replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)%16)).replace(/[\u064B-\u065F\u0670\u0640]/g,'');
function countryName(code){
  try{return new Intl.DisplayNames([interfaceLocale()],{type:'region'}).of(code)||code;}
  catch{return code;}
}

export default function RechargeAgents({request}) {
  const [directory, setDirectory] = useState(null);
  const [revision, setRevision] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [publicId,setPublicId]=useState('');
  const [countryInput,setCountryInput]=useState('');
  const [query,setQuery]=useState('');
  const [country,setCountry]=useState('');
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const supported=countryInput.trim().toUpperCase().split(/[\s,،]+/).filter(Boolean);
  const valid = supported.length<=40&&supported.every(code=>/^[A-Z]{2}$/.test(code))&&!!name.trim() && /^\+?[1-9]\d{7,14}$/.test(phone.trim());

  useEffect(() => {
    let current = true;
    request('/account-number', {op: 'rechargeAgentList'})
      .then(result => { if (current) setDirectory(result); })
      .catch(cause => { if (current) setError(uiError(cause)); });
    return () => { current = false; };
  }, [request, revision]);

  function refresh() {
    setError('');
    setRevision(value => value + 1);
  }

  async function add() {
    if (lock.current || !directory?.canAdd || !valid) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const details={
        ...(publicId.trim()?{publicId:publicId.trim()}:{}),
        ...(supported.length?{countries:supported}:{}),
      };
      await request('/account-number', {op:'rechargeAgentAdd', name:name.trim(), phone:phone.trim(), ...details});
      setName('');
      setPhone('');
      setPublicId('');
      setCountryInput('');
      setFormOpen(false);
      refresh();
    } catch (cause) {
      setError(uiError(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const agents=directory?.agents??[];
  const countries=[...new Set(agents.flatMap(agent=>agent.countries??[]))];
  const search=normalizeSearch(query);
  const visible=agents.filter(agent=>
    (!country||agent.countries?.includes(country))&&
    (!search||[agent.name,agent.publicId].some(value=>value&&normalizeSearch(value).includes(search))));
  return <View style={styles.panel}>
    <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('ابحث باسم الوكيل أو بمعرّفه')}
      placeholder={ui('ابحث باسم الوكيل أو بمعرّفه')} autoCapitalize="none" autoCorrect={false}
      value={query} onChangeText={setQuery} style={styles.input}/>
    {!!countries.length&&<Action label={country?countryName(country):ui('كل الدول المدعومة')} onPress={()=>setFiltersOpen(open=>!open)}/>}
    {filtersOpen&&<View style={styles.filters}>
      <Action label={ui('كل الدول المدعومة')} onPress={()=>{setCountry('');setFiltersOpen(false);}}/>
      {countries.map(code=><Action key={code} label={countryName(code)} onPress={()=>{setCountry(code);setFiltersOpen(false);}}/>)}
    </View>}
    {!directory && !error && <Text style={styles.text}>{ui('جارٍ تحميل وكلاء الشحن…')}</Text>}
    {directory && !visible.length && <Text style={styles.text}>{ui(agents.length?'لا توجد نتائج مطابقة':'لا يوجد وكيل شحن معتمد حاليًا')}</Text>}
    {visible.map(agent=><View style={styles.card} key={agent.url}>
      <Text style={styles.name}>{agent.name}</Text>
      {!!agent.publicId&&<Text style={styles.text}>{ui('معرّف الوكيل')} · {agent.publicId}</Text>}
      {!!agent.countries?.length&&<Text style={styles.text}>{ui('الدول المدعومة')} · {agent.countries.map(countryName).join(' · ')}</Text>}
      <Action role="link" label={ui('تواصل مع وكيل الشحن')}
        onPress={()=>Linking.openURL(agent.url).catch(cause=>Alert.alert(ui('تعذّر فتح الرابط'),uiError(cause)))}/>
    </View>)}
    {directory?.canAdd && !formOpen && <Action label={ui('إضافة وكيل')} onPress={() => setFormOpen(true)}/>}
    {directory?.canAdd && formOpen && <>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('اسم الوكيل')} placeholder={ui('اسم الوكيل')}
        value={name} onChangeText={setName} maxLength={65} editable={!busy} style={styles.input}/>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('رقم واتساب الدولي للوكيل')} placeholder={ui('رقم واتساب الدولي للوكيل')}
        value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={16} editable={!busy} style={styles.input}/>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('معرّف الوكيل (اختياري)')}
        placeholder={ui('معرّف الوكيل (اختياري)')} value={publicId} onChangeText={setPublicId}
        maxLength={40} editable={!busy} style={styles.input}/>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('رموز الدول المدعومة (اختياري)')}
        placeholder={ui('رموز الدول مثل JO, SA, AE')} value={countryInput} onChangeText={setCountryInput}
        maxLength={160} autoCapitalize="characters" editable={!busy} style={styles.input}/>
      <Text style={styles.text}>{ui('أدخل رقم عمل وافق الوكيل على عرضه للمستخدمين.')}</Text>
      <Action label={ui(busy ? 'جارٍ الحفظ…' : 'حفظ الوكيل')} onPress={add} disabled={busy || !valid}/>
      <Action label={ui('إلغاء')} disabled={busy} onPress={() => {
        setFormOpen(false);
        setError('');
        setName('');
        setPhone('');
        setPublicId('');
        setCountryInput('');
      }}/>
    </>}
    {!!error && <>
      <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      {!formOpen && <Action label={ui('إعادة المحاولة')} onPress={refresh}/>}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  panel: {gap: 8, padding: 12, borderWidth: 1, borderColor: theme.line, borderRadius: 14, backgroundColor: theme.paper},
  card:{padding:14,gap:8,borderRadius:14,backgroundColor:theme.sea,borderWidth:1,borderColor:theme.line},
  filters:{flexDirection:'row-reverse',flexWrap:'wrap',gap:6},
  name:{fontSize:17,fontWeight:'800',textAlign:'auto',color:theme.ink},
  input: {borderWidth: 1, borderColor: theme.line, borderRadius: 10, minHeight: 44, paddingHorizontal: 10, color: theme.ink, textAlign: 'auto'},
  text: {color: theme.secondary, textAlign: 'auto'},
  button: {alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', borderRadius: 10, backgroundColor: theme.mint, paddingHorizontal: 12},
  buttonText: {color: theme.ink, fontWeight: '700'},
  error: {color: theme.danger, textAlign: 'auto'}
});

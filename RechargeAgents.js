import React, {useEffect, useRef, useState} from 'react';
import {Linking, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {theme} from './ClipiTheme';
import {ui, uiError} from './interface-language.mjs';

function Action({label, onPress, disabled, role = 'button'}) {
  return <TouchableOpacity accessibilityRole={role} disabled={disabled} onPress={onPress}
    style={[styles.button, disabled && {opacity: .55}]}>
    <Text style={styles.buttonText}>{label}</Text>
  </TouchableOpacity>;
}

export default function RechargeAgents({request}) {
  const [directory, setDirectory] = useState(null);
  const [revision, setRevision] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const valid = !!name.trim() && /^\+?[1-9]\d{7,14}$/.test(phone.trim());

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
      await request('/account-number', {op: 'rechargeAgentAdd', name: name.trim(), phone: phone.trim()});
      setName('');
      setPhone('');
      setFormOpen(false);
      refresh();
    } catch (cause) {
      setError(uiError(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <View style={styles.panel}>
    {!directory && !error && <Text style={styles.text}>{ui('جارٍ تحميل وكلاء الشحن…')}</Text>}
    {directory?.agents.length === 0 && <Text style={styles.text}>{ui('لا يوجد وكيل شحن معتمد حاليًا')}</Text>}
    {directory?.agents.map(agent => (
      <Action key={agent.url} role="link" label={ui('تواصل مع وكيل الشحن') + ' · ' + agent.name}
        onPress={() => Linking.openURL(agent.url).catch(cause => setError(uiError(cause)))}/>
    ))}
    {directory?.canAdd && !formOpen && <Action label={ui('إضافة وكيل')} onPress={() => setFormOpen(true)}/>}
    {directory?.canAdd && formOpen && <>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('اسم الوكيل')} placeholder={ui('اسم الوكيل')}
        value={name} onChangeText={setName} maxLength={65} editable={!busy} style={styles.input}/>
      <TextInput placeholderTextColor={theme.secondary} accessibilityLabel={ui('رقم واتساب الدولي للوكيل')} placeholder={ui('رقم واتساب الدولي للوكيل')}
        value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={16} editable={!busy} style={styles.input}/>
      <Text style={styles.text}>{ui('أدخل رقم عمل وافق الوكيل على عرضه للمستخدمين.')}</Text>
      <Action label={ui(busy ? 'جارٍ الحفظ…' : 'حفظ الوكيل')} onPress={add} disabled={busy || !valid}/>
      <Action label={ui('إلغاء')} disabled={busy} onPress={() => {
        setFormOpen(false);
        setError('');
        setName('');
        setPhone('');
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
  input: {borderWidth: 1, borderColor: theme.line, borderRadius: 10, minHeight: 44, paddingHorizontal: 10, color: theme.ink, textAlign: 'right'},
  text: {color: theme.secondary, textAlign: 'right'},
  button: {alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', borderRadius: 10, backgroundColor: theme.mint, paddingHorizontal: 12},
  buttonText: {color: theme.ink, fontWeight: '700'},
  error: {color: theme.danger, textAlign: 'right'}
});

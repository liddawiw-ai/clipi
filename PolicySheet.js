import {ui as appText} from './interface-language.mjs';
import {theme} from './ClipiTheme';
import React,{useState} from 'react';
import {Clipboard,Linking,Modal,Platform,ScrollView,Share,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import Constants from 'expo-constants';
import pages from './policy-content.json';

const languages=[['en','English'],['ar','العربية']];

export function PolicySheet({page,endpoint,onClose}){
  const [status,setStatus]=useState('');
  const [language,setLanguage]=useState('en');
  const playPrivacy=page==='privacy'&&Platform.OS==='android'&&Constants.expoConfig?.extra?.playStore===true;
  const lines=pages[playPrivacy?'androidPlayPrivacy':page]?.[language];
  if(!lines)return null;
  const rtl=language==='ar';
  const url=playPrivacy?'https://clipi-google-play-legal.corkybasket9.chatgpt.site/privacy/':endpoint+'/'+page;
  async function copy(){
    try{
      if(Platform.OS==='web'){
        try{await navigator.clipboard.writeText(url)}
        catch{if(!Clipboard.setString(url))throw Error()}
      }else Clipboard.setString(url);
      setStatus(appText('تم نسخ الرابط'));
    }catch{setStatus(url)}
  }
  async function share(){
    try{
      if(Platform.OS==='web'){
        if(!navigator.share){setStatus(url);return}
        await navigator.share({title:lines[0],url});
      }else await Share.share({message:url});
    }catch(error){if(error.name!=='AbortError')setStatus(url)}
  }
  return <View style={s.backdrop} accessibilityViewIsModal>
    <TouchableOpacity accessible={false} style={StyleSheet.absoluteFillObject} onPress={onClose}/>
    <View style={s.sheet}>
      <View style={s.heading}><Text accessibilityRole="header" style={s.brand}>Clipi</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText('إغلاق')} onPress={onClose} style={s.close}><Text style={s.cross}>×</Text></TouchableOpacity>
      </View>
      <View style={s.languages}>
        {languages.map(([code,label])=><TouchableOpacity key={code} accessibilityRole="button" accessibilityLanguage={code}
          accessibilityState={{selected:language===code}} onPress={()=>setLanguage(code)}
          style={[s.language,language===code&&s.languageSelected]}>
          <Text style={s.actionText}>{label}</Text>
        </TouchableOpacity>)}
      </View>
      <ScrollView key={page+'/'+language} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.section}>{lines.map((line,index)=><Text key={line} selectable accessibilityRole={index===0?'header':undefined}
          accessibilityLanguage={language} style={[index===0?s.title:s.text,{textAlign:rtl?'right':'left',writingDirection:rtl?'rtl':'ltr'}]}>{line}</Text>)}</View>
        {page==='privacy'&&Platform.OS==='android'&&<TouchableOpacity accessibilityRole="link"
          onPress={()=>Linking.openURL(endpoint+'/android-delete-account').catch(()=>setStatus(endpoint+'/android-delete-account'))}>
          <Text style={[s.actionText,{textAlign:rtl?'right':'left'}]}>{rtl?'طلب حذف حساب كليبي من الموقع':'Request Clipi account deletion on the website'}</Text>
        </TouchableOpacity>}
      </ScrollView>
      <View style={s.actions}>{[['مشاركة',share],['نسخ الرابط',copy]].map(([label,press])=>
        <TouchableOpacity key={label} accessibilityRole="button" onPress={press} style={s.action}><Text style={s.actionText}>{appText(label)}</Text></TouchableOpacity>)}</View>
      {!!status&&<Text selectable={false} accessibilityLiveRegion="polite" style={s.text}>{appText(status)}</Text>}
    </View>
  </View>;
}

export function PolicyModal({page,endpoint,onClose}){
  return <Modal visible={!!page} transparent animationType="fade" onRequestClose={onClose}>
    {page&&<PolicySheet key={page} page={page} endpoint={endpoint} onClose={onClose}/>}
  </Modal>;
}

const s=StyleSheet.create({
  backdrop:{flex:1,backgroundColor:theme.scrim,alignItems:'center',justifyContent:'center',padding:16},
  sheet:{width:'100%',maxWidth:480,maxHeight:'88%',paddingHorizontal:18,paddingBottom:16,borderRadius:20,borderWidth:1,borderColor:theme.line,backgroundColor:'#fff'},
  heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:4},
  brand:{fontSize:18,fontWeight:'800',color:theme.accent},
  close:{width:44,height:44,justifyContent:'center',alignItems:'center'},cross:{color:theme.ink,fontWeight:'600',fontSize:28},
  languages:{direction:'ltr',flexDirection:'row',gap:8,marginBottom:10},
  language:{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:theme.line},
  languageSelected:{backgroundColor:theme.paper,borderColor:theme.accent},
  content:{gap:16,paddingVertical:5},section:{gap:6},title:{color:theme.ink,fontWeight:'800',fontSize:18},
  text:{color:theme.ink,fontSize:14,lineHeight:21},actions:{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:12},
  action:{backgroundColor:'transparent',paddingVertical:8,paddingHorizontal:12,borderRadius:12},actionText:{color:theme.accent,fontWeight:'700',fontSize:13}
});

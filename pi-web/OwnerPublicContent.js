import {ui as localizeRaw} from './interface-language.mjs';
import React,{useEffect,useState} from 'react';
import {AppState,Image,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';

export function useOwnerPublicContent(request,uid){
  const [data,setData]=useState(null);
  useEffect(()=>{
    if(!uid)return;
    let timer,controller;
    let live=true;
    async function refresh(){
      if(controller||!live||AppState.currentState==='background')return;
      const current=new AbortController();
      controller=current;
      const timeout=setTimeout(()=>current.abort(),7000);
      try{
        const result=await request('/account-number',{op:'ownerAdminOverview'},current.signal);
        if(live&&!current.signal.aborted&&Array.isArray(result.banners)&&Array.isArray(result.notices))setData({uid,result});
      }catch{}
      finally{clearTimeout(timeout);if(controller===current)controller=null;}
    }
    void refresh();
    timer=setInterval(refresh,10000);
    const listener=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
    return ()=>{live=false;controller?.abort();clearInterval(timer);listener.remove();};
  },[request,uid]);
  return uid&&data?.uid===uid?data.result:null;
}

export function OwnerMaintenance({content,locale}){
  if(!content)return null;
  return <View accessibilityViewIsModal style={styles.maintenance}>
    <Text accessibilityRole="header" style={styles.title}>{localizeRaw('كليبي تحت الصيانة')}</Text>
    <Text style={styles.notice}>{(locale==='ar'?content.messageAr:content.messageEn)||localizeRaw('سنعود قريبًا.')}</Text>
  </View>;
}
export function OwnerHomeContent({content,endpoint,locale}){
  const [dismissed,setDismissed]=useState([]);
  if(!content)return null;
  const notice=content.notices.find(item=>!dismissed.includes(item.id));
  const local=(item,key)=>item[key+(locale==='ar'?'Ar':'En')];
  if(!notice&&!content.banners.length)return null;
  return <View style={styles.bannerArea}>
    {notice&&<View style={styles.noticeRow}>
      <View style={styles.copy}><Text style={styles.title}>{local(notice,'name')}</Text>
        <Text style={styles.notice}>{local(notice,'body')}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={localizeRaw('إغلاق الإشعار')}
        onPress={()=>setDismissed(state=>[...state,notice.id])}><Text style={styles.close}>×</Text></Pressable>
    </View>}
    {!!content.banners.length&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slides}>
      {content.banners.map(item=><Pressable key={item.id} accessibilityRole="link" accessibilityLabel={local(item,'name')}
        onPress={()=>void Linking.openURL(item.url).catch(()=>{})}>
        <Image source={{uri:endpoint+item.image}} style={styles.banner} resizeMode="cover"/>
      </Pressable>)}
    </ScrollView>}
  </View>;
}

const styles=StyleSheet.create({
  bannerArea:{backgroundColor:'#102137',padding:8,gap:6},slides:{gap:9},banner:{width:215,height:64,borderRadius:9},
  noticeRow:{flexDirection:'row',gap:10,alignItems:'center'},copy:{flex:1},close:{color:'#fff',fontSize:26,paddingHorizontal:12},
  title:{color:'#fff',fontWeight:'800',fontSize:17},notice:{color:'#e2ecf9'},
  maintenance:{...StyleSheet.absoluteFillObject,zIndex:200,elevation:50,backgroundColor:'#14243a',alignItems:'center',justifyContent:'center',padding:28,gap:12},
});

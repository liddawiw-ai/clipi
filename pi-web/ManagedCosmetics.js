import React,{useEffect,useRef,useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {createOwnerId,PreviewClip} from './OwnerAdminMedia';
import {managedCosmeticSku} from './owner-admin-catalog.mjs';
import {displayPi} from './premium-catalog.mjs';
import {purchasePremium} from './premium-payment';

export function cosmeticMedia(path){
  if(!path)return null;
  const origin=Platform.OS==='web'?window.location.origin:
    (process.env.EXPO_PUBLIC_CLIPI_MEDIA_URL?.trim().replace(/\/+$/,'')||'https://clipi-mainnet.liddawiw.workers.dev');
  return origin+path;
}

export function ManagedFrame({frame,children}){
  return <View pointerEvents="box-none" style={{position:'relative',alignItems:'center',justifyContent:'center'}}>
    {children}
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      <PreviewClip video={cosmeticMedia(frame.video)} image={cosmeticMedia(frame.image)} loop/>
    </View>
  </View>;
}

function Action({children,onPress,disabled}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.button}>
    <Text style={styles.buttonText}>{children}</Text>
  </Pressable>;
}

export default function ManagedCosmetics({request,uid,locale,t,avatar,onChange,ownedOnly=false}){
  const [items,setItems]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [active,setActive]=useState(null),[confirm,setConfirm]=useState(null);
  const pending=useRef(false);
  const call=(op,fields={})=>request('/account-number',{op,...fields});
  useEffect(()=>{
    const controller=new AbortController();
    function sync(){
      request('/account-number',{op:'managedCosmetics'},controller.signal).then(data=>{
        if(!controller.signal.aborted)setItems(data.items);
      }).catch(()=>{});
    }
    sync();
    const timer=setInterval(sync,10000);
    return ()=>{clearInterval(timer);controller.abort();};
  },[request]);
  const visible=items?.filter(item=>!ownedOnly||item.owned);
  if(!visible?.length&&!error)return null;
  const name=item=>locale==='ar'?item.fields.nameAr:item.fields.nameEn;
  async function updateItem(action){
    if(pending.current)return;
    pending.current=true;setBusy(true);setError('');
    try{
      await action();
      setConfirm(null);
      setItems((await call('managedCosmetics')).items);
      onChange?.();
    }catch(e){setError(e.message);}
    finally{pending.current=false;setBusy(false);}
  }
  function buyPi(item){
    return updateItem(()=>purchasePremium({uid,sku:managedCosmeticSku(item.section,item.id),
      price:item.fields.piMicros,memo:'Clipi · '+name(item),pendingId:item.pendingPayment,notify:setError}));
  }
  function mutate(item,op,fields){
    return updateItem(()=>call(op,{id:item.id,section:item.section,...fields}));
  }
  return <View style={styles.list}>
    <Text accessibilityRole="header" style={styles.title}>{t('الإطارات والدخوليات الجديدة')}</Text>
    {!!error&&<Text accessibilityRole="alert" style={styles.body}>{error}</Text>}
    {visible.map(item=><View key={item.id} style={styles.item}>
      <Text style={styles.title}>{name(item)}</Text>
      <Text style={styles.body}>{item.fields.piMicros?displayPi(item.fields.piMicros)+' Pi':item.fields.diamonds+' 💎'} · {t({week:'7 أيام',month:'30 يوم',permanent:'دائم'}[item.fields.term])}</Text>
      <View style={styles.row}>
        <Action onPress={()=>setActive(active===item.id?null:item.id)}>{t(active===item.id?'إغلاق المعاينة':'معاينة')}</Action>
        {item.owned?<Action disabled={busy} onPress={()=>mutate(item,'managedCosmeticEquip',{equip:!item.equipped})}>
          {t(item.equipped?'إلغاء الاستخدام':'استخدام')}
        </Action>:item.fields.piMicros||item.pendingPayment?<Action disabled={busy} onPress={()=>buyPi(item)}>
          {t(item.pendingPayment?'متابعة الدفع':'شراء بالباي')}
        </Action>:<Action disabled={busy} onPress={()=>setConfirm({id:item.id,price:item.fields.diamonds,nonce:createOwnerId()})}>
          {t('شراء بالماس')}
        </Action>}
      </View>
      {confirm?.id===item.id&&!item.owned&&<View style={styles.row}>
        <Action disabled={busy} onPress={()=>mutate(item,'managedCosmeticBuy',{nonce:confirm.nonce,price:confirm.price})}>
          {t('تأكيد الشراء')} · {confirm.price} 💎
        </Action>
        <Action disabled={busy} onPress={()=>setConfirm(null)}>{t('إلغاء')}</Action>
      </View>}
      {active===item.id&&<View style={styles.preview}>
        {item.section==='frames'&&<ManagedFrame frame={item.fields}><Text style={{fontSize:60}}>{typeof avatar==='string'&&!avatar.startsWith('data:')?avatar:'👤'}</Text></ManagedFrame>}
        {item.section==='entrances'&&<PreviewClip video={cosmeticMedia(item.fields.video)} audio={cosmeticMedia(item.fields.audio)}
          seconds={20} onDone={()=>setActive(null)}/>}
      </View>}
    </View>)}
  </View>;
}

const styles=StyleSheet.create({
  list:{gap:9,marginVertical:10},item:{gap:10,borderWidth:1,borderColor:'#425b78',borderRadius:12,padding:13,backgroundColor:'#14243a'},
  title:{color:'#fff',fontSize:17,fontWeight:'800'},body:{color:'#dde8f8'},row:{flexDirection:'row',flexWrap:'wrap',gap:7},
  button:{padding:11,backgroundColor:'#006d69',borderRadius:8},buttonText:{color:'#fff',fontWeight:'700'},
  preview:{position:'relative',height:160,justifyContent:'center',alignItems:'center',backgroundColor:'#0b1220'},
});

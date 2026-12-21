import React,{useEffect,useRef,useState} from 'react';
import {StyleSheet,View} from 'react-native';
import {createOwnerId,PreviewClip} from './OwnerAdminMedia';
import {managedCosmeticSku} from './owner-admin-catalog.mjs';
import {purchasePremium} from './premium-payment';

export const cosmeticMedia=path=>path||null;

export function ManagedFrame({frame,children}){
  return <View pointerEvents="box-none" style={{position:'relative',alignItems:'center',justifyContent:'center'}}>
    {children}
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      <PreviewClip video={cosmeticMedia(frame.video)} image={cosmeticMedia(frame.image)} loop/>
    </View>
  </View>;
}

export function useManagedCosmetics(request,uid){
  const [items,setItems]=useState(null);
  const currentRequest=useRef(0);
  async function refresh(signal){
    const version=++currentRequest.current;
    const result=await request('/account-number',{op:'managedCosmetics'},signal);
    if(!signal?.aborted&&version===currentRequest.current)setItems(result.items);
  }
  useEffect(()=>{
    const controller=new AbortController();
    const sync=()=>refresh(controller.signal).catch(()=>{});
    sync();
    const timer=setInterval(sync,10000);
    return ()=>{currentRequest.current++;clearInterval(timer);controller.abort();};
  },[request,uid]);
  const call=(op,item,fields)=>request('/account-number',{op,id:item.id,section:item.section,...fields});
  const equip=(item,equip)=>call('managedCosmeticEquip',item,{equip});
  function buy(item,name,notify){
    if(item.fields.piMicros||item.pendingPayment)return purchasePremium({uid,
      sku:managedCosmeticSku(item.section,item.id),price:item.fields.piMicros,memo:'Clipi · '+name,
      pendingId:item.pendingPayment,notify});
    return call('managedCosmeticBuy',item,{price:item.fields.diamonds,nonce:createOwnerId()});
  }
  return {items,refresh,equip,buy};
}

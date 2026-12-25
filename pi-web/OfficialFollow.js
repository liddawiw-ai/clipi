import React,{useEffect,useRef,useState} from 'react';
import {Pressable,Text} from 'react-native';

export default function OfficialFollow({viewer,request,translate,onFollowChange,onOpenProfile,onError,top=68}){
  const [status,setStatus]=useState('loading');
  const live=useRef(false),writing=useRef(false);
  useEffect(()=>{
    let current=true;
    live.current=true;
    const check=()=>request('/account-number',{op:'shortOfficialState'}).then(result=>{
      if(current)setStatus(result.ownProfile?'owner':result.available&&!result.following?'available':'hidden');
    });
    check().catch(()=>{if(current)setStatus('retry')});
    return ()=>{current=false;live.current=false};
  },[request]);
  async function follow(){
    if(writing.current)return;
    writing.current=true;
    try{
      const result=await request('/account-number',{op:'shortOfficialFollow',profile:{name:viewer.name,avatar:viewer.avatar}});
      if(live.current&&(!result.available||result.following)){setStatus('hidden');if(result.following)onFollowChange?.()}
    }catch(error){if(live.current)onError(error.message)}
    finally{writing.current=false}
  }
  if(!['owner','available','retry'].includes(status))return null;
  const retry=status==='retry';
  function retryCheck(){
    setStatus('loading');
    request('/account-number',{op:'shortOfficialState'}).then(result=>{
      if(live.current)setStatus(result.ownProfile?'owner':result.available&&!result.following?'available':'hidden');
    }).catch(error=>{if(live.current){setStatus('retry');onError(error.message)}});
  }
  return <Pressable dataSet={top===115?{feedOfficial:"true"}:undefined} accessibilityRole="button" onPress={status==='owner'?onOpenProfile:retry?retryCheck:follow} style={{position:'absolute',top,alignSelf:'center',minHeight:40,justifyContent:'center',zIndex:5}}>
    <Text style={{fontWeight:'700',color:'#F8D87D',textShadowColor:'#161616',textShadowRadius:3}}>Go Live Clipi Official <Text style={{color:'#58AFFF'}}>✓</Text> <Text style={{color:'white'}}>{status==='owner'?translate('حسابي'):retry?translate('إعادة المحاولة'):'＋ '+translate('متابعة')}</Text></Text>
  </Pressable>;
}

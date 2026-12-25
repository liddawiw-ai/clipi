import React,{useEffect,useRef,useState} from 'react';
import {Pressable,Text} from 'react-native';

export default function OfficialFollow({viewer,getCurrentViewer,request,translate,onFollowChange,onError,top=68}){
  const uid=viewer?.uid;
  const [status,setStatus]=useState({uid,phase:'loading'});
  const active=useRef(null),guard=useRef(getCurrentViewer);
  guard.current=getCurrentViewer;
  const isCurrent=scope=>!!scope&&scope.active&&active.current===scope&&(!guard.current||guard.current()===scope.uid);
  useEffect(()=>{
    const scope={uid,active:true,writing:false,checking:false,timer:null,retries:0};
    active.current=scope;
    setStatus({uid,phase:'loading'});
    // The existing authenticated endpoint decides exact founder identity.
    // Unknown or failed checks remain hidden, so a founder cannot briefly
    // see a retry/follow banner while an offline session is being restored.
    async function check(){
      if(!uid||!isCurrent(scope)||scope.checking)return;
      clearTimeout(scope.timer);scope.timer=null;scope.checking=true;
      try{
        const result=await request('/account-number',{op:'shortOfficialState'});
        if(!isCurrent(scope))return;
        scope.retries=0;
        setStatus({uid,phase:!result.ownProfile&&result.available&&!result.following?'available':'hidden'});
      }catch{
        if(isCurrent(scope)){
          setStatus({uid,phase:'loading'});
          scope.timer=setTimeout(check,Math.min(15000,1000*2**Math.min(4,scope.retries++)));
        }
      }finally{scope.checking=false}
    }
    const online=()=>{if(scope.timer!==null)void check()};
    void check();window.addEventListener('online',online);
    return()=>{scope.active=false;clearTimeout(scope.timer);window.removeEventListener('online',online);if(active.current===scope)active.current=null};
  },[request,uid]);
  async function follow(){
    const scope=active.current;
    if(!isCurrent(scope)||scope.writing||status.uid!==scope.uid||status.phase!=='available')return;
    scope.writing=true;
    try{
      const result=await request('/account-number',{op:'shortOfficialFollow',profile:{name:viewer.name,avatar:viewer.avatar}});
      if(isCurrent(scope)&&(result.ownProfile||!result.available||result.following)){
        setStatus({uid:scope.uid,phase:'hidden'});
        if(result.following)onFollowChange?.();
      }
    }catch(error){if(isCurrent(scope))onError?.(error.message)}
    finally{scope.writing=false}
  }
  if(!uid||status.uid!==uid||status.phase!=='available'||(getCurrentViewer&&getCurrentViewer()!==uid))return null;
  return <Pressable dataSet={top===115?{feedOfficial:"true"}:undefined} accessibilityRole="button" onPress={follow} style={{position:'absolute',top,alignSelf:'center',minHeight:40,justifyContent:'center',zIndex:5}}>
    <Text style={{fontWeight:'700',color:'#F8D87D',textShadowColor:'#161616',textShadowRadius:3}}>Go Live Clipi Official <Text style={{color:'#58AFFF'}}>✓</Text> <Text style={{color:'white'}}>{'＋ '+translate('متابعة')}</Text></Text>
  </Pressable>;
}

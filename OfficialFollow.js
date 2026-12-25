import React,{useEffect,useRef,useState} from 'react';
import auth from '@react-native-firebase/auth';
import {Pressable,Text} from './ControlSurface';

export default function OfficialFollow({viewer,request,translate,onFollowChange,onError}){
  const uid=viewer?.uid;
  const [state,setState]=useState({uid:'',status:'loading'});
  const active=useRef(null);
  const isCurrent=session=>!!session&&active.current===session&&session.uid===uid&&auth().currentUser?.uid===uid;
  function update(session,status){
    if(isCurrent(session))setState({uid:session.uid,status});
  }
  async function check(session){
    if(!isCurrent(session)||session.checking)return;
    session.checking=true;
    update(session,'loading');
    try{
      const result=await request('/account-number',{op:'shortOfficialState'});
      // ownProfile is evaluated on the server from the authenticated account.
      // The founder never needs to follow their own official profile.
      // available:true can only be returned after the server rejects
      // sameAccountOwner; ownProfile is omitted for ordinary accounts.
      update(session,result.available===true&&result.ownProfile!==true&&result.following===false?'available':'hidden');
    }catch{
      if(isCurrent(session)){
        update(session,'hidden');
        if(session.retries<2){
          const delay=[600,1500][session.retries++];
          session.timer=setTimeout(()=>{session.timer=null;void check(session)},delay);
        }
      }
    }finally{session.checking=false}
  }
  useEffect(()=>{
    if(!uid)return;
    const session={uid,checking:false,writing:false,retries:0,timer:null};
    active.current=session;
    void check(session);
    return ()=>{if(session.timer!==null)clearTimeout(session.timer);if(active.current===session)active.current=null};
  },[request,uid]);
  async function follow(){
    const session=active.current;
    if(!isCurrent(session)||session.writing||state.uid!==uid||state.status!=='available')return;
    session.writing=true;
    try{
      const result=await request('/account-number',{op:'shortOfficialFollow',profile:{name:viewer.name,avatar:viewer.avatar}});
      if(isCurrent(session)&&(!result.available||result.following||result.ownProfile)){
        update(session,'hidden');
        if(result.following&&!result.ownProfile)onFollowChange?.();
      }
    }catch(error){if(isCurrent(session))onError?.(error.message)}
    finally{session.writing=false}
  }
  const status=state.uid===uid&&isCurrent(active.current)?state.status:'loading';
  if(status!=='available')return null;
  return <Pressable accessibilityRole="button" onPress={follow} style={{position:'absolute',top:68,alignSelf:'center',minHeight:40,justifyContent:'center',zIndex:5}}>
    <Text style={{fontWeight:'700',color:'#F8D87D',textShadowColor:'#161616',textShadowRadius:3}}>Go Live Clipi Official <Text style={{color:'#58AFFF'}}>✓</Text> <Text style={{color:'white'}}>{'＋ '+translate('متابعة')}</Text></Text>
  </Pressable>;
}

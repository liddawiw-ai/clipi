import {enforceAccountSuspension} from './account-suspension';
import {communityPath} from './community-path.mjs';
import {uiError,ui as appText} from './interface-language.mjs';
import {equippedEntrance,incomingEntries} from './entranceStyles.mjs';
import {useState,useRef,useEffect} from 'react';
import {AppState,Platform} from 'react-native';
import {giftEditionAllowed,phoneOnlyGiftMessage} from './gift-edition-policy.mjs';
import auth from '@react-native-firebase/auth';
import {randomUUID} from 'expo-crypto';

export function useRoomSession(endpoint,roomId,username,equipped,onEntry,onExit,avatar,initialGame,minimized,trialGifts=false,fastVideoJoin=false){
  const [session]=useState(()=>randomUUID());
  const [state,setState]=useState(null),[error,setError]=useState(''),[pinRequired,setPinRequired]=useState(false);
  const current=useRef({onEntry,onExit,username,equipped,avatar});
  current.current={onEntry,onExit,username,equipped,avatar};
  const known=useRef(null),sequence=useRef(0),lastApplied=useRef(0),alive=useRef(true);
  const endedPkIds=useRef(new Set());
  const [supportBalance,setSupportBalance]=useState(null);
  const [paidSupportBalance,setPaidSupportBalance]=useState(null);
  const lastBalanceResponse=useRef(0),lastPaidResponse=useRef(0),tableRevision=useRef(0);
  tableRevision.current=state?.audioTable?.rev??0;
  async function act(op,extra={},outerSignal){
    const index=++sequence.current;
    const user=auth().currentUser;
    if(!user)throw Error(appText('سجّل الدخول أولًا'));
    const gift=op==='paidGift'||op==='phoneTrialGift';
    if(gift&&!giftEditionAllowed(Platform.OS,user.uid,extra?.recipient))throw Error(appText(phoneOnlyGiftMessage));
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    if(outerSignal?.aborted)cancel();
    else outerSignal?.addEventListener('abort',cancel,{once:true});
    let timer;
    let response,data;
    try{
      [response,data]=await Promise.race([
        (async()=>{
          async function request(refresh=false){
            const token=await user.getIdToken(refresh);
            if(controller.signal.aborted||auth().currentUser?.uid!==user.uid)throw Error(appText('انتهت جلسة الدخول'));
            return fetch(endpoint+communityPath('/room-control',{op}),{method:'POST',
              headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
              body:JSON.stringify({op,roomId,session,trialGifts,dualGifts:trialGifts,quickGifts:trialGifts,...extra}),
              signal:controller.signal});
          }
          let reply=await request();
          if(reply.status===401&&(op==='join'||op==='poll'))reply=await request(true);
          return [reply,await (reply.ok?reply.json():reply.json().catch(()=>({})))];
        })(),
        new Promise((_,reject)=>{
          timer=setTimeout(()=>{
            controller.abort();
            reject(Error(appText('تعذّر الاتصال بالغرفة. حاول مجددًا.')));
          },op==='message'&&extra.photo||op==='roomPhoto'?30000:gift||op==='luckGiftTest'?15000:12000);
        }),
      ]);
    }finally{clearTimeout(timer);outerSignal?.removeEventListener('abort',cancel);}
    if(auth().currentUser?.uid!==user.uid)throw Error(appText('انتهت جلسة الدخول'));
    if(!response.ok){
      enforceAccountSuspension(data,user);
      if(alive.current){
        if(data.pinRequired)setPinRequired(true);
        if(op==='poll'&&[403,404].includes(response.status)){current.current.onExit(appText(data.error));return}
      }
      throw Object.assign(Error(appText(data.error)||appText('تعذّر الاتصال بالغرفة')),{status:response.status});
    }
    if(op==='join'&&!Array.isArray(data?.people))throw Error(appText('تعذّر الاتصال بالغرفة. حاول مجددًا.'));
    if(op==='luckGiftTest'){
      if(alive.current&&data.luckTest&&index>lastApplied.current){
        lastApplied.current=index;
        setState(previous=>previous&&{...previous,luckTest:data.luckTest});
      }
      return data.receipt;
    }
    const diamonds=trialGifts&&data.trialGifts!==true&&data.receipt?.trial!==true?null:data.senderDiamonds??data.supportBalance;
    if(alive.current&&index>lastBalanceResponse.current&&Number.isSafeInteger(diamonds)){
      lastBalanceResponse.current=index;
      setSupportBalance(diamonds);
    }
    const paid=op==='paidGift'?data.senderDiamonds:data.paidSupportBalance;
    if(alive.current&&trialGifts&&index>lastPaidResponse.current&&Number.isSafeInteger(paid)){
      lastPaidResponse.current=index;
      setPaidSupportBalance(paid);
    }
    if(['roomPhoto','giftRecipient','hostCard','roomAdmins','setRoomAdmin','inviteChoices','inviteFriends','inviteAtStart'].includes(op))return data;
    if(gift)return data.receipt;
    if(op==='ludoSync'||(op==='audioMove'&&extra.tableOnly&&data.audioTable&&!data.people)){
      if(alive.current&&data.audioTable)setState(previous=>
        previous&&data.audioTable.rev>(previous.audioTable?.rev??0)?{...previous,audioTable:data.audioTable}:previous);
      return data;
    }
    if(alive.current&&op==='pkEnd'&&extra.id){
      endedPkIds.current.add(extra.id);
      setState(previous=>previous?.pk?.id===extra.id?{...previous,pk:null}:previous);
    }
    if(!alive.current||!data.people||index<lastApplied.current)return data;
    lastApplied.current=index;
    const {known:next,arrivals}=incomingEntries(known.current,data.people,auth().currentUser?.uid,data.entranceEvents);
    if(!data.bootstrap||Array.isArray(data.entranceEvents))known.current=next;
    if(data.pk?.state==='finished')endedPkIds.current.add(data.pk.id);
    const snapshot=endedPkIds.current.has(data.pk?.id)?{...data,pk:null}:data;
    setState(previous=>(previous?.audioTable?.rev??0)>(data.audioTable?.rev??0)
      ?{...snapshot,audioTable:previous.audioTable}:snapshot);
    setError('');setPinRequired(false);
    if(arrivals.length&&(!data.bootstrap||Array.isArray(data.entranceEvents)))current.current.onEntry(arrivals);
    return data;
  }
  const [joining,setJoining]=useState(false);
  const joinLock=useRef(false);
  async function join(pin){
    if(joinLock.current)return;
    joinLock.current=true;
    setJoining(true);
    try{
      await act('join',{pin,initialGame,fastVideoJoin,avatar:current.current.avatar,name:current.current.username,frame:!!current.current.equipped.frame,ride:equippedEntrance(current.current.equipped)});
    }catch(error){if(alive.current)setError(uiError(error))}
    finally{joinLock.current=false;if(alive.current)setJoining(false)}
  }
  useEffect(()=>{
    alive.current=true;
    void join();
    return ()=>{alive.current=false;void act('leave').catch(()=>{})};
  },[roomId]);
  const joined=!!state;
  const waitingForVideoGuest=fastVideoJoin&&!!state?.people?.find(person=>person.uid===auth().currentUser?.uid)?.waiting;
  useEffect(()=>{
    if(!joined)return;
    let stopped=false,polling=false,timer;
    const delay=waitingForVideoGuest?1500:3500;
    async function poll(){
      if(stopped||polling)return;
      clearTimeout(timer);
      polling=true;
      try{await act('poll',waitingForVideoGuest?{waitingForVideoGuest:true}:undefined)}catch(e){if(!stopped)setError(uiError(e))}
      finally{
        polling=false;
        if(!stopped)timer=setTimeout(poll,delay);
      }
    }
    const app=AppState.addEventListener('change',next=>{if(next==='active')void poll();});
    if(state.bootstrap)void poll();
    else timer=setTimeout(poll,delay);
    return()=>{stopped=true;clearTimeout(timer);app.remove();};
  },[roomId,joined,waitingForVideoGuest]);
  const table=state?.audioTable;
  const playingLudo=!minimized&&table?.kind==='ludo'&&table.game?.winner===null
    &&table.players.includes(auth().currentUser?.uid);
  useEffect(()=>{
    if(!playingLudo)return;
    let stopped=false,timer;
    async function sync(){
      if(AppState.currentState==='active'){
        try{await act('ludoSync',{rev:tableRevision.current});}
        catch(error){if([400,403,404].includes(error.status))return;}
      }
      if(!stopped)timer=setTimeout(sync,750);
    }
    timer=setTimeout(sync,750);
    return ()=>{stopped=true;clearTimeout(timer);};
  },[roomId,playingLudo]);
  return {state,supportBalance,paidSupportBalance,error,pinRequired,joining,join,act,session};
}

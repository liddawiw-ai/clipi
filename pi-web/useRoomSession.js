import {equippedEntrance,incomingEntries} from './entranceStyles.mjs';
import {uiError,ui} from './interface-language.mjs';
import {useState,useRef,useEffect} from 'react';
import {auth} from './services';

export function useRoomSession(roomId,username,equipped,onEntry,onExit,avatar,initialGame,minimized){
  const [session]=useState(()=>crypto.randomUUID());
  const [state,setState]=useState(null),[error,setError]=useState(''),[pinRequired,setPinRequired]=useState(false);
  const [resumeRevision,setResumeRevision]=useState(0);
  const resumeVisit=useRef(false);
  const current=useRef({onEntry,onExit,username,equipped,avatar});
  current.current={onEntry,onExit,username,equipped,avatar};
  const known=useRef(null),sequence=useRef(0),lastApplied=useRef(0),alive=useRef(true);
  const [supportBalance,setSupportBalance]=useState(null);
  const [moralBalance,setMoralBalance]=useState(null);
  const lastMoralResponse=useRef(0);
  const lastBalanceResponse=useRef(0),lastPkCount=useRef(0);
  const [pkInvitationCount,setPkInvitationCount]=useState(0);
  const ludoRevision=useRef(0);
  ludoRevision.current=state?.audioTable?.rev??0;
  async function act(op,extra={}){
    const index=++sequence.current;
    const account=auth().currentUser;
    const token=await account?.getIdToken();
    if(['paidGift','moralGift'].includes(op)&&auth().currentUser?.uid!==account?.uid)throw Error(ui('انتهت جلسة الدخول'));
    const response=await fetch('/room-control',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op,roomId,session,...extra}),signal:AbortSignal.timeout(12000)});
    const data=await response.json();
    if(!response.ok){
      if(data.code==='ACCOUNT_SUSPENDED')window.dispatchEvent(new CustomEvent('clipi-account-stopped',{detail:account?.uid}));
      if(alive.current){
        if(data.pinRequired)setPinRequired(true);
        if(op==='poll'&&response.status===403&&data.code==='ROOM_VISIT_EXPIRED'){
          // The same browser visit can attempt ordinary admission when visible.
          // Do not close the room just because background timers were frozen.
          resumeVisit.current=true;
        }else if(op==='poll'&&[403,404,410].includes(response.status)){current.current.onExit(ui(data.error));return}
      }
      throw Object.assign(Error(ui(data.error)||ui("تعذّر الاتصال بالغرفة")),{status:response.status,code:data.code,pinRequired:!!data.pinRequired});
    }
    const count=extra.picker&&Array.isArray(data.incoming)?data.incoming.length:data.pkInvitationCount;
    if(alive.current&&Number.isInteger(count)&&index>lastPkCount.current){
      lastPkCount.current=index;setPkInvitationCount(count);
    }
    if(op==='luckGiftTest'){
      if(alive.current&&data.luckTest&&index>lastApplied.current){
        lastApplied.current=index;
        setState(previous=>previous&&{...previous,luckTest:data.luckTest});
      }
      return data.receipt;
    }
    const diamonds=data.senderDiamonds??data.supportBalance;
    if(alive.current&&index>lastBalanceResponse.current&&Number.isSafeInteger(diamonds)){
      lastBalanceResponse.current=index;
      setSupportBalance(diamonds);
    }
    if(op==='pkEnd'&&alive.current){
      lastApplied.current=Math.max(lastApplied.current,index);
      setState(previous=>previous?.pk?.id===extra.id?{...previous,pk:null}:previous);
    }
    if(['arenaTicket','arenaLeaderboard','arenaProfile','arenaEquip','arenaInviteChoices','arenaInvite','roomPhoto','giftRecipient','micPortraits','hostCard','roomAdmins','setRoomAdmin','roomBans','liftRoomBan','inviteChoices','inviteFriends','inviteAtStart','pkList','pkAuto','pkInvite','pkAccept','pkReject','pkEnd'].includes(op))return data;
    if(alive.current&&index>lastMoralResponse.current&&Number.isSafeInteger(data.moralBalance)){
      lastMoralResponse.current=index;
      setMoralBalance(data.moralBalance);
    }
    if(op==='paidGift'||op==='moralGift')return data.receipt;
    if(op==='ludoSync'||(op==='audioMove'&&extra.tableOnly&&data.audioTable&&!data.people)){
      if(alive.current&&data.audioTable)setState(previous=>
        previous&&data.audioTable.rev>(previous.audioTable?.rev??0)?{...previous,audioTable:data.audioTable}:previous);
      return data;
    }
    if(!alive.current||!data.people||index<lastApplied.current)return;
    lastApplied.current=index;
    const {known:next,arrivals}=incomingEntries(known.current,data.people,auth().currentUser?.uid,data.entranceEvents);
    known.current=next;
    setState(previous=>(previous?.audioTable?.rev??0)>(data.audioTable?.rev??0)
      ?{...data,audioTable:previous.audioTable}:data);
    setError('');setPinRequired(false);
    if(arrivals.length)current.current.onEntry(arrivals);
    return data;
  }
  const [joining,setJoining]=useState(false);
  const joinLock=useRef(false);
  async function join(pin){
    if(joinLock.current)return;
    joinLock.current=true;
    const recovering=resumeVisit.current;
    setJoining(true);
    try{
      const admitted=await act('join',{pin,initialGame:recovering?undefined:initialGame,
        ...(recovering?{resumeVisit:true}:{}),avatar:current.current.avatar,name:current.current.username,
        frame:!!current.current.equipped.frame,ride:equippedEntrance(current.current.equipped)});
      if(recovering&&alive.current&&admitted?.people){
        resumeVisit.current=false;setResumeRevision(value=>value+1);
      }
    }catch(error){
      if(alive.current){
        setError(uiError(error));
        if(recovering){
          if(error.pinRequired)setState(null);
          else if([403,404,410].includes(error.status))current.current.onExit(uiError(error));
        }
      }
    }
    finally{joinLock.current=false;if(alive.current)setJoining(false)}
  }
  useEffect(()=>{
    alive.current=true;
    void join();
    return ()=>{alive.current=false;void act('leave').catch(()=>{})};
  },[roomId]);
  const joined=!!state;
  useEffect(()=>{
    if(!joined)return;
    let stopped=false,polling=false,timer;
    async function poll(){
      if(stopped||polling)return;
      clearTimeout(timer);
      polling=true;
      try{await act('poll')}catch(e){if(!stopped){
        if(e.code==='ROOM_VISIT_EXPIRED'&&!document.hidden)await join();
        else setError(uiError(e));
      }}
      finally{
        polling=false;
        if(!stopped)timer=setTimeout(poll,3500);
      }
    }
    const resume=()=>{if(!document.hidden)void poll();};
    timer=setTimeout(poll,3500);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('online',resume);
    return()=>{
      stopped=true;clearTimeout(timer);
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('pageshow',resume);
      window.removeEventListener('focus',resume);
      window.removeEventListener('online',resume);
    };
  },[roomId,joined]);
  const ludo=state?.audioTable;
  const playingLudo=!minimized&&ludo?.kind==='ludo'&&ludo.game?.winner===null&&
    ludo.players.includes(auth().currentUser?.uid);
  useEffect(()=>{
    if(!playingLudo)return;
    let stopped=false,timer;
    async function sync(){
      if(!document.hidden){
        try{await act('ludoSync',{rev:ludoRevision.current})}catch{}
      }
      if(!stopped)timer=setTimeout(sync,750);
    }
    timer=setTimeout(sync,750);
    return()=>{stopped=true;clearTimeout(timer)};
  },[roomId,playingLudo]);
  return {state,pkInvitationCount,supportBalance,moralBalance,error,pinRequired,joining,join,act,session,resumeRevision};
}

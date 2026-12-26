import React from 'react';
import {createRoot} from 'react-dom/client';
import ClipiSkyGuardian from './source/ClipiSkyGuardian';
import ClipiMoonRally from './source/ClipiMoonRally';
import ArenaPublicLobby from './source/ArenaPublicLobby';
import ClipiArena from './source/ClipiArena';
import {configureInterface} from './source/interface-language.mjs';
import './base.css';
import {progressPayload,arenaPayload} from './bridge-contract.mjs';
const bridge=window.ClipiArcadeBridge;
let identity;try{identity=JSON.parse(bridge.identity())}catch{}
if(!identity?.uid||!bridge?.sessionId())throw Error('ARCADE_SESSION');
const sessionId=bridge.sessionId(),generation=bridge.generation();
const pending=new Map();let sequence=0;
window.__clipiArcadeReceive=reply=>{
 if(reply?.sessionId!==sessionId||!pending.has(reply.id))return;
 const record=pending.get(reply.id);pending.delete(reply.id);clearTimeout(record.timer);
 reply.ok?record.resolve(reply.value):record.reject(Error('ARCADE_RETRY'));
};
function nativeRequest(op,payload,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(Error('ARCADE_CANCELLED'));
  const id=generation+'-'+(++sequence);
  const finish=()=>{pending.delete(id);reject(Error('ARCADE_RETRY'))};
  const timer=setTimeout(finish,10000);pending.set(id,{resolve,reject,timer});
  if(!bridge.request(id,op,JSON.stringify(payload))){clearTimeout(timer);finish();}
 });
}
function request(path,body,signal){
 if(path!=='/account-number')return Promise.reject(Error('ARCADE_INVALID'));
 const op=body.op==='arcadeProgress'?'androidArcadeProgress':body.op==='arcadeStageClear'?'androidArcadeStageClear':body.op.startsWith('arenaPublic')?'androidArenaPublic'+body.op.slice(11):'';
 try{const {op:_,...payload}=op.startsWith('androidArena')?arenaPayload(op,body,false):progressPayload(op,body);return nativeRequest(op,payload,signal)}catch(error){return Promise.reject(error)}
}
configureInterface('',identity.language||'en');
function RoomArena(){
 const read=()=>{try{return JSON.parse(bridge.roomState())}catch{return {arenaEnabled:false,arena:null}}};
 const [state,setState]=React.useState(read);
 React.useEffect(()=>{window.__clipiArcadeRoomState=next=>setState(next);const next=read();setState(next);return()=>{delete window.__clipiArcadeRoomState}},[]);
 const act=React.useCallback((op,body={})=>{
  const next='androidArena'+op.slice(5);
  try{const input={...body,recipientUid:body.uid};delete input.uid;const {op:_,uid,...payload}=arenaPayload(next,input,true);
   if(uid)payload.recipientUid=uid;
   return nativeRequest(next,payload);
  }catch(e){return Promise.reject(e)}
 },[]);
 return state.arenaEnabled?<ClipiArena roomId={identity.roomId} summary={state.arena} act={act} visible isHost={identity.isHost===true} onClose={()=>bridge.close()}/>:<button onClick={()=>bridge.close()}>Close</button>;
}
const game=new URLSearchParams(location.search).get('game');
const Game=game==='guardian'?ClipiSkyGuardian:game==='rally'?ClipiMoonRally:null;
const root=createRoot(document.getElementById('root'));
if(Game)root.render(<Game key={identity.uid} uid={'android:'+identity.uid} userName={identity.name||'Clipi'} request={request} onExit={()=>bridge.close()}/>);
else if(game==='arena')root.render(identity.roomId?<RoomArena/>:<ArenaPublicLobby uid={'android:'+identity.uid} request={request} onExit={()=>bridge.close()}/>);
else throw Error('ARCADE_INVALID');
addEventListener('pagehide',()=>{root.unmount();for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('ARCADE_CANCELLED'))}pending.clear()},{once:true});

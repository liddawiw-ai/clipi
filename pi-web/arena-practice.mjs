// Standalone Pi browser practice only. Reuses the same fictional game
// simulation and renderer, without connecting to a room or submitting scores.
import {makeLobby,join,start,advance,input,leave,useBlast,snapshot,zone} from '../worker/arena-engine.mjs';
import {slideWalk,PLAYER_RADIUS,segmentWalkable} from './arena-world.mjs';

export const PRACTICE_BOTS=4;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const norm=(x,y)=>{const d=Math.hypot(x,y);return d?{x:x/d,y:y/d}:{x:0,y:0};};
const closest=(list,p)=>list.reduce((best,v)=>!best||distance(p,v)<distance(p,best)?v:best,null);
function direction(state,p,target,i){
 const v=norm(target.x-p.x,target.y-p.y),a=Math.atan2(v.y,v.x);
 // Lightweight arcade wandering: choose a clear nearby fictional map step.
 // No world navigation, hardware or real-world targeting is involved.
 const turns=[0,.65,-.65,1.2,-1.2,1.9,-1.9,Math.PI];
 let best=v,score=-Infinity;
 for(const t of turns){
  const dx=Math.cos(a+t),dy=Math.sin(a+t);
  const next=slideWalk(state.map,p,dx*35,dy*35,PLAYER_RADIUS),travel=distance(p,next);
  const s=travel*.65+(distance(p,target)-distance(next,target))*.6+Math.sin(i+t)*.2;
  if(s>score){score=s;best={x:dx,y:dy};}
 }
 return best;
}
export function createPracticeRound({round,seed,now,name='You',botName='Bot',appearance=null}){
 const uid='practice-human',visit='local-only';
 const state=makeLobby({id:round,room:round,owner:uid,seed,now});
 join(state,{uid,visit,id:'you',name,appearance},now);
 for(let i=0;i<PRACTICE_BOTS;i++)join(state,{uid:'practice-bot-'+i,visit,id:'bot-'+i,name:botName+' '+(i+1)},now);
 if(!start(state,now))throw Error('Practice round unavailable');
 const controls=new Map();
 function tick(at){
  if(state.status!=='running')return;
  // A backgrounded phone may suspend timers. Do not replay hundreds of
  // simulation frames at once when the user returns.
  if(at-state.lastTick>450)state.lastTick=at-100;
  const ring=zone(state,at);
  for(const [i,p] of state.players.entries()){
   if(i===0||!p.alive)continue;
   const last=controls.get(p.id);
   if(last&&at-last.at<220){input(state,p.uid,visit,last.value,at);continue;}
   const opponent=closest(state.players.filter(v=>v.alive&&v!==p),p);
   if(!opponent)continue;
   const pickup=!p.weapon?closest(state.pickups.filter(v=>['pistol','auto','shotgun','scout'].includes(v.kind)),p):null;
   const outside=ring.phase!=='grace'&&distance(p,ring)>ring.r-25;
   const target=outside?ring:pickup||opponent;
   const move=direction(state,p,target,i+at*.0006);
   const aim=norm(opponent.x-p.x,opponent.y-p.y);
   const near=distance(p,opponent)<255&&!outside;
   const visible=near&&segmentWalkable(state.map,p,opponent,PLAYER_RADIUS);
   // Bots make simple arcade decisions and intermittent actions. Same game
   // input validator, collision/pickup/health rules as every local player.
   const action=!!p.weapon&&visible&&Math.sin(at*.004+i*1.7)>.05;
   const value={x:move.x*.68,y:move.y*.68,fire:action,ax:aim.x,ay:aim.y};
   controls.set(p.id,{at,value});input(state,p.uid,visit,value,at);
  }
  advance(state,at);
 }
 function command(m,at){
  if(!m||m.round!==round||state.status!=='running')return false;
  if(m.op==='input')return input(state,uid,visit,m,at);
  if(m.op==='blast')return useBlast(state,uid,visit,at);
  if(m.op==='leave')return leave(state,uid,visit,at);
  return false;
 }
 return {state,map:state.map,you:'you',tick,command,snapshot:at=>snapshot(state,at)};
}
export function createPracticeTransport({round,name,botName,appearance,onState,onMap,onHello,now=()=>Date.now(),randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]}){
 const session=createPracticeRound({round,seed:randomSeed(),now:now(),name,botName,appearance});
 let timer=null;
 const socket={readyState:1,
  send(raw){if(socket.readyState!==1)return;try{session.command(JSON.parse(raw),now());onState(session.snapshot(now()));}catch{}},
  close(){socket.readyState=3;clearInterval(timer);timer=null;},
  start(){
   if(socket.readyState!==1||timer!==null)return;
   onHello(session.you);onMap(session.map);onState(session.snapshot(now()));
   timer=setInterval(()=>{if(socket.readyState!==1)return;session.tick(now());onState(session.snapshot(now()));if(session.state.status==='finished'){clearInterval(timer);timer=null;}},100);
  }
 };
 return socket;
}

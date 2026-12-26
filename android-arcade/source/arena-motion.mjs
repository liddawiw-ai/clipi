// Presentation-only motion clock; the server remains authoritative.
import {segmentWalkable,groundColliders,slideWalk} from './arena-world.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>(a||0)+((b||0)-(a||0))*t;
export const angleLerp=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function joystickVector(x,y,radius=39){
 const length=Math.hypot(x,y)/radius,dead=.075;
 if(length<=dead)return{x:0,y:0};
 const mag=clamp((length-dead)/(1-dead),0,1),n=Math.hypot(x,y);
 return{x:x/n*mag,y:y/n*mag};
}
export function createArenaMotion(map){
 const collision={...map,obstacles:map.obstacles.flatMap(o=>groundColliders(map,o))};
 const clear=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)<.01||segmentWalkable(collision,a,b);
 let frames=[],round=null,offset=null,lastFrame=null,jitter=0,tracks=new Map(),lastReceipt=null;
 function push(state,received){
  if(!state?.startedAt||!Number.isFinite(state.now)||!Number.isFinite(received))return;
  if(round!==state.id){round=state.id;frames=[];offset=null;lastFrame=null;lastReceipt=null;jitter=0;tracks.clear()}
  const previous=frames.at(-1);
  if(previous&&state.now<=previous.time)return;
  const observed=state.now-received;
  offset=offset===null?observed:offset+clamp(observed-offset,-120,120)*.075;
  if(previous&&lastReceipt!==null)jitter=.86*jitter+.14*Math.min(240,Math.abs((received-lastReceipt)-(state.now-previous.time)));
  lastReceipt=received;frames.push({time:state.now,players:new Map(state.players.map(p=>[p.id,p]))});
  if(frames.length>16)frames.shift();
 }
 function at(player,when){
  let before=frames[0],after=null;
  for(const f of frames){if(f.time<=when)before=f;else{after=f;break}}
  const a=before?.players.get(player.id)||player,b=after?.players.get(player.id);
  if(b&&after.time>before.time){
   const f=clamp((when-before.time)/(after.time-before.time),0,1),x=mix(a.x,b.x,f),y=mix(a.y,b.y,f);
   const valid=clear({x:a.x,y:a.y},{x,y});
   return{x:valid?x:a.x,y:valid?y:a.y,vx:mix(a.vx,b.vx,f),vy:mix(a.vy,b.vy,f),aim:angleLerp(a.aim||0,b.aim||0,f),travel:mix(a.travel,b.travel,f)};
  }
  const dt=clamp((when-(before?.time??when))/1000,0,.18),x=a.x+(a.vx||0)*dt,y=a.y+(a.vy||0)*dt;
  const valid=clear({x:a.x,y:a.y},{x,y});
  return{x:valid?x:a.x,y:valid?y:a.y,vx:dt<.18?a.vx||0:0,vy:dt<.18?a.vy||0:0,aim:a.aim||0,travel:a.travel||0};
 }
 function sample(state,received,now,own){
  push(state,received);
  if(!frames.length)return state;
  const elapsed=lastFrame===null?0:(now-lastFrame)/1000;if(elapsed>1.5)tracks.clear();
  const dt=clamp(elapsed,0,.75);lastFrame=now;
  const active=new Set();
  const players=state.players.map(p=>{
   if(!p.alive)return p;active.add(p.id);
   const delay=p.id===own?70:clamp(125+jitter*1.5,125,260),targetTime=now+offset-delay;
   let track=tracks.get(p.id);
   const time=track?Math.max(track.time,targetTime):targetTime,target=at(p,time);
   if(!track||Math.hypot(target.x-track.x,target.y-track.y)>210){
    track={...target,time,travel:p.travel||0,blend:clamp(Math.hypot(target.vx,target.vy)/158,0,1)};
   }else{
    const blend=1-Math.exp(-dt/.055),dx=(target.x-track.x)*blend,dy=(target.y-track.y)*blend;
    const limit=Math.min(1,(dt*195+2)/(Math.hypot(dx,dy)||1)),x=track.x+dx*limit,y=track.y+dy*limit;
    const valid=clear(track,{x,y}),safe=valid?{x,y}:slideWalk(collision,track,x-track.x,y-track.y),nx=safe.x,ny=safe.y;
    const distance=Math.hypot(nx-track.x,ny-track.y);
    track.travel+=Math.min(distance,Math.max(0,dt)*175);
    // Corrections reconcile location only; never animate a stopped server player as running.
    const speed=Math.min(Math.hypot(target.vx||0,target.vy||0),dt>0?distance/dt:0);
    track.blend=mix(track.blend,clamp(speed/158,0,1),1-Math.exp(-dt/.12));
    track.vx=dt>0&&speed>1?(nx-track.x)/dt:0;track.vy=dt>0&&speed>1?(ny-track.y)/dt:0;track.x=nx;track.y=ny;track.aim=angleLerp(track.aim,target.aim,1-Math.exp(-dt/.075));track.time=time;
   }
   tracks.set(p.id,track);
   return{...p,x:track.x,y:track.y,vx:track.vx,vy:track.vy,aim:track.aim,travel:track.travel,motionBlend:track.blend};
  });
  for(const id of tracks.keys())if(!active.has(id))tracks.delete(id);
  return {...state,players};
 }
 return {push,sample};
}

// Clipi's fictional island game. Only this server-side pure simulation decides
// movement, pickups, hits, health, zone damage and results.
import {ARENA_GEOMETRY_VERSION,ACTOR_HEIGHT_M,PLAYER_RADIUS,WORLD_WIDTH,WORLD_HEIGHT,LAND_RX,LAND_RY,CAR_LENGTH_M,CAR_HEIGHT_M,CAR_WIDTH_M,TREE_MIN_HEIGHT_M,TREE_MAX_HEIGHT_M,ROCK_MIN_HEIGHT_M,units,walkBlocked,onIsland,segmentWalkable,groundColliders,isRect,slideWalk} from '../pi-web/arena-world.mjs';
export const AX=WORLD_WIDTH, AY=WORLD_HEIGHT, MAX_PLAYERS=20, MAX_DURATION=480_000, LOBBY_DURATION=90_000;
export const ARENA_RULES_VERSION=2, GRACE_DURATION=90_000, LEGACY_DURATION=180_000;
export const roundDuration=state=>state?.rulesVersion===ARENA_RULES_VERSION?MAX_DURATION:LEGACY_DURATION;
const CENTER=[AX/2,AY/2], BODY=PLAYER_RADIUS, SPEED=158, SPAWN_SAFE_MS=1900, INPUT_TTL=500;
const ZONES=[1620,1350,1010,720,440,210,60],LEGACY_ZONES=[660,565,445,325,220,128,52];
// All times are fictional game pacing. Grace covers the entire playable
// island; later targets contract monotonically over 60s stages, then 30s.
export const ZONE_PHASES=Object.freeze([
  {at:0,r:1700},{at:90_000,r:1700},{at:150_000,r:1320},{at:210_000,r:960},
  {at:270_000,r:660},{at:330_000,r:410},{at:390_000,r:230},
  {at:450_000,r:100},{at:MAX_DURATION,r:60}
].map(Object.freeze));
const PALETTES=['#5dd2d7','#e2a76d','#a69de9','#9fcd77','#e58aa1','#8bb6ee','#e8cf7f','#73c8ab'];
// Abstract arcade hit points, not real weapon specifications. No purchases,
// appearance, equipment catalog, or client-supplied data changes combat.
export const WEAPONS=Object.freeze({
  pistol: Object.freeze({damage:23,cooldown:310,speed:500,range:355}),
  auto: Object.freeze({damage:13,cooldown:130,speed:615,range:345}),
  shotgun: Object.freeze({damage:44,cooldown:650,speed:500,range:240}),
  scout: Object.freeze({damage:100,cooldown:1250,speed:940,range:545}),
});
const LEGACY_WEAPONS=Object.freeze({
  pistol:WEAPONS.pistol,auto:WEAPONS.auto,scout:Object.freeze({...WEAPONS.scout,damage:49,cooldown:840})
});
const roundWeapons=state=>state.rulesVersion===ARENA_RULES_VERSION?WEAPONS:LEGACY_WEAPONS;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function seeded(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let t=v;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const pick=(r,list)=>list[Math.floor(r()*list.length)];
export function norm(x,y){let n=Math.hypot(x,y);return n>1?{x:x/n,y:y/n}:{x,y};}
export function islandMap(seed){
  const r=seeded(seed),obstacles=[],decorations=[];
  const map={version:ARENA_GEOMETRY_VERSION,w:AX,h:AY,landRx:LAND_RX,landRy:LAND_RY,seed,obstacles,decorations,actorHeight:ACTOR_HEIGHT_M};
  // Real urban footprints: an unobstructed ≥4×4m ground-floor interior,
  // door clearance, and multi-storey architecture. Road corridors ≥2m.
  for(const [mx,my,floors] of [[16,13,2],[43,13,3],[43,33,2],[16,33,1],[30,21,2],[30,35,1]]){
    const width=5.4+Math.floor(r()*3)*.3,depth=5.4+Math.floor(r()*3)*.3;
    obstacles.push({kind:'house',x:units(mx),y:units(my),w:units(width),h:units(depth),floors,style:Math.floor(r()*3)});
  }
  // Parked real-scale cars outside doorway paths (south-facing entrances).
  for(const [mx,my,rot] of [[10.5,13,1],[37.5,13,1],[49,33,1],[24.5,35,1]]){
    obstacles.push({kind:'car',x:units(mx),y:units(my),w:units(rot?CAR_WIDTH_M:CAR_LENGTH_M),
      h:units(rot?CAR_LENGTH_M:CAR_WIDTH_M),height:CAR_HEIGHT_M,orientation:rot,style:Math.floor(r()*3)});
  }
  const safe=(x,y,pad=40)=>onIsland(map,x,y,pad);
  // Keep trunks and stones away from true full building footprints including
  // the open doorway approach. Canopy overhang is high and does not block feet.
  const clear=(x,y,rad)=>obstacles.every(o=>isRect(o)?
    !(Math.abs(x-o.x)<o.w/2+rad+units(.55)&&Math.abs(y-o.y)<o.h/2+rad+units(o.kind==='house'?1.5:.6)):
    Math.hypot(x-o.x,y-o.y)>o.r+rad+units(.42));
  for(let i=0;i<180&&obstacles.length<56;i++){
    const x=units(3)+r()*(AX-units(6)),y=units(2.7)+r()*(AY-units(5.4)),kind=r()<.64?'tree':'rock',
      a=units(kind==='tree'?.21+r()*.14:.48+r()*.44);
    if(safe(x,y,a+units(1))&&clear(x,y,a+units(.7))&&Math.hypot(x-CENTER[0],y-CENTER[1])>units(2)){
      obstacles.push({kind,x:Math.round(x),y:Math.round(y),r:Math.round(a),
        height:kind==='tree'?TREE_MIN_HEIGHT_M+r()*(TREE_MAX_HEIGHT_M-TREE_MIN_HEIGHT_M):ROCK_MIN_HEIGHT_M+r()*.65,
        style:Math.floor(r()*3)});
    }
  }
  for(let i=0;i<300;i++){
    const x=units(2)+r()*(AX-units(4)),y=units(2)+r()*(AY-units(4));
    if(safe(x,y,units(.2))&&clear(x,y,units(.2)))decorations.push({x:Math.round(x),y:Math.round(y),kind:Math.floor(r()*3),size:2+Math.round(r()*4)});
  }
  return map;
}
const blocked=(map,x,y,r=BODY)=>walkBlocked({...map,w:map.w??AX,h:map.h??AY},x,y,r);
function randomFree(map,r,check=()=>true){
  const w=map.w??AX,h=map.h??AY;
  for(let i=0;i<1200;i++){let x=Math.round(75+r()*(w-150)),y=Math.round(65+r()*(h-130));if(!blocked(map,x,y)&&check({x,y}))return{x,y};}
  for(let y=160;y<h-150;y+=40)for(let x=160;x<w-150;x+=40)if(!blocked(map,x,y)&&check({x,y}))return{x,y};
  return null;
}
function addPickup(state,kind,x,y){state.pickups.push({id:++state.pickupSerial,kind,x:Math.round(x),y:Math.round(y)});}
function nearbyFree(map,r,origin,existing){
  for(let i=0;i<45;i++){
    const a=r()*Math.PI*2,len=28+r()*53,x=Math.round(origin.x+Math.cos(a)*len),y=Math.round(origin.y+Math.sin(a)*len);
    if(!blocked(map,x,y,BODY)&&segmentWalkable(map,origin,{x,y},BODY)&&existing.every(p=>Math.hypot(p.x-x,p.y-y)>24))return{x,y};
  }
  return randomFree(map,r,p=>existing.every(q=>d(p,q)>24));
}
export function makeLobby({id,room,owner,seed,now}){
  return {version:ARENA_GEOMETRY_VERSION,rulesVersion:ARENA_RULES_VERSION,id,room,owner,seed,status:'lobby',createdAt:now,lobbyEnds:now+LOBBY_DURATION,players:[],pickups:[],pickupSerial:0,shots:[],shotSerial:0,soundEvents:[],events:[],serial:0,lastTick:now,startedAt:0,endedAt:0,winner:null};
}
// This is the server-authenticated ticket's already validated cosmetic
// selection, not client gameplay input or purchases. Only public item IDs.
const copyAppearance=value=>value&&typeof value==='object'?Object.fromEntries(
  ['wardrobe','helmet','pistol','auto','shotgun','scout','medkit'].filter(k=>typeof value[k]==='string').map(k=>[k,value[k]])):null;
export function join(state,{uid,name,visit,id,champion=false,appearance=null},now){
  if(state.status!=='lobby')return 'ROUND_RUNNING';
  const old=state.players.find(p=>p.uid===uid);
  if(old){old.visit=visit;old.name=name;old.champion=champion;if(appearance)old.appearance=copyAppearance(appearance);return null;}
  if(state.players.length>=MAX_PLAYERS)return 'ROUND_FULL';
  state.players.push({uid,id,visit,name:String(name||'Player').slice(0,60),champion:!!champion,appearance:copyAppearance(appearance),color:PALETTES[state.players.length%PALETTES.length],variant:state.players.length%4,alive:true,joinedAt:now,health:100,shield:0,kills:0});
  return null;
}
export function start(state,now){
  if(state.version!==ARENA_GEOMETRY_VERSION||state.status!=='lobby'||state.players.length<2)return false;
  // Rules version is frozen when a lobby is created. Old stored lobbies
  // and already running matches remain playable under their original cap.
  const modern=state.rulesVersion===ARENA_RULES_VERSION;
  const r=seeded(state.seed^0xBEDAB1E),map=islandMap(state.seed),placed=[];
  state.status='running';state.startedAt=state.lastTick=now;state.map=map;
  for(const p of state.players){
    const loc=randomFree(map,r,o=>placed.every(q=>d(o,q)>=105))||randomFree(map,r);
    if(!loc)throw Error('Arena spawn unavailable');
    placed.push(loc);Object.assign(p,loc,{vx:0,vy:0,aim:r()*Math.PI*2,weapon:null,blast:0,health:100,shield:0,kills:0,alive:true,cooldown:0,lastInput:0,input:{x:0,y:0,fire:false,ax:null,ay:null},travel:0,safeUntil:now+SPAWN_SAFE_MS});
    const gun=nearbyFree(map,r,loc,state.pickups);if(gun)addPickup(state,pick(r,modern?['pistol','auto','shotgun']:['pistol','auto','scout']),gun.x,gun.y);
  }
  for(let i=0;i<47;i++){
    const spot=randomFree(map,r,p=>state.pickups.every(q=>d(p,q)>=39)&&placed.every(q=>d(p,q)>22));
    if(spot){
      // A small, deterministic quantity of sniper pickups is available to
      // everyone at neutral map locations, never as a paid/spawn entitlement.
      const kind=modern?(i<2?'scout':i===2?'shotgun':i<6?'blast':pick(r,['pistol','auto','shotgun','shield','shield','heal','heal'])):pick(r,['pistol','auto','scout','shield','shield','heal','heal']);
      addPickup(state,kind,spot.x,spot.y);
    }
  }
  return true;
}
export function zone(state,now){
  if(state.rulesVersion===ARENA_RULES_VERSION){
    const elapsed=clamp(now-state.startedAt,0,MAX_DURATION);
    let stage=0;
    while(stage<ZONE_PHASES.length-2&&elapsed>=ZONE_PHASES[stage+1].at)stage++;
    const from=ZONE_PHASES[stage],to=ZONE_PHASES[stage+1],f=clamp((elapsed-from.at)/(to.at-from.at),0,1);
    const r=from.r+(to.r-from.r)*f,drift=1-r/ZONE_PHASES[0].r;
    const x=(state.map?.w??AX)/2+Math.sin(state.seed%110/11)*155*drift;
    const y=(state.map?.h??AY)/2+Math.cos(state.seed%81/9)*125*drift;
    return{x,y,r,next:to.r,stage,phase:stage===0?'grace':stage===ZONE_PHASES.length-2?'final':'contract',
      until:Math.max(0,state.startedAt+to.at-now),nextAt:state.startedAt+to.at};
  }
  const t=Math.max(0,now-state.startedAt)/30000,i=Math.min(5,Math.floor(t)),f=clamp(t-i,0,1),legacy=state.version!==ARENA_GEOMETRY_VERSION,radii=legacy?LEGACY_ZONES:ZONES,cx=(state.map?.w??(legacy?1500:AX))/2,cy=(state.map?.h??(legacy?1120:AY))/2;
  // Between contractions the outline remains still; last 8s of each
  // 30-second stage visually and physically contract toward the next ring.
  const k=clamp((f-.7333333)/.2666667,0,1),r=radii[i]+(radii[i+1]-radii[i])*k;
  const r2=radii[i+1],drift=1-r/radii[0],x=cx+Math.sin(state.seed%110/11)*(legacy?105:155)*drift,y=cy+Math.cos(state.seed%81/9)*(legacy?85:125)*drift;
  const until=Math.max(0,Math.min(state.startedAt+LEGACY_DURATION-now,30000-((now-state.startedAt)%30000)));
  return{x,y,r,next:r2,stage:i+1,until,phase:i===5?'final':'contract',nextAt:now+until};
}
export function input(state,uid,visit,data,now){
  const p=state.players.find(v=>v.uid===uid&&v.visit===visit&&v.alive);
  if(!p||state.status!=='running'||!data||!finite(data.x)||!finite(data.y)||typeof data.fire!=='boolean')return false;
  if(Math.abs(data.x)>2||Math.abs(data.y)>2)return false;
  const m=norm(data.x,data.y);let a=null;
  if(data.ax!=null||data.ay!=null){
    if(!finite(data.ax)||!finite(data.ay)||Math.abs(data.ax)>2||Math.abs(data.ay)>2)return false;
    if(Math.hypot(data.ax,data.ay)>.15)a=norm(data.ax,data.ay);
  }
  p.input={...m,fire:data.fire,ax:a?.x??null,ay:a?.y??null};p.lastInput=now;
  return true;
}
export function stopInput(state,uid,visit){
  const p=state?.players.find(v=>v.uid===uid&&v.visit===visit);
  if(p){p.input={x:0,y:0,fire:false,ax:null,ay:null};p.lastInput=0;}
}
function event(state,type,player,now,by=null){
  state.events.push({id:++state.serial,type,name:player.name,player:player.id,by:by?.name??null,time:now});if(state.events.length>48)state.events.shift();
}
function eliminate(state,p,now,by=null){
  if(!p.alive)return;p.alive=false;p.health=0;p.input={x:0,y:0,fire:false,ax:null,ay:null};p.vx=p.vy=0;
  if(by&&by!==p)by.kills++;
  event(state,'out',p,now,by);
}
export function leave(state,uid,visit,now,resolve=true){
  const p=state?.players.find(v=>v.uid===uid&&v.visit===visit);
  if(!p)return false;
  if(state.status==='lobby')state.players=state.players.filter(v=>v!==p);
  else if(state.status==='running'){eliminate(state,p,now);if(resolve)finishIfNeeded(state,now);}
  return true;
}
function finish(state,now,winner,reason){
  state.status='finished';state.endedAt=now;state.winner=winner?.id??null;state.reason=reason;
  state.shots=[];if(winner)event(state,'win',winner,now);
}
export function cancel(state,now){if(state&&(state.status==='lobby'||state.status==='running'))finish(state,now,null,'cancelled');}
function resolveTimeout(state,now){
  const z=zone(state,now);
  const alive=state.players.filter(p=>p.alive).sort((a,b)=>(b.health+b.shield)-(a.health+a.shield)||b.kills-a.kills||d(a,z)-d(b,z)||a.id.localeCompare(b.id));
  finish(state,now,alive[0]??null,alive.length?'time':'draw');
}
function recordSound(state,cue){
  const sounds=state.soundEvents??=[];
  sounds.push(cue);if(sounds.length>48)sounds.splice(0,sounds.length-48);
}
// Pure fictional arcade pulse: one collected item is consumed on use. No
// real explosive model, projectile physics, client target or item entitlement.
export function useBlast(state,uid,visit,now){
  if(!state||state.status!=='running'||state.rulesVersion!==ARENA_RULES_VERSION)return false;
  const p=state.players.find(v=>v.uid===uid&&v.visit===visit&&v.alive);
  if(!p||p.blast!==1||now<p.safeUntil)return false;
  p.blast=0;
  const ahead={x:p.x+Math.cos(p.aim)*70,y:p.y+Math.sin(p.aim)*70};
  const center=segmentWalkable(state.map,p,ahead,BODY)?ahead:{x:p.x,y:p.y};
  recordSound(state,{id:++state.shotSerial,owner:p.id,kind:'blast',x:center.x,y:center.y,time:now});
  for(const target of state.players){
    if(!target.alive||target===p||now<target.safeUntil||d(target,center)>85||!segmentWalkable(state.map,center,target,BODY))continue;
    const points=38,absorb=Math.min(target.shield,points);
    target.shield-=absorb;target.health-=points-absorb;
    if(target.health<=0)eliminate(state,target,now,p);
  }
  finishIfNeeded(state,now);return true;
}
export function finishIfNeeded(state,now){
  if(state.status!=='running')return;
  const alive=state.players.filter(p=>p.alive);
  if(alive.length<2)finish(state,now,alive[0]??null,alive.length?'survivor':'draw');
}
// Game hit detection uses segment tests to stay consistent between 10Hz
// updates. Only abstract game entities are modeled; no real ballistics.
function circleHit(ax,ay,bx,by,x,y,r){
  const dx=bx-ax,dy=by-ay,fx=ax-x,fy=ay-y,a=dx*dx+dy*dy;
  if(!a)return Infinity;const b=2*(fx*dx+fy*dy),c=fx*fx+fy*fy-r*r,disc=b*b-4*a*c;
  if(c<=0)return 0;if(disc<0)return Infinity;
  const t=(-b-Math.sqrt(disc))/(2*a);return t>=0&&t<=1?t:Infinity;
}
function boxHit(ax,ay,bx,by,o){
  let lo=0,hi=1;
  for(const [p,v,min,max] of [[ax,bx-ax,o.x-o.w/2,o.x+o.w/2],[ay,by-ay,o.y-o.h/2,o.y+o.h/2]]){
    if(Math.abs(v)<.0001){if(p<min||p>max)return Infinity;continue;}
    const a=(min-p)/v,b=(max-p)/v;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return Infinity;
  }return lo;
}
function step(state,now,dt){
  const z=zone(state,now),weapons=roundWeapons(state);
  for(const p of state.players){
    if(!p.alive)continue;
    const m=now-p.lastInput<=INPUT_TTL?p.input:{x:0,y:0,fire:false,ax:null,ay:null};
    const dx=m.x*SPEED*dt,dy=m.y*SPEED*dt,ox=p.x,oy=p.y;
    if(state.map.version===ARENA_GEOMETRY_VERSION){const next=slideWalk(state.map,p,dx,dy,BODY);p.x=next.x;p.y=next.y;}
    else{
      if(dx&&segmentWalkable(state.map,p,{x:p.x+dx,y:p.y},BODY))p.x+=dx;
      if(dy&&segmentWalkable(state.map,p,{x:p.x,y:p.y+dy},BODY))p.y+=dy;
    }
    p.vx=(p.x-ox)/dt;p.vy=(p.y-oy)/dt;p.travel+=Math.hypot(p.x-ox,p.y-oy);
    if(m.ax!=null)p.aim=Math.atan2(m.ay,m.ax);
    else if(Math.hypot(p.vx,p.vy)>8)p.aim=Math.atan2(p.vy,p.vx);
    // Pickups have a single authoritative owner. Health and shield items stay
    // until useful; a weapon is only exchanged when the player moves onto it.
    for(let i=state.pickups.length-1;i>=0;i--){
      const v=state.pickups[i];if(d(p,v)>BODY+10)continue;
      if(v.kind==='heal'){if(p.health>=100)continue;p.health=Math.min(100,p.health+36);}
      else if(v.kind==='shield'){if(p.shield>=60)continue;p.shield=Math.min(60,p.shield+30);}
      else if(v.kind==='blast'&&state.rulesVersion===ARENA_RULES_VERSION){if(p.blast)continue;p.blast=1;}
      else if(Object.hasOwn(weapons,v.kind))p.weapon=v.kind;else continue;
      state.pickups.splice(i,1);
    }
    if(z.phase!=='grace'&&d(p,z)>z.r){p.health-=dt*(10+z.stage*2);if(p.health<=0){eliminate(state,p,now);continue;}}
    const w=Object.hasOwn(weapons,p.weapon)?weapons[p.weapon]:null;
    if(w&&m.fire&&now>=p.cooldown&&now>=p.safeUntil&&state.shots.length<100){
      p.cooldown=now+w.cooldown;const vx=Math.cos(p.aim)*w.speed,vy=Math.sin(p.aim)*w.speed;
      // Start at body center so an obstacle between player and muzzle cannot
      // be bypassed. Own-player collision is excluded by ID.
      const shotId=++state.shotSerial;
      state.shots.push({id:shotId,owner:p.id,kind:p.weapon,x:p.x,y:p.y,vx,vy,life:w.range/w.speed,damage:w.damage});
      // A short-lived, capped audio cue ring records actual accepted game
      // shots even if they collide before the next network snapshot.
      recordSound(state,{id:shotId,owner:p.id,kind:p.weapon,x:p.x,y:p.y,time:now});
    }
  }
  const survivors=[];
  for(const s of state.shots){
    const t=Math.min(dt,s.life),x=s.x+s.vx*t,y=s.y+s.vy*t;s.life-=dt;
    let hit=Infinity,target=null;
    for(const o of state.map.obstacles)for(const c of groundColliders(state.map,o)){const k=isRect(c)?boxHit(s.x,s.y,x,y,c):circleHit(s.x,s.y,x,y,c.x,c.y,c.r);if(k<hit){hit=k;target=null;}}
    for(const p of state.players){
      if(!p.alive||p.id===s.owner||now<p.safeUntil)continue;
      const k=circleHit(s.x,s.y,x,y,p.x,p.y,BODY);if(k<hit){hit=k;target=p;}
    }
    if(hit!==Infinity)recordSound(state,{id:++state.shotSerial,owner:s.owner,kind:'impact',x:s.x+(x-s.x)*hit,y:s.y+(y-s.y)*hit,time:now});
    if(target){
      const absorb=Math.min(target.shield,s.damage);target.shield-=absorb;target.health-=s.damage-absorb;
      if(target.health<=0)eliminate(state,target,now,state.players.find(p=>p.id===s.owner));
    }else if(hit===Infinity&&s.life>0&&onIsland(state.map,x,y,0)){s.x=x;s.y=y;survivors.push(s);}
  }
  state.shots=survivors;
  finishIfNeeded(state,now);
}
export function advance(state,now){
  if(!state||state.status!=='running')return;
  const duration=roundDuration(state);
  finishIfNeeded(state,Math.min(now,state.startedAt+duration));
  if(state.status!=='running')return;
  const limit=state.startedAt+duration,target=Math.min(limit,Math.max(state.lastTick,now));
  // A long pause is advanced in fixed steps, never gives a player a huge
  // instantaneous displacement, and never lets a round exceed its immutable time cap.
  while(state.lastTick<target&&state.status==='running'){
    const next=Math.min(target,state.lastTick+50);
    step(state,next,(next-state.lastTick)/1000);state.lastTick=next;
  }
  if(state.status==='running'&&now>=limit)resolveTimeout(state,limit);
}
export function snapshot(state,now){
  if(!state)return null;
  const num=n=>Math.round((n||0)*10)/10;
  const duration=roundDuration(state);
  return {geometryVersion:state.version??1,rulesVersion:state.rulesVersion??1,duration,id:state.id,status:state.status,lobbyEnds:state.lobbyEnds,startedAt:state.startedAt,endedAt:state.endedAt,
    remaining:state.status==='lobby'?Math.max(0,state.lobbyEnds-now):state.status==='running'?Math.max(0,state.startedAt+duration-now):0,
    winner:state.winner,reason:state.reason??null,zone:state.startedAt?zone(state,Math.min(now,state.endedAt||now)):null,now,
    players:state.players.map(p=>({id:p.id,name:p.name,color:p.color,variant:p.variant,champion:p.champion,appearance:p.appearance??null,alive:p.alive,health:Math.max(0,Math.ceil(p.health)),shield:Math.ceil(p.shield),kills:p.kills,
      ...(state.startedAt?{x:num(p.x),y:num(p.y),vx:num(p.vx),vy:num(p.vy),aim:num(p.aim),travel:num(p.travel),weapon:p.weapon,blast:p.blast===1?1:0}:{} )})),
    soundEvents:(state.soundEvents??[]).filter(e=>now-e.time<=900).map(e=>({...e,x:num(e.x),y:num(e.y)})),
    pickups:state.pickups,shots:state.shots.map(s=>({id:s.id,kind:s.kind,x:num(s.x),y:num(s.y),vx:num(s.vx),vy:num(s.vy)})),events:state.events.slice(-12)};
}

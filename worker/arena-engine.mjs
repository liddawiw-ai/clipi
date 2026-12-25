// Clipi's fictional island game. Only this server-side pure simulation decides
// movement, pickups, hits, health, zone damage and results.
export const AX=1500, AY=1120, MAX_PLAYERS=20, MAX_DURATION=180_000, LOBBY_DURATION=90_000;
const CENTER=[AX/2,AY/2], BODY=14, SPEED=158, SPAWN_SAFE_MS=1900, INPUT_TTL=500;
const ZONES=[660,565,445,325,220,128,52];
const PALETTES=['#5dd2d7','#e2a76d','#a69de9','#9fcd77','#e58aa1','#8bb6ee','#e8cf7f','#73c8ab'];
export const WEAPONS={
  pistol: {damage:23, cooldown:310, speed:500, range:355},
  auto: {damage:13, cooldown:130, speed:615, range:345},
  scout: {damage:49,cooldown:840,speed:940,range:545},
};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function seeded(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let t=v;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const pick=(r,list)=>list[Math.floor(r()*list.length)];
export function norm(x,y){let n=Math.hypot(x,y);return n>1?{x:x/n,y:y/n}:{x,y};}
export function islandMap(seed){
  const r=seeded(seed),obstacles=[], decorations=[];
  const safe=(x,y,pad=40)=>((x-CENTER[0])/(692-pad))**2+((y-CENTER[1])/(516-pad))**2<1;
  for(const [x,y] of [[395,302],[1069,305],[1000,803],[460,770],[715,482],[836,642]]){
    const w=82+Math.round(r()*20),h=64+Math.round(r()*18);
    obstacles.push({kind:'house',x,y,w,h,style:Math.floor(r()*3)});
  }
  const clear=(x,y,rad)=>obstacles.every(o=>o.kind==='house'?!(Math.abs(x-o.x)<o.w/2+rad&&Math.abs(y-o.y)<o.h/2+rad):Math.hypot(x-o.x,y-o.y)>o.r+rad);
  for(let i=0;i<105&&obstacles.length<54;i++){
    const x=100+r()*(AX-200),y=80+r()*(AY-160),kind=r()<.64?'tree':'rock',a=kind==='tree'?17+r()*11:14+r()*14;
    if(safe(x,y,a+12)&&clear(x,y,a+25)&&Math.hypot(x-CENTER[0],y-CENTER[1])>75)obstacles.push({kind,x:Math.round(x),y:Math.round(y),r:Math.round(a),style:Math.floor(r()*4)});
  }
  for(let i=0;i<210;i++){const x=65+r()*(AX-130),y=65+r()*(AY-130);if(safe(x,y,12))decorations.push({x:Math.round(x),y:Math.round(y),kind:Math.floor(r()*3),size:2+Math.round(r()*4)});}
  return {w:AX,h:AY,seed,obstacles,decorations};
}
function land(x,y,margin=BODY){return ((x-CENTER[0])/(692-margin))**2+((y-CENTER[1])/(516-margin))**2<=1;}
function blocked(map,x,y,r=BODY){
  return !land(x,y,r)||map.obstacles.some(o=>o.kind==='house'?
    Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(y-o.y)-o.h/2))<r:
    Math.hypot(x-o.x,y-o.y)<o.r+r);
}
function randomFree(map,r,check=()=>true){
  for(let i=0;i<1200;i++){let x=Math.round(75+r()*(AX-150)),y=Math.round(65+r()*(AY-130));if(!blocked(map,x,y)&&check({x,y}))return {x,y};}
  for(let y=160;y<AY-150;y+=40)for(let x=160;x<AX-150;x+=40)if(!blocked(map,x,y)&&check({x,y}))return {x,y};
  return null;
}
function addPickup(state,kind,x,y){state.pickups.push({id:++state.pickupSerial,kind,x:Math.round(x),y:Math.round(y)});}
function nearbyFree(map,r,origin,existing){
  for(let i=0;i<45;i++){
    const a=r()*Math.PI*2,len=28+r()*53,x=origin.x+Math.cos(a)*len,y=origin.y+Math.sin(a)*len;
    if(!blocked(map,x,y,8)&&existing.every(p=>Math.hypot(p.x-x,p.y-y)>24))return{x,y};
  }
  return randomFree(map,r,p=>existing.every(q=>d(p,q)>24));
}
export function makeLobby({id,room,owner,seed,now}){
  return {id,room,owner,seed,status:'lobby',createdAt:now,lobbyEnds:now+LOBBY_DURATION,players:[],pickups:[],pickupSerial:0,shots:[],shotSerial:0,events:[],serial:0,lastTick:now,startedAt:0,endedAt:0,winner:null};
}
export function join(state,{uid,name,visit,id,champion=false},now){
  if(state.status!=='lobby')return 'ROUND_RUNNING';
  const old=state.players.find(p=>p.uid===uid);
  if(old){old.visit=visit;old.name=name;old.champion=champion;return null;}
  if(state.players.length>=MAX_PLAYERS)return 'ROUND_FULL';
  state.players.push({uid,id,visit,name:String(name||'Player').slice(0,60),champion:!!champion,color:PALETTES[state.players.length%PALETTES.length],variant:state.players.length%4,alive:true,joinedAt:now,health:100,shield:0,kills:0});
  return null;
}
export function start(state,now){
  if(state.status!=='lobby'||state.players.length<2)return false;
  const r=seeded(state.seed^0xBEDAB1E),map=islandMap(state.seed),placed=[];
  state.status='running';state.startedAt=state.lastTick=now;state.map=map;
  for(const p of state.players){
    const loc=randomFree(map,r,o=>placed.every(q=>d(o,q)>=105))||randomFree(map,r);
    if(!loc)throw Error('Arena spawn unavailable');
    placed.push(loc);Object.assign(p,loc,{vx:0,vy:0,aim:r()*Math.PI*2,weapon:null,health:100,shield:0,kills:0,alive:true,cooldown:0,lastInput:0,input:{x:0,y:0,fire:false,ax:null,ay:null},travel:0,safeUntil:now+SPAWN_SAFE_MS});
    const gun=nearbyFree(map,r,loc,state.pickups);if(gun)addPickup(state,pick(r,['pistol','auto','scout']),gun.x,gun.y);
  }
  for(let i=0;i<47;i++){
    const spot=randomFree(map,r,p=>state.pickups.every(q=>d(p,q)>=39)&&placed.every(q=>d(p,q)>22));
    if(spot)addPickup(state,pick(r,['pistol','auto','scout','shield','shield','heal','heal']),spot.x,spot.y);
  }
  return true;
}
export function zone(state,now){
  const t=Math.max(0,now-state.startedAt)/30000,i=Math.min(5,Math.floor(t)),f=clamp(t-i,0,1);
  // Between contractions the outline remains still; last 8s of each
  // 30-second stage visually and physically contract toward the next ring.
  const k=clamp((f-.7333333)/.2666667,0,1),r=ZONES[i]+(ZONES[i+1]-ZONES[i])*k;
  const r2=ZONES[i+1], drift=1-r/ZONES[0],x=CENTER[0]+Math.sin(state.seed%110/11)*105*drift,y=CENTER[1]+Math.cos(state.seed%81/9)*85*drift;
  return{x,y,r,next:r2,stage:i+1,until:Math.max(0,30000-((now-state.startedAt)%30000))};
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
  const z=zone(state,now);
  for(const p of state.players){
    if(!p.alive)continue;
    const m=now-p.lastInput<=INPUT_TTL?p.input:{x:0,y:0,fire:false,ax:null,ay:null};
    const dx=m.x*SPEED*dt,dy=m.y*SPEED*dt,ox=p.x,oy=p.y;
    if(!blocked(state.map,p.x+dx,p.y))p.x+=dx;
    if(!blocked(state.map,p.x,p.y+dy))p.y+=dy;
    p.vx=(p.x-ox)/dt;p.vy=(p.y-oy)/dt;p.travel+=Math.hypot(p.x-ox,p.y-oy);
    if(m.ax!=null)p.aim=Math.atan2(m.ay,m.ax);
    else if(Math.hypot(m.x,m.y)>.12)p.aim=Math.atan2(m.y,m.x);
    // Pickups have a single authoritative owner. Health and shield items stay
    // until useful; a weapon is only exchanged when the player moves onto it.
    for(let i=state.pickups.length-1;i>=0;i--){
      const v=state.pickups[i];if(d(p,v)>BODY+10)continue;
      if(v.kind==='heal'){if(p.health>=100)continue;p.health=Math.min(100,p.health+36);}
      else if(v.kind==='shield'){if(p.shield>=60)continue;p.shield=Math.min(60,p.shield+30);}
      else if(Object.hasOwn(WEAPONS,v.kind))p.weapon=v.kind;else continue;
      state.pickups.splice(i,1);
    }
    if(d(p,z)>z.r){p.health-=dt*(10+z.stage*2);if(p.health<=0){eliminate(state,p,now);continue;}}
    const w=WEAPONS[p.weapon];
    if(w&&m.fire&&now>=p.cooldown&&now>=p.safeUntil&&state.shots.length<100){
      p.cooldown=now+w.cooldown;const vx=Math.cos(p.aim)*w.speed,vy=Math.sin(p.aim)*w.speed;
      // Start at body center so an obstacle between player and muzzle cannot
      // be bypassed. Own-player collision is excluded by ID.
      state.shots.push({id:++state.shotSerial,owner:p.id,kind:p.weapon,x:p.x,y:p.y,vx,vy,life:w.range/w.speed,damage:w.damage});
    }
  }
  const survivors=[];
  for(const s of state.shots){
    const t=Math.min(dt,s.life),x=s.x+s.vx*t,y=s.y+s.vy*t;s.life-=dt;
    let hit=Infinity,target=null;
    for(const o of state.map.obstacles){const k=o.kind==='house'?boxHit(s.x,s.y,x,y,o):circleHit(s.x,s.y,x,y,o.x,o.y,o.r);if(k<hit){hit=k;target=null;}}
    for(const p of state.players){
      if(!p.alive||p.id===s.owner||now<p.safeUntil)continue;
      const k=circleHit(s.x,s.y,x,y,p.x,p.y,BODY);if(k<hit){hit=k;target=p;}
    }
    if(target){
      const absorb=Math.min(target.shield,s.damage);target.shield-=absorb;target.health-=s.damage-absorb;
      if(target.health<=0)eliminate(state,target,now,state.players.find(p=>p.id===s.owner));
    }else if(hit===Infinity&&s.life>0&&land(x,y,0)){s.x=x;s.y=y;survivors.push(s);}
  }
  state.shots=survivors;
  finishIfNeeded(state,now);
}
export function advance(state,now){
  if(!state||state.status!=='running')return;
  finishIfNeeded(state,Math.min(now,state.startedAt+MAX_DURATION));
  if(state.status!=='running')return;
  const limit=state.startedAt+MAX_DURATION,target=Math.min(limit,Math.max(state.lastTick,now));
  // A long pause is advanced in fixed steps, never gives a player a huge
  // instantaneous displacement, and never lets the round exceed 3 minutes.
  while(state.lastTick<target&&state.status==='running'){
    const next=Math.min(target,state.lastTick+50);
    step(state,next,(next-state.lastTick)/1000);state.lastTick=next;
  }
  if(state.status==='running'&&now>=limit)resolveTimeout(state,limit);
}
export function snapshot(state,now){
  if(!state)return null;
  const num=n=>Math.round((n||0)*10)/10;
  return {id:state.id,status:state.status,lobbyEnds:state.lobbyEnds,startedAt:state.startedAt,endedAt:state.endedAt,
    remaining:state.status==='lobby'?Math.max(0,state.lobbyEnds-now):state.status==='running'?Math.max(0,state.startedAt+MAX_DURATION-now):0,
    winner:state.winner,reason:state.reason??null,zone:state.startedAt?zone(state,Math.min(now,state.endedAt||now)):null,now,
    players:state.players.map(p=>({id:p.id,name:p.name,color:p.color,variant:p.variant,champion:p.champion,alive:p.alive,health:Math.max(0,Math.ceil(p.health)),shield:Math.ceil(p.shield),kills:p.kills,
      ...(state.startedAt?{x:num(p.x),y:num(p.y),vx:num(p.vx),vy:num(p.vy),aim:num(p.aim),travel:num(p.travel),weapon:p.weapon}:{} )})),
    pickups:state.pickups,shots:state.shots.map(s=>({id:s.id,kind:s.kind,x:num(s.x),y:num(s.y),vx:num(s.vx),vy:num(s.vy)})),events:state.events.slice(-12)};
}

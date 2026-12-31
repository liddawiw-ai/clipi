// Casual online game rooms, no payment, currency, profile XP or durable leaderboard.
// Server owns time, participant identity, damage, respawns and round results.
// The game client retains map collision and hit detection; claims are sanity-checked.
// This is deliberately not a competitive anti-cheat service.
const CAP=4,ROOMS=6,ROUND=180000,IDLE=20000,WAIT=120000,RESPAWN=2500,PROTECT=1500,LIMIT=10,DAILY_WRITES=2000;
// Bound accepted mutations across reused room slots, about 12,000 room-row mutations per UTC day.
const day=now=>Math.floor(now/86400000);
const used=(state,now)=>state?.budgetDay===day(now)?state.budgetUsed||0:0;
const SPAWNS=[[0,.05,-50.5,Math.PI/2],[53.5,.05,-40.5,Math.PI/2],[-41,.05,23,-165*Math.PI/180],[-27,.05,53.5,-Math.PI/2]];
const uuid=/^[a-f0-9-]{36}$/;
const int=(x)=>Number.isSafeInteger(x)&&x>=0;
const finite=(n)=>typeof n==='number'&&Number.isFinite(n);
const vec=(p)=>Array.isArray(p)&&p.length===3&&p.every(finite);
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const angle=(v)=>Math.atan2(Math.sin(v),Math.cos(v));
const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status,code)=>{throw Object.assign(new Error(code),{status,code})};
const changes=r=>Number(r.meta?.changes??r.changes??0);
function spawn(p,now){
 const [x,y,z,yaw]=SPAWNS[(p.slot+p.generation)%CAP];
 Object.assign(p,{pos:[x,y,z],yaw,pitch:0,health:100,protectedUntil:now+PROTECT,deadUntil:0,lastMove:now,lastHit:0,started:true,crouch:0,shotSeq:p.shotSeq||0});
}
function clean(r,now){
 r.members=r.members.filter(p=>p.seen+IDLE>now);
 if(r.phase==='live'){
   if(now>=r.endsAt||r.members.some(p=>p.kills>=LIMIT)){r.phase='ended';r.finishedAt=now}
   else if(r.hadTwo&&r.members.length<2){r.phase='ended';r.finishedAt=now}
 }
 if(r.phase==='waiting'&&now-r.createdAt>=WAIT){r.phase='ended';r.finishedAt=now}
 if(r.phase==='waiting'&&r.members.length>=2){r.phase='live';r.endsAt=now+ROUND;r.hadTwo=true}
 if(r.phase==='live') for(const p of r.members)if(p.started&&!p.health&&p.deadUntil<=now){p.generation++;spawn(p,now)}
}
function snapshot(r,who,now,extra={}){
 const self=r.members.find(p=>p.account===who.id);
 if(!self)fail(404,'room_closed');
 return {room:r.id,self:self.id,selfSequence:self.seq,phase:r.phase,players:r.members.map(p=>({id:p.id,name:p.name,slot:p.slot,started:p.started,health:p.health,pos:p.pos,yaw:p.yaw,pitch:p.pitch,crouch:p.crouch,generation:p.generation,kills:p.kills,deaths:p.deaths,shotSeq:p.shotSeq,protectedUntil:p.protectedUntil,deadUntil:p.deadUntil})),count:r.members.length,capacity:CAP,remaining:r.phase==='live'?Math.max(0,r.endsAt-now):r.phase==='waiting'?ROUND:0,now,events:(r.events||[]).slice(-20),...extra};
}
async function cas(db,row,state,now){
 const count=used(state,now);
 if(count>=DAILY_WRITES)return 0;
 state.budgetDay=day(now);state.budgetUsed=count+1;
 if(state.budgetUsed>=DAILY_WRITES){state.phase='ended';state.finishedAt=now}
 const expiry=state.phase==='ended'?(state.finishedAt||now)+30000:state.phase==='waiting'?state.createdAt+WAIT+30000:state.endsAt+30000;
 return changes(await db.prepare('UPDATE clipi_fps_rooms SET state_json=?,version=version+1,expires_at=? WHERE id=? AND version=?').bind(JSON.stringify(state),expiry,row.id,row.version).run());
}
async function join(db,who,now){
 // Only six fixed rows ever exist. Strip expired participants and events on next join,
 // retaining only daily quota counters; never expose the stored account hash.
 await db.prepare(`UPDATE clipi_fps_rooms SET version=version+1,state_json=json_object('id',id,'phase','ended','members',json('[]'),'events',json('[]'),'budgetDay',?,'budgetUsed',MIN(?,CASE WHEN json_extract(state_json,'$.budgetDay')=? THEN COALESCE(json_extract(state_json,'$.budgetUsed'),0)+1 ELSE 1 END)) WHERE expires_at<=? AND json_array_length(json_extract(state_json,'$.members'))>0`).bind(day(now),DAILY_WRITES,day(now),now).run();
 for(let attempts=0;attempts<8;attempts++){
   const {results=[]}=await db.prepare('SELECT id,version,state_json,expires_at FROM clipi_fps_rooms ORDER BY id LIMIT ?').bind(ROOMS).all();
   const all=results.map(row=>({row,r:JSON.parse(row.state_json)}));
   const candidates=all.filter(({row})=>row.expires_at>now);
   for(const {row,r} of candidates){
     clean(r,now);const existing=r.members.find(p=>p.account===who.id);
     if(existing&&r.members.every(p=>!who.blocked.has(p.account))&&r.phase!=='ended'&&used(r,now)<DAILY_WRITES){if(now-existing.seen<350)return snapshot(r,who,now);existing.seen=now;if(await cas(db,row,r,now))return snapshot(r,who,now);break}
   }
   const available=candidates.find(({r})=>r.members.every(p=>!who.blocked.has(p.account))&&r.phase!=='ended'&&used(r,now)<DAILY_WRITES&&r.members.length<CAP&&(r.phase==='waiting'||r.endsAt-now>60000));
   const participant=(r)=>({account:who.id,id:crypto.randomUUID(),name:String(who.username||who.name||'Player').slice(0,50),slot:[0,1,2,3].find(n=>!r.members.some(p=>p.slot===n)),seen:now,started:false,health:0,pos:[0,0,0],yaw:0,pitch:0,crouch:0,kills:0,deaths:0,generation:0,seq:0,lastTick:0,shotSeq:0,protectedUntil:0,deadUntil:0});
   if(available){
     const {row,r}=available;
     // Re-read on a conflicting join; never lose another client's entry.
     if(r.members.some(p=>p.account===who.id))continue;
     r.members.push(participant(r));clean(r,now);
     if(await cas(db,row,r,now))return snapshot(r,who,now);
     continue;
   }
   // Six deterministic slots are a hard concurrency and quota cap.
   for(let slot=1;slot<=ROOMS;slot++){
     const id='public-'+slot;if(candidates.some(c=>c.row.id===id))continue;
     const previous=all.find(c=>c.row.id===id),count=used(previous?.r,now);
     if(count>=DAILY_WRITES)continue;
     const r={id,phase:'waiting',members:[],createdAt:now,events:[],eventSerial:0,budgetDay:day(now),budgetUsed:count+1};
     r.members.push(participant(r));
     const n=changes(await db.prepare('INSERT INTO clipi_fps_rooms(id,version,state_json,expires_at) VALUES(?,1,?,?) ON CONFLICT(id) DO UPDATE SET version=clipi_fps_rooms.version+1,state_json=excluded.state_json,expires_at=excluded.expires_at WHERE clipi_fps_rooms.expires_at<=? AND clipi_fps_rooms.version=?').bind(id,JSON.stringify(r),now+WAIT+30000,now,previous?.row.version??0).run());
     if(n)return snapshot(r,who,now);
   }
   if(candidates.length>=ROOMS||all.length>=ROOMS&&all.every(c=>c.row.expires_at>now||used(c.r,now)>=DAILY_WRITES))fail(409,'rooms_full');
 }
 fail(503,'busy');
}
function pose(p,data,now){
 const v=data?.pos;
 if(!vec(v)||Math.abs(v[0])>61||Math.abs(v[2])>61||v[1]<-.5||v[1]>20||!finite(data.yaw)||!finite(data.pitch))return false;
 const elapsed=Math.min(4,Math.max(.1,(now-p.lastMove)/1000));
 if(dist(p.pos,v)>elapsed*13+1.4)return false;
 p.pos=v.map(n=>Math.round(n*1000)/1000);
 p.yaw=angle(data.yaw);p.pitch=Math.max(-1.56,Math.min(1.56,data.pitch));p.crouch=data.crouch===true?1:0;p.lastMove=now;return true;
}
function hit(r,p,claim,now){
 if(!p.lastFired||now-p.lastFired>1500||!claim||typeof claim!=='object'||!uuid.test(claim.target)||!vec(claim.origin)||!vec(claim.point)||!vec(claim.dir)||!p.health||p.protectedUntil>now||p.lastHit+500>now)return;
 const t=r.members.find(q=>q.id===claim.target&&q.id!==p.id);
 if(!t?.started||!t.health||t.protectedUntil>now)return;
 // Reject impossible location / direction / target; no client-submitted damage.
 // Local engine performs exact map collision and hit test. Network jitter gets a small allowance.
 if(dist(claim.origin,[p.pos[0],p.pos[1]+1.55,p.pos[2]])>3.2)return;
 if(dist(claim.point,[t.pos[0],t.pos[1]+1.05,t.pos[2]])>4.2)return;
 const d=claim.point.map((v,i)=>v-claim.origin[i]),len=Math.hypot(...d),norm=Math.hypot(...claim.dir);
 if(len<.1||len>120||norm<.95||norm>1.05||d.reduce((sum,v,i)=>sum+v*claim.dir[i],0)/(len*norm)<.89)return;
 p.lastHit=now;t.health=Math.max(0,t.health-25);
 const killed=t.health===0;
 if(killed){p.kills++;t.deaths++;t.deadUntil=now+RESPAWN;}
 r.events.push({n:++r.eventSerial,attacker:p.id,target:t.id,killed,damage:25});
 r.events=r.events.slice(-20);
}
async function memberAction(db,who,body,action,now){
 if(!/^public-[1-6]$/.test(body.room||''))fail(400,'invalid_room');
 for(let attempts=0;attempts<8;attempts++){
   const row=await db.prepare('SELECT id,version,state_json FROM clipi_fps_rooms WHERE id=? AND expires_at>?').bind(body.room,now).first();
   if(!row)fail(404,'room_closed');
   const r=JSON.parse(row.state_json),p=r.members.find(q=>q.account===who.id);
   if(!p||p.seen+IDLE<=now)fail(404,'room_closed');
   if(action!=='leave'&&r.members.some(other=>who.blocked.has(other.account)))fail(404,'room_closed');
   // A frozen finished room is read-only; neither late game ticks nor repeated leaves can spend quota.
   if(r.phase==='ended'||used(r,now)>=DAILY_WRITES){if(action==='leave')return {ok:true};r.phase='ended';return snapshot(r,who,now)}
   if(action==='leave'){
     r.members=r.members.filter(q=>q!==p);clean(r,now);
     if(!r.members.length){r.phase='ended';r.finishedAt=now;}
     if(await cas(db,row,r,now))return {ok:true};
     continue;
   }
   clean(r,now);
   if(!int(body.seq)||body.seq<1)fail(400,'invalid_sequence');
   if(body.seq<=p.seq||now-p.lastTick<350)return snapshot(r,who,now);
   p.seq=body.seq;p.seen=now;p.lastTick=now;
   let corrected=false;
   if(r.phase==='live'&&body.play===true){
     if(!p.started){spawn(p,now)}
     else if(p.health){
       // Never accept state from the preceding life after a server respawn.
       if(body.generation===p.generation){corrected=body.pose!=null&&!pose(p,body.pose,now);if(!corrected){if(body.fired===true){p.shotSeq++;p.lastFired=now;}hit(r,p,body.hit,now);}}
     }
   }
   clean(r,now);
   if(await cas(db,row,r,now))return snapshot(r,who,now,{corrected});
 }
 fail(503,'busy');
}
export const clipiFpsSchema='CREATE TABLE IF NOT EXISTS clipi_fps_rooms (id TEXT PRIMARY KEY,version INTEGER NOT NULL,state_json TEXT NOT NULL,expires_at INTEGER NOT NULL)';
const digest=async uid=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('clipi-fps:'+uid))),b=>b.toString(16).padStart(2,'0')).join('');
export async function clipiFpsAccount({q,env,uid,input,verified,mobile,clock=Date.now}){
 try{
  if(!verified||mobile||env.PI_GIFTS_NETWORK!=='mainnet'||env.CLIPI_ARENA_ENABLED!=='1'||!uid?.startsWith('pi:')||input.accountUid!==uid)return json({error:'signin'},403);
  if(!await q(`SELECT 1 FROM public_numbers WHERE uid=? AND cost=0 AND NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid=?)`,uid,uid).first())return json({error:'signin'},403);
  const {action,body}=input;
  if(!['join','tick','leave'].includes(action)||!body||typeof body!=='object'||Array.isArray(body)||JSON.stringify(body).length>3000)return json({error:'invalid_request'},400);
  const profile=await q('SELECT name FROM short_profile WHERE uid=?',uid).first();
  const blocks=(await q('SELECT CASE WHEN uid=? THEN peer ELSE uid END AS peer FROM direct_block WHERE blocked=1 AND (uid=? OR peer=?)',uid,uid,uid).all()).results||[];
  const who={id:await digest(uid),name:String(profile?.name||'Player').slice(0,50),blocked:new Set(await Promise.all(blocks.map(b=>digest(b.peer))))};
  // The existing authenticated Clipi Pi path performs admission/suspension
  // checks before invoking this operation. No iframe token or account UID is exposed.
  return json(action==='join'?await join(env.PI_GIFTS_DB,who,clock()):await memberAction(env.PI_GIFTS_DB,who,body,action,clock()));
 }catch(e){if(e.status)return json({error:e.code},e.status);console.error('Clipi FPS online:',e.name);return json({error:'unavailable'},503)}
}

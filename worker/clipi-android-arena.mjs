import {androidUid,androidArcadeEligible as eligible} from './android-arcade-progress.mjs';
import {publicArenaSchema,publicArenaRoom,publicQueueOperation,publicMember,publicMembers,publicPairBlocked} from './android-arena-public.mjs';
import {ARENA_GEOMETRY_VERSION} from '../pi-web/arena-world.mjs';
import {makeLobby,join,start,leave,cancel,input,stopInput,advance,snapshot,finishIfNeeded,roundDuration,useBlast} from './arena-engine.mjs';
import {isOwnerClosedRoom} from './owner-admin.mjs';
import {suspendedAccounts} from './moderation.mjs';
import {arenaProfileSchema,arenaSelection,arenaProfileOperation,recordArenaMatch} from './android-arena-profile.mjs';
import {normalizeArenaSelection} from '../pi-web/arena-catalog.mjs';

export const androidArenaRoomOps=['androidArenaTicket','androidArenaLeaderboard','androidArenaProfile','androidArenaEquip','androidArenaInviteChoices','androidArenaInvite'];
export const arenaSchema=[
  ...arenaProfileSchema,
  publicArenaSchema,
  'CREATE TABLE IF NOT EXISTS android_arena_active(room TEXT PRIMARY KEY,round TEXT NOT NULL,status TEXT NOT NULL,until_ms INTEGER NOT NULL,winner TEXT,events TEXT NOT NULL DEFAULT \'[]\')',
  'CREATE TABLE IF NOT EXISTS android_arena_wins(round TEXT PRIMARY KEY,uid TEXT NOT NULL,name TEXT NOT NULL,ended_ms INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS android_arena_wins_week ON android_arena_wins(ended_ms,uid)',
  'CREATE INDEX IF NOT EXISTS android_arena_wins_title ON android_arena_wins(uid,ended_ms)'
];
export const arenaEnabled=env=>env.PI_GIFTS_NETWORK==='mainnet'&&env.CLIPI_ANDROID_ARENA_ENABLED==='1'&&!!env.CLIPI_ANDROID_ARENA;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const err=(code,status=409)=>json({error:code},status);
const roomPattern=/^[A-Za-z0-9_-]{1,128}$/;
const visitPattern=/^[a-f0-9-]{36}$/;
const ticketPattern=/^clipi-arena-ticket\.([a-f0-9-]{36})$/;
export function weekStart(now){const date=new Date(now);return Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()-((date.getUTCDay()+6)%7));}
export async function arenaSummary(q,room,now){
  const row=await q('SELECT round,status,until_ms,winner,events FROM android_arena_active WHERE room=? AND until_ms>?',room,now).first();
  return row?{id:row.round,status:row.status,until:row.until_ms,winner:row.winner||null,events:JSON.parse(row.events)}:null;
}
async function title(q,uid,now){const row=await q('SELECT MAX(ended_ms) AS ended FROM android_arena_wins WHERE uid=? AND ended_ms>?',uid,now-86400000).first();return row?.ended?row.ended+86400000:0;}
export async function arenaLeaderboard(q,uid,now){
  const week=weekStart(now);
  const {results}=await q(`SELECT (SELECT name FROM android_arena_wins n WHERE n.uid=w.uid ORDER BY ended_ms DESC,round DESC LIMIT 1) AS name,
    COUNT(*) AS wins,MAX(ended_ms) AS lastWin FROM android_arena_wins w WHERE ended_ms>=? AND ${eligible('w.uid')} GROUP BY uid ORDER BY wins DESC,lastWin DESC,uid LIMIT 25`,week).all();
  return {week,until:week+7*86400000,titleUntil:await title(q,uid,now),leaders:results.map(({name,wins},i)=>({name,wins,rank:i+1}))};
}
export async function roomArenaOperation({env,q,input,room,user,host,ownerUid,type,member,mobile,now,attested=false}){
  if(!arenaEnabled(env)||!mobile||!attested||!androidUid(user)||!androidUid(ownerUid)||(room==='clipi-admin-help'||room.startsWith('android-arena-public-'))||!['audio','video'].includes(type))return err('ARENA_UNAVAILABLE',403);
  if(!member||member.banned||member.visit!==input.session||member.seen<now-90||!visitPattern.test(input.session))return err('ARENA_VISIT',403);
  if(!ownerUid||!await q(`SELECT 1 FROM room_member m WHERE room=? AND uid=? AND banned=0 AND seen>=? AND ${eligible('m.uid')}`,room,ownerUid,now-90).first())return err('ARENA_ROOM_ENDED',410);
  if(!await q(`SELECT 1 FROM registration_access r WHERE r.uid=? AND ${eligible('r.uid')}`,user).first()||await q('SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer=?) OR (uid=? AND peer=?))',user,ownerUid,ownerUid,user).first())return err('ARENA_UNAVAILABLE',403);
  if(input.op==='androidArenaLeaderboard')return json(await arenaLeaderboard(q,user,Date.now()));
  if(['androidArenaProfile','androidArenaEquip','androidArenaInviteChoices','androidArenaInvite'].includes(input.op)){
    const result=await arenaProfileOperation({q,room,user,input});
    if(input.op==='androidArenaEquip'&&result.ok){
      const lobby=await arenaSummary(q,room,Date.now());
      if(lobby?.status==='lobby'){
        const {selection}=await result.clone().json();
        try{const stub=env.CLIPI_ANDROID_ARENA.get(env.CLIPI_ANDROID_ARENA.idFromName(room));
          await stub.fetch('https://arena.internal/appearance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,round:lobby.id,uid:user,visit:member.visit,appearance:selection})});
        }catch{/* Saved cosmetics take effect on the next ticket if the lobby is no longer available. */}
      }
    }
    return result;
  }
  if(input.op!=='androidArenaTicket'||typeof input.create!=='boolean')return err('ARENA_INVALID',400);
  if(input.create&&!host)return err('ARENA_HOST_ONLY',403);
  if(input.geometryVersion!==ARENA_GEOMETRY_VERSION)return err('ARENA_UPDATE_REQUIRED',409);
  // Public transport has no authority to create a lobby or choose an identity.
  // Only the existing authenticated room admission path can mint this ticket.
  const stub=env.CLIPI_ANDROID_ARENA.get(env.CLIPI_ANDROID_ARENA.idFromName(room));
  return stub.fetch('https://arena.internal/ticket',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({room,owner:ownerUid,uid:user,visit:member.visit,name:member.name,create:input.create,geometryVersion:input.geometryVersion,appearance:await arenaSelection(q,user),champion:(await title(q,user,Date.now()))>0})});
}
export async function arenaSocketRoute(request,env){
  const u=new URL(request.url),m=/^\/android-arena\/socket\/([A-Za-z0-9_-]{1,128})$/.exec(u.pathname);
  if(!arenaEnabled(env)||!m||request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return err('ARENA_UNAVAILABLE',404);
  // Only the dedicated local Android game WebView. The ticket is one-use, short-lived, and scoped to a specific room.
  const origin=request.headers.get('Origin');
  if(origin!=='https://clipi-arcade.androidplatform.net')return err('ARENA_FORBIDDEN',403);
  if(!request.headers.get('Sec-WebSocket-Protocol')?.split(',').map(s=>s.trim()).some(s=>ticketPattern.test(s)))return err('ARENA_TICKET',401);
  return env.CLIPI_ANDROID_ARENA.get(env.CLIPI_ANDROID_ARENA.idFromName(m[1])).fetch(new Request('https://arena.internal/socket',request));
}
const WIRE='clipi-arena.v2',MAX_SOCKETS=200,CHECK_MEMBERS_MS=4000,RESULT_MS=60000;
const now=()=>Date.now();
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const makeId=()=>crypto.randomUUID().replace(/-/g,'').slice(0,16);

export class ClipiAndroidArena {
  constructor(ctx,env){
    this.ctx=ctx;this.env=env;this.state=null;this.sockets=new Map();this.tickets=new Map();this.issued=new Map();
    this.timer=null;this.work=Promise.resolve();this.broadcastCount=0;this.savedAt=0;this.checkedAt=0;this.lastStatus=null;this.lastSerial=-1;
    ctx.blockConcurrencyWhile(async()=>{
      this.state=await ctx.storage.get('round')||null;
      for(const ws of ctx.getWebSockets()){
        const a=ws.deserializeAttachment();
        if(!a?.uid){try{ws.close(1008,'Invalid session')}catch{};continue;}
        this.sockets.set(a.uid,{...a,ws,rateAt:now(),rate:0,inputAt:0,closed:false,mapRound:null});
      }
      if(this.state){this.lastStatus=this.state.publishedStatus??null;this.lastSerial=this.state.publishedSerial??-1;}
      if(this.state?.status==='running')this.arm();
    });
  }
  q(sql,...args){return this.env.PI_GIFTS_DB.prepare(sql).bind(...args);}
  queue(fn){const work=this.work.then(fn);this.work=work.catch(()=>{});return work;}
  async fetch(request){
    try{return await this.queue(async()=>{
      if(!arenaEnabled(this.env))return err('ARENA_UNAVAILABLE',403);
      const path=new URL(request.url).pathname;
      if(path==='/public-queue'&&request.method==='POST'&&!this.state){
        const result=await publicQueueOperation(this.q.bind(this),this.env.PI_GIFTS_DB,await request.json());
        if(!await this.ctx.storage.get('publicQueueCleanup')){
          await this.ctx.storage.put('publicQueueCleanup',true);await this.ctx.storage.setAlarm(now()+45000);
        }
        return result;
      }
      if(path==='/ticket'&&request.method==='POST')return this.ticket(await request.json());
      if(path==='/appearance'&&request.method==='POST')return this.updateAppearance(await request.json());
      if(path==='/socket'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket')return this.connect(request);
      return err('ARENA_UNAVAILABLE',404);
    });}catch(e){console.warn('Clipi arena connection unavailable',e?.name);return err('ARENA_RETRY',503);}
  }
  async ticket(t){
    if(!t||!roomPattern.test(t.room)||!androidUid(t.uid)||!androidUid(t.owner)||!visitPattern.test(t.visit)||typeof t.name!=='string'||typeof t.owner!=='string'||typeof t.create!=='boolean')return err('ARENA_INVALID',400);
    const standalone=t.standalone===true&&publicArenaRoom(t.room);
    if(t.room==='android-arena-public-matchmaker'||publicArenaRoom(t.room)!==standalone)return err('ARENA_FORBIDDEN',403);
    if(t.create&&t.uid!==t.owner&&!standalone)return err('ARENA_HOST_ONLY',403);
    if(t.geometryVersion!==ARENA_GEOMETRY_VERSION)return err('ARENA_UPDATE_REQUIRED',409);
    const time=now();
    if(this.state&&(this.state.room!==t.room||this.state.owner!==t.owner))return err('ARENA_FORBIDDEN',403);
    await this.update(time);
    if(t.create&&(!this.state||!standalone&&this.state.status==='finished'&&time-this.state.endedAt>=10000)){
      for(const old of this.sockets.values())if(old.geometryVersion!==ARENA_GEOMETRY_VERSION)this.drop(old,1001,'Arena upgraded');
      this.state=makeLobby({id:standalone?t.room:crypto.randomUUID(),room:t.room,owner:t.owner,seed:seed(),now:time});
      this.state.standalone=standalone;
      this.lastStatus=null;this.lastSerial=-1;this.checkedAt=0;this.savedAt=0;
      await this.persist(time,true); // lobby visible on ordinary room polls
      this.broadcast(true);
    }
    if(!this.state||this.state.status==='finished'&&time-this.state.endedAt>RESULT_MS)return err('ARENA_NO_ROUND',404);
    if(this.state.status==='finished'&&t.create&&!standalone)return err('ARENA_RESULT',409);
    if((this.issued.get(t.uid)||0)>time-400)return err('ARENA_RETRY',429);
    this.issued.set(t.uid,time);this.pruneTickets(time);
    if(this.tickets.size>=300|| (await this.ctx.storage.list({prefix:'ticket:',limit:300})).size>=300)return err('ARENA_BUSY',429);
    if(this.state.version!==ARENA_GEOMETRY_VERSION)return err('ARENA_UPDATE_REQUIRED',409);
    const key=crypto.randomUUID();
    const ticket={...t,expires:time+25000,round:this.state.id};
    this.tickets.set(key,ticket);await this.ctx.storage.put('ticket:'+key,ticket);
    this.arm();
    return json({ticket:key,round:this.state.id});
  }
  async updateAppearance(t){
    if(!t||this.state?.status!=='lobby'||this.state.room!==t.room||this.state.id!==t.round||typeof t.uid!=='string'||!visitPattern.test(t.visit))return err('ARENA_NO_ROUND',404);
    const time=now(),member=this.state.standalone?await publicMember(this.q.bind(this),t.uid,t.room,t.visit,time):await this.q(`SELECT 1 FROM room_member m WHERE room=? AND uid=? AND visit=? AND banned=0 AND seen>=? AND ${eligible('m.uid')}`,t.room,t.uid,t.visit,Math.floor(time/1000)-90).first();
    if(!member)return err('ARENA_VISIT',403);
    const appearance=normalizeArenaSelection(t.appearance),p=this.state.players.find(p=>p.uid===t.uid&&p.visit===t.visit),s=this.sockets.get(t.uid);
    if(s?.visit===t.visit){s.appearance=appearance;s.ws.serializeAttachment({uid:s.uid,visit:s.visit,geometryVersion:s.geometryVersion,name:s.name,champion:s.champion,id:s.id,appearance});}
    if(p){p.appearance=appearance;await this.persist(time,true);this.broadcast();}
    return json({ok:true});
  }
  pruneTickets(time){for(const [k,v] of this.tickets)if(v.expires<=time)this.tickets.delete(k);
    for(const [k,v] of this.issued)if(v<time-30000)this.issued.delete(k);}
  async connect(request){
    const prot=(request.headers.get('Sec-WebSocket-Protocol')||'').split(',').map(v=>v.trim());
    const key=prot.map(s=>ticketPattern.exec(s)?.[1]).find(Boolean);
    if(!key)return err('ARENA_TICKET',401);
    const t=this.tickets.get(key)||await this.ctx.storage.get('ticket:'+key);this.tickets.delete(key);await this.ctx.storage.delete('ticket:'+key);
    if(!prot.includes(WIRE)||!t||t.geometryVersion!==ARENA_GEOMETRY_VERSION||this.state?.version!==ARENA_GEOMETRY_VERSION||t.expires<now()||t.round!==this.state?.id)return err('ARENA_TICKET',401);
    // Admission may have changed since ticket mint (ban, visit replacement).
    const m=this.state.standalone?await publicMember(this.q.bind(this),t.uid,t.room,t.visit,now()):await this.q(`SELECT m.visit,m.name,m.banned,m.seen FROM room_member m WHERE room=? AND uid=? AND ${eligible('m.uid')}`,t.room,t.uid).first();
    if(!m||m.visit!==t.visit||m.banned||(!this.state.standalone&&m.seen<Math.floor(now()/1000)-90))return err('ARENA_VISIT',403);
    if(this.sockets.size>=MAX_SOCKETS&&!this.sockets.has(t.uid))return err('ARENA_BUSY',429);
    const previous=this.sockets.get(t.uid);if(previous)this.drop(previous,4001,'New connection');
    const [client,server]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(server);
    // Public game IDs are unrelated to account IDs. Reconnection keeps the seat.
    const existing=this.state.players.find(p=>p.uid===t.uid);
    if(existing){existing.visit=t.visit;existing.name=m.name;stopInput(this.state,t.uid,t.visit);}
    const s={ws:server,uid:t.uid,visit:t.visit,geometryVersion:t.geometryVersion,name:m.name,champion:t.champion,appearance:normalizeArenaSelection(t.appearance),id:existing?.id||makeId(),rateAt:now(),rate:0,inputAt:0,closed:false,mapRound:null};
    this.sockets.set(t.uid,s);
    server.serializeAttachment({uid:s.uid,visit:s.visit,geometryVersion:s.geometryVersion,name:s.name,champion:s.champion,id:s.id,appearance:s.appearance});
    this.send(s,{kind:'hello',geometryVersion:ARENA_GEOMETRY_VERSION,you:s.id,host:s.uid===this.state.owner});
    if(this.state.standalone&&this.state.status==='lobby'){
      join(this.state,s,now());
      if(this.state.players.filter(p=>this.sockets.has(p.uid)).length>=2)this.state.publicStartAt??=now()+5000;
      await this.persist(now(),true);this.broadcast();
    }
    this.sendState(s,true);this.arm();
    return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':WIRE}});
  }
  // Hibernated sockets wake only for messages, alarms or new join tickets.
  // No continuously billed lobby timer. An active round alone uses the 10Hz loop.
  sessionFor(ws){const a=ws.deserializeAttachment();const s=a&&this.sockets.get(a.uid);return s?.ws===ws?s:null;}
  async webSocketMessage(ws,value){
    const s=this.sessionFor(ws);if(!s)return;const arrived=now();
    if(typeof value!=='string'||value.length>900){this.drop(s,1008,'Invalid message');return;}
    if(arrived-s.rateAt>=1000){s.rateAt=arrived;s.rate=0;}
    if(++s.rate>30){if(s.rate>90)this.drop(s,1008,'Rate limit');return;}
    await this.queue(()=>this.command(s,value,arrived)).catch(()=>this.send(s,{kind:'error',code:'ARENA_RETRY'}));
  }
  webSocketClose(ws){this.drop(this.sessionFor(ws));}
  webSocketError(ws){this.drop(this.sessionFor(ws));}
  async alarm(){
    await this.queue(async()=>{
      if(!this.state&&await this.ctx.storage.get('publicQueueCleanup')){
        await this.q('DELETE FROM android_arena_queue WHERE seen_ms<?',now()-45000).run();
        if(await this.q('SELECT 1 FROM android_arena_queue LIMIT 1').first())await this.ctx.storage.setAlarm(now()+45000);
        else await this.ctx.storage.delete('publicQueueCleanup');
        return;
      }
      try{
        const before=this.state?.status,serial=this.state?.serial;
        await this.update(now());
        if(this.state&&(this.state.status!=='running'||before!==this.state.status||serial!==this.state.serial))this.broadcast(before!==this.state.status);
        // Expired one-use tickets are removed even after an object hibernates.
        for(const [key,ticket] of await this.ctx.storage.list({prefix:'ticket:',limit:350}))if(ticket.expires<now())await this.ctx.storage.delete(key);
      }finally{this.arm();}
    });
  }
  send(s,data){
    if(s.closed)return false;
    try{if(s.ws.bufferedAmount>192000){this.drop(s,1013,'Slow connection');return false;}s.ws.send(JSON.stringify(data));return true;}
    catch{this.drop(s);return false;}
  }
  sendState(s,full=false,data=null){
    if(!this.state)return;
    if(s.mapRound!==this.state.id||full){
      const map=this.state.map;
      if(map){this.send(s,{kind:'map',round:this.state.id,map});s.mapRound=this.state.id;}
      else s.mapRound=null;
    }
    const snap=data||snapshot(this.state,now());
    this.send(s,{kind:'state',state:snap});
  }
  broadcast(full=false){
    if(!this.state)return;
    const data=snapshot(this.state,now());
    for(const s of this.sockets.values()){
      const playing=this.state.status==='running'&&this.state.players.some(p=>p.uid===s.uid&&p.alive);
      if(full||this.state.status!=='running'||playing||this.broadcastCount%2===0)this.sendState(s,full,data);
    }this.broadcastCount++;
  }
  drop(s,code=1000,reason='Disconnected'){
    if(!s||s.closed)return;
    s.closed=true;
    if(this.sockets.get(s.uid)===s){this.sockets.delete(s.uid);stopInput(this.state,s.uid,s.visit);}
    try{s.ws.close(code,reason);}catch{}
  }
  async command(s,value,arrived){
    if(s.closed||this.sockets.get(s.uid)!==s||!this.state)return;
    let m;try{m=JSON.parse(value);}catch{return;}
    if(!m||m.round!==this.state.id)return;
    const time=now();
    if(this.state.status==='running')advance(this.state,time);
    const reject=code=>this.send(s,{kind:'error',code});
    if(m.op==='input'){
      const player=this.state.players.find(p=>p.uid===s.uid&&p.visit===s.visit);
      const stopping=(m.x===0&&m.y===0&&!!(player?.input?.x||player?.input?.y))||(m.fire===false&&player?.input?.fire===true);
      if(!stopping&&(time-arrived>500||arrived-s.inputAt<47))return;
      s.inputAt=arrived;
      input(this.state,s.uid,s.visit,m,time);return;
    }
    if(m.op==='blast'){
      if(time-arrived>500||!useBlast(this.state,s.uid,s.visit,time))return;
    }else if(m.op==='join'){
      const code=join(this.state,s,time);if(code)return reject(code);
    }else if(m.op==='leave'){
      leave(this.state,s.uid,s.visit,time);
    }else if(m.op==='start'){
      if(this.state.standalone||s.uid!==this.state.owner)return reject('ARENA_HOST_ONLY');
      await this.checkMembers(time);
      if(!start(this.state,time))return reject('ARENA_NEED_PLAYERS');
      this.lastSerial=-1;
    }else if(m.op==='cancel'){
      if(this.state.standalone||s.uid!==this.state.owner||this.state.status!=='lobby')return reject('ARENA_HOST_ONLY');
      cancel(this.state,time);
    }else if(m.op==='ping')return this.send(s,{kind:'pong'});
    else return reject('ARENA_INVALID');
    await this.persist(time,true);this.broadcast(m.op==='start');this.arm();
  }
  async checkMembers(time){
    if(!this.state||this.state.status==='finished')return;
    const room=this.state.room,cutoff=Math.floor(time/1000)-90,q=this.q.bind(this);
    const rows=this.state.standalone?await publicMembers(q,room,time):(await q(`SELECT m.uid,m.visit,m.seen,m.banned FROM room_member m WHERE m.room=? AND m.seen>=? AND m.banned=0 AND ${eligible('m.uid')}`,room,cutoff).all()).results;
    const map=new Map(rows.map(v=>[v.uid,v]));
    if(!this.state.standalone){
      const blocks=(await q('SELECT uid,peer FROM direct_block WHERE blocked=1 AND (uid=? OR peer=?)',this.state.owner,this.state.owner).all()).results;
      for(const b of blocks)map.delete(b.uid===this.state.owner?b.peer:b.uid);
    }
    if(this.state.standalone?await publicPairBlocked(q,room):(!map.has(this.state.owner)||await isOwnerClosedRoom(q,room))){
      cancel(this.state,time);
      return;
    }
    for(const s of this.sockets.values())if(map.get(s.uid)?.visit!==s.visit)this.drop(s,1008,'Room access ended');
    for(const p of [...this.state.players]){
      const valid=map.get(p.uid)?.visit===p.visit;
      if(!valid)leave(this.state,p.uid,p.visit,time,false);
      else if(!this.sockets.has(p.uid)){
        // Reconnect grace prevents a brief radio drop from forfeiting the
        // game; a disconnected or backgrounded player cannot keep firing.
        p.offlineSince??=time;
        if(time-p.offlineSince>=14000)leave(this.state,p.uid,p.visit,time,false);
      }else delete p.offlineSince;
    }
    finishIfNeeded(this.state,time);
    if(this.sockets.size===0&&this.tickets.size===0){
      this.emptySince??=time;
      if(time-this.emptySince>=16000&&this.state.status!=='finished')cancel(this.state,time);
    }else this.emptySince=null;
    this.checkedAt=time;
  }
  async persist(time,force=false){
    const st=this.state;if(!st)return;
    const statusChanged=this.lastStatus!==st.status,eventsChanged=this.lastSerial!==st.serial;
    if(force||statusChanged||eventsChanged||time-this.savedAt>=2200){
      await this.ctx.storage.put('round',st);this.savedAt=time;
    }
    if(statusChanged||eventsChanged){
      const winner=st.players.find(p=>p.id===st.winner);
      // A single idempotent write makes the title and weekly win survive
      // retries/restarts without awarding anything with monetary value.
      if(st.status==='finished'&&winner){
        const valid=st.standalone?await publicMember(this.q.bind(this),winner.uid,st.room,winner.visit,time):await this.q(`SELECT 1 FROM room_member m WHERE room=? AND uid=? AND visit=? AND banned=0 AND seen>=? AND ${eligible('m.uid')}`,st.room,winner.uid,winner.visit,Math.floor(time/1000)-90).first();
        if(valid&&!((await suspendedAccounts(this.q.bind(this),this.env.CLIPI_OWNER_UID,winner.uid)).length)){
          await this.env.PI_GIFTS_DB.batch([
            this.q(`INSERT OR IGNORE INTO android_arena_wins(round,uid,name,ended_ms) SELECT ?,?,?,? FROM registration_access r WHERE r.uid=? AND ${eligible('r.uid')}`,st.id,winner.uid,winner.name,st.endedAt,winner.uid),
            this.q(`DELETE FROM android_arena_wins WHERE ended_ms<? OR NOT ${eligible('android_arena_wins.uid')}`,time-8*86400000)
          ]);
          if(!await this.q('SELECT 1 FROM android_arena_wins WHERE round=? AND uid=?',st.id,winner.uid).first()){st.winner=null;st.reason='cancelled';st.events=st.events.filter(e=>e.type!=='win');await this.ctx.storage.put('round',st);}
        }else{st.winner=null;st.reason='cancelled';st.events=st.events.filter(e=>e.type!=='win');await this.ctx.storage.put('round',st);}
      }
      if(st.status==='finished')await recordArenaMatch(this.env.PI_GIFTS_DB,this.q.bind(this),st);
      const result=st.players.find(p=>p.id===st.winner);
      const until=st.status==='lobby'?st.lobbyEnds+30000:st.status==='running'?st.startedAt+roundDuration(st)+RESULT_MS:st.endedAt+RESULT_MS;
      await this.q(`INSERT INTO android_arena_active(room,round,status,until_ms,winner,events) VALUES(?,?,?,?,?,?)
        ON CONFLICT(room) DO UPDATE SET round=excluded.round,status=excluded.status,until_ms=excluded.until_ms,winner=excluded.winner,events=excluded.events`,
        st.room,st.id,st.status,until,result?.name||null,JSON.stringify(st.events.slice(-8))).run();
      this.lastStatus=st.status;this.lastSerial=st.serial;st.publishedStatus=st.status;st.publishedSerial=st.serial;await this.ctx.storage.put('round',st);
    }
  }
  async update(time){
    const st=this.state;if(!st)return;
    if(!arenaEnabled(this.env)){
      for(const socket of this.sockets.values())this.drop(socket,1001,'Arena disabled');
      this.tickets.clear();this.issued.clear();await this.q('DELETE FROM android_arena_active WHERE room=? AND round=?',st.room,st.id).run();
      await this.ctx.storage.deleteAll();this.state=null;this.lastStatus=null;this.lastSerial=-1;return;
    }
    this.pruneTickets(time);
    if(st.status!=='finished'&&time-this.checkedAt>=CHECK_MEMBERS_MS){
      try{await this.checkMembers(time);}
      catch(e){
        // Fail closed; no simulation or winner on unverifiable room access.
        cancel(st,time);console.warn('Clipi arena membership check failed',e?.name);
      }
    }
    if(st.status==='lobby'&&st.standalone){
      const online=st.players.filter(p=>this.sockets.has(p.uid));
      if(online.length<2)delete st.publicStartAt;
      else st.publicStartAt??=time+5000;
      if(st.publicStartAt&&time>=st.publicStartAt){await this.checkMembers(time);if(st.status==='lobby'){st.players=st.players.filter(p=>this.sockets.has(p.uid));if(!start(st,time))delete st.publicStartAt;}}
      else if(time>=st.lobbyEnds)cancel(st,time);
    }else if(st.status==='lobby'&&time>=st.lobbyEnds){if(!start(st,st.lobbyEnds))cancel(st,time);}
    if(st.status==='running')advance(st,time);
    await this.persist(time);
    if(st.status==='finished'&&time-st.endedAt>=RESULT_MS){
      for(const s of this.sockets.values())this.drop(s,1000,'Round ended');
      if(st.standalone)await this.q('DELETE FROM android_arena_queue WHERE room=?',st.room).run();
      this.tickets.clear();this.issued.clear();await this.q('DELETE FROM android_arena_active WHERE room=? AND round=?',st.room,st.id).run();await this.ctx.storage.deleteAll();this.state=null;
      this.lastStatus=null;this.lastSerial=-1;
    }
  }
  arm(){
    if(!this.state)return;
    if(this.state.status!=='running'){
      if(this.timer){clearTimeout(this.timer);this.timer=null;}
      const due=this.state.status==='lobby'?Math.min(now()+CHECK_MEMBERS_MS,this.state.lobbyEnds,this.state.publicStartAt||Infinity):this.state.endedAt+RESULT_MS;
      this.ctx.storage.setAlarm(Math.max(now()+50,due)).catch(()=>{});
      return;
    }
    if(this.timer)return;
    this.timer=setTimeout(()=>{
      this.timer=null;
      this.queue(async()=>{
        try{await this.update(now());this.broadcast();}
        catch(e){console.warn('Clipi arena update failed',e?.name);}
        finally{this.arm();}
      }).catch(()=>{});
    },100);
  }
}

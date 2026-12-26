// Android-only matchmaking; no Pi identity or cross-edition queue access.
export const androidArenaAccountOps=['androidArenaPublicProfile','androidArenaPublicEquip','androidArenaPublicLeaderboard','androidArenaPublicQueue','androidArenaPublicTicket','androidArenaInviteInbox','androidArenaInviteDismiss'];
import {androidUid,androidArcadeEligible as eligible} from "./android-arcade-progress.mjs";
// No broadcast/room membership, public account IDs, payments or microphone.
export const PUBLIC_ARENA_PREFIX='android-arena-public-';
export const publicArenaSchema="CREATE TABLE IF NOT EXISTS android_arena_queue(uid TEXT PRIMARY KEY,visit TEXT NOT NULL,name TEXT NOT NULL,seen_ms INTEGER NOT NULL,room TEXT,owner TEXT)";
export const publicArenaDeletionSchema="CREATE TRIGGER IF NOT EXISTS android_arena_queue_delete AFTER INSERT ON support_case WHEN NEW.kind='deletion' AND NEW.uid NOT LIKE 'pi:%' BEGIN DELETE FROM android_arena_queue WHERE uid=NEW.uid; END";
export const publicArenaRoom=room=>typeof room==='string'&&/^android-arena-public-[a-f0-9-]{36}$/.test(room);
const visitPattern=/^[a-f0-9-]{36}$/;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function publicMember(q,uid,room,visit,time){
 return q(`SELECT m.uid,m.visit,m.name,m.owner FROM android_arena_queue m WHERE m.uid=? AND m.room=? AND m.visit=? AND m.seen_ms>=? AND ${eligible('m.uid')}`,uid,room,visit,time-45000).first();
}
export async function publicMembers(q,room,time){
 return (await q(`SELECT m.uid,m.visit,m.name FROM android_arena_queue m WHERE m.room=? AND m.seen_ms>=? AND ${eligible('m.uid')}`,room,time-45000).all()).results;
}
export async function publicPairBlocked(q,room){
 return !!await q(`SELECT 1 FROM android_arena_queue a JOIN android_arena_queue b ON b.room=a.room AND b.uid<>a.uid WHERE a.room=? AND EXISTS(SELECT 1 FROM direct_block d WHERE d.blocked=1 AND ((d.uid=a.uid AND d.peer=b.uid) OR (d.uid=b.uid AND d.peer=a.uid))) LIMIT 1`,room).first();
}
// Single matchmaking Durable Object serializes all requests; D1 stores only
// short-lived admission leases. Pair compatibility is checked both ways.
export async function publicQueueOperation(q,db,t,time=Date.now()){
 if(!androidUid(t?.uid)||!visitPattern.test(t.visit)||!['join','poll','cancel'].includes(t.action))return json({error:'ARENA_INVALID'},400);
 const uid=t.uid;
 await q('DELETE FROM android_arena_queue WHERE seen_ms<?',time-45000).run();
 if(!await q(`SELECT 1 FROM registration_access n WHERE n.uid=? AND ${eligible('n.uid')}`,uid).first())return json({error:'ARENA_UNAVAILABLE'},403);
 let current=await q('SELECT * FROM android_arena_queue WHERE uid=?',uid).first();
 if(t.action==='cancel'){
  await q('DELETE FROM android_arena_queue WHERE uid=? AND visit=?',uid,t.visit).run();
  return json({status:'idle'});
 }
 if(current&&current.visit!==t.visit)return json({error:'ARENA_BUSY'},409);
 if(t.action==='join'&&!current){
  const p=await q('SELECT name FROM short_profile WHERE uid=?',uid).first();
  await q('INSERT INTO android_arena_queue(uid,visit,name,seen_ms) VALUES(?,?,?,?)',uid,t.visit,String(p?.name||'Clipi').slice(0,60),time).run();
 }else if(!current)return json({status:'idle'});
 else await q('UPDATE android_arena_queue SET seen_ms=? WHERE uid=? AND visit=?',time,uid,t.visit).run();
 current=await q('SELECT * FROM android_arena_queue WHERE uid=?',uid).first();
 if(current?.room)return json({status:'matched',room:current.room,round:current.room});
 const rows=(await q(`SELECT m.uid FROM android_arena_queue m WHERE m.room IS NULL AND m.seen_ms>=? AND ${eligible('m.uid')} ORDER BY m.seen_ms,m.uid LIMIT 60`,time-15000).all()).results;
 const selected=[uid];
 for(const row of rows){
  if(row.uid===uid||selected.length>=20)continue;
  const blocks=await q(`SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer IN (SELECT value FROM json_each(?))) OR (peer=? AND uid IN (SELECT value FROM json_each(?)))) LIMIT 1`,row.uid,JSON.stringify(selected),row.uid,JSON.stringify(selected)).first();
  if(!blocks)selected.push(row.uid);
 }
 if(selected.length<2)return json({status:'waiting'});
 const room=PUBLIC_ARENA_PREFIX+crypto.randomUUID(),owner=selected[0];
 await db.batch(selected.map(player=>q('UPDATE android_arena_queue SET room=?,owner=? WHERE uid=? AND room IS NULL',room,owner,player)));
 return json({status:'matched',room,round:room});
}
export async function standaloneArenaAccount({q,env,uid,input,verified,mobile,arenaEnabled,arenaLeaderboard,arenaProfileOperation,arenaSelection,geometryVersion,arenaInvitationInbox,dismissArenaInvitation}){
 if(!verified||!mobile||!androidUid(uid)||!arenaEnabled(env)||input.accountUid!==uid)return json({error:'ARENA_UNAVAILABLE'},403);
 if(!await q(`SELECT 1 FROM registration_access n WHERE n.uid=? AND ${eligible('n.uid')}`,uid).first())return json({error:'ARENA_UNAVAILABLE'},403);
 if(input.op==='androidArenaInviteInbox')return json({invites:await arenaInvitationInbox(q,uid)});
 if(input.op==='androidArenaInviteDismiss')return await dismissArenaInvitation(q,uid,input)?json({ok:true}):json({error:'ARENA_INVALID'},400);
 if(input.op==='androidArenaPublicProfile')return arenaProfileOperation({q,room:'',user:uid,input:{op:'androidArenaProfile'}});
 if(input.op==='androidArenaPublicEquip'){
  const result=await arenaProfileOperation({q,room:'',user:uid,input:{...input,op:'androidArenaEquip'}});
  if(result.ok&&visitPattern.test(input.visit)){
   const m=await q('SELECT room FROM android_arena_queue WHERE uid=? AND visit=?',uid,input.visit).first();
   if(publicArenaRoom(m?.room))try{
    const {selection}=await result.clone().json(),stub=env.CLIPI_ANDROID_ARENA.get(env.CLIPI_ANDROID_ARENA.idFromName(m.room));
    await stub.fetch('https://arena.internal/appearance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:m.room,round:m.room,uid,visit:input.visit,appearance:selection})});
   }catch{}
  }
  return result;
 }
 if(input.op==='androidArenaPublicLeaderboard')return json(await arenaLeaderboard(q,uid,Date.now()));
 if(!visitPattern.test(input.visit))return json({error:'ARENA_INVALID'},400);
 if(input.op==='androidArenaPublicQueue'){
  const stub=env.CLIPI_ANDROID_ARENA.get(env.CLIPI_ANDROID_ARENA.idFromName('android-arena-public-matchmaker'));
  return stub.fetch('https://arena.internal/public-queue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,visit:input.visit,action:input.action})});
 }
 if(input.op!=='androidArenaPublicTicket'||!publicArenaRoom(input.room)||input.geometryVersion!==geometryVersion)return json({error:'ARENA_INVALID'},400);
 const m=await publicMember(q,uid,input.room,input.visit,Date.now());
 if(!m||await publicPairBlocked(q,input.room))return json({error:'ARENA_VISIT'},403);
 const stub=env.CLIPI_ANDROID_ARENA.get(env.CLIPI_ANDROID_ARENA.idFromName(input.room));
 return stub.fetch('https://arena.internal/ticket',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:input.room,owner:m.owner,uid,visit:m.visit,name:m.name,create:true,standalone:true,geometryVersion,appearance:await arenaSelection(q,uid),champion:(await arenaLeaderboard(q,uid,Date.now())).titleUntil>0})});
}

// Standalone matchmaking, private to verified registered Clipi Pi accounts.
// No broadcast/room membership, public account IDs, payments or microphone.
export const PUBLIC_ARENA_PREFIX='arena-public-';
export const publicArenaSchema="CREATE TABLE IF NOT EXISTS clipi_arena_queue(uid TEXT PRIMARY KEY,visit TEXT NOT NULL,name TEXT NOT NULL,seen_ms INTEGER NOT NULL,room TEXT,owner TEXT)";
export const publicArenaDeletionSchema="CREATE TRIGGER IF NOT EXISTS clipi_arena_queue_delete AFTER INSERT ON pi_account_deletion BEGIN DELETE FROM clipi_arena_queue WHERE uid=NEW.uid; END";
export const publicArenaRoom=room=>typeof room==='string'&&/^arena-public-[a-f0-9-]{36}$/.test(room);
const visitPattern=/^[a-f0-9-]{36}$/;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const eligible=uid=>`EXISTS(SELECT 1 FROM public_numbers n WHERE n.uid=${uid} AND n.cost=0) AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=${uid}) AND NOT EXISTS(SELECT 1 FROM case_action c WHERE c.target=${uid} AND c.action='suspend' AND c.lifted_by IS NULL) AND NOT EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=${uid} AND (f.expires IS NULL OR f.expires>unixepoch()))`;
export async function publicMember(q,uid,room,visit,time){
 return q(`SELECT m.uid,m.visit,m.name,m.owner FROM clipi_arena_queue m WHERE m.uid=? AND m.room=? AND m.visit=? AND m.seen_ms>=? AND ${eligible('m.uid')}`,uid,room,visit,time-45000).first();
}
export async function publicMembers(q,room,time){
 return (await q(`SELECT m.uid,m.visit,m.name FROM clipi_arena_queue m WHERE m.room=? AND m.seen_ms>=? AND ${eligible('m.uid')}`,room,time-45000).all()).results;
}
export async function publicPairBlocked(q,room){
 return !!await q(`SELECT 1 FROM clipi_arena_queue a JOIN clipi_arena_queue b ON b.room=a.room AND b.uid<>a.uid WHERE a.room=? AND EXISTS(SELECT 1 FROM direct_block d WHERE d.blocked=1 AND ((d.uid=a.uid AND d.peer=b.uid) OR (d.uid=b.uid AND d.peer=a.uid))) LIMIT 1`,room).first();
}
// Single matchmaking Durable Object serializes all requests; D1 stores only
// short-lived admission leases. Pair compatibility is checked both ways.
export async function publicQueueOperation(q,db,t,time=Date.now()){
 if(!t?.uid?.startsWith('pi:')||!visitPattern.test(t.visit)||!['join','poll','cancel','practice'].includes(t.action))return json({error:'ARENA_INVALID'},400);
 const uid=t.uid;
 await q('DELETE FROM clipi_arena_queue WHERE seen_ms<?',time-45000).run();
 if(!await q(`SELECT 1 FROM public_numbers n WHERE n.uid=? AND n.cost=0 AND ${eligible('n.uid')}`,uid).first())return json({error:'ARENA_UNAVAILABLE'},403);
 let current=await q('SELECT * FROM clipi_arena_queue WHERE uid=?',uid).first();
 if(t.action==='cancel'){
  await q('DELETE FROM clipi_arena_queue WHERE uid=? AND visit=?',uid,t.visit).run();
  return json({status:'idle'});
 }
 if(current&&current.visit!==t.visit)return json({error:'ARENA_BUSY'},409);
 if(t.action==='join'&&!current){
  const p=await q('SELECT name FROM short_profile WHERE uid=?',uid).first();
  await q('INSERT INTO clipi_arena_queue(uid,visit,name,seen_ms) VALUES(?,?,?,?)',uid,t.visit,String(p?.name||'Clipi').slice(0,60),time).run();
 }else if(!current)return json({status:'idle'});
 else await q('UPDATE clipi_arena_queue SET seen_ms=? WHERE uid=? AND visit=?',time,uid,t.visit).run();
 current=await q('SELECT * FROM clipi_arena_queue WHERE uid=?',uid).first();
 if(current?.room)return json({status:'matched',room:current.room,round:current.room});
 const rows=(await q(`SELECT m.uid FROM clipi_arena_queue m WHERE m.room IS NULL AND m.seen_ms>=? AND ${eligible('m.uid')} ORDER BY m.seen_ms,m.uid LIMIT 60`,time-15000).all()).results;
 const selected=[uid];
 for(const row of rows){
  if(row.uid===uid||selected.length>=20)continue;
  const blocks=await q(`SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer IN (SELECT value FROM json_each(?))) OR (peer=? AND uid IN (SELECT value FROM json_each(?)))) LIMIT 1`,row.uid,JSON.stringify(selected),row.uid,JSON.stringify(selected)).first();
  if(!blocks)selected.push(row.uid);
 }
 if(selected.length<2){
  // After a short client search, release only its own unmatched lease.
  // This runs in the serialized matchmaker: a real pair always wins.
  // Practice itself is browser-local and never occupies a ranked room.
  if(t.action==='practice'){
   await q('DELETE FROM clipi_arena_queue WHERE uid=? AND visit=? AND room IS NULL',uid,t.visit).run();
   return json({status:'practice'});
  }
  return json({status:'waiting'});
 }
 const room=PUBLIC_ARENA_PREFIX+crypto.randomUUID(),owner=selected[0];
 await db.batch(selected.map(player=>q('UPDATE clipi_arena_queue SET room=?,owner=? WHERE uid=? AND room IS NULL',room,owner,player)));
 return json({status:'matched',room,round:room});
}
export async function standaloneArenaAccount({q,env,uid,input,verified,mobile,arenaEnabled,arenaLeaderboard,arenaProfileOperation,arenaSelection,geometryVersion}){
 if(!verified||mobile||!uid.startsWith('pi:')||!arenaEnabled(env)||input.accountUid!==uid)return json({error:'ARENA_UNAVAILABLE'},403);
 if(!await q(`SELECT 1 FROM public_numbers n WHERE n.uid=? AND n.cost=0 AND ${eligible('n.uid')}`,uid).first())return json({error:'ARENA_UNAVAILABLE'},403);
 if(input.op==='arenaPublicProfile')return arenaProfileOperation({q,room:'',user:uid,input:{op:'arenaProfile'}});
 if(input.op==='arenaPublicEquip'){
  const result=await arenaProfileOperation({q,room:'',user:uid,input:{...input,op:'arenaEquip'}});
  if(result.ok&&visitPattern.test(input.visit)){
   const m=await q('SELECT room FROM clipi_arena_queue WHERE uid=? AND visit=?',uid,input.visit).first();
   if(publicArenaRoom(m?.room))try{
    const {selection}=await result.clone().json(),stub=env.CLIPI_ARENA.get(env.CLIPI_ARENA.idFromName(m.room));
    await stub.fetch('https://arena.internal/appearance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:m.room,round:m.room,uid,visit:input.visit,appearance:selection})});
   }catch{}
  }
  return result;
 }
 if(input.op==='arenaPublicLeaderboard')return json(await arenaLeaderboard(q,uid,Date.now()));
 if(!visitPattern.test(input.visit))return json({error:'ARENA_INVALID'},400);
 if(input.op==='arenaPublicQueue'){
  const stub=env.CLIPI_ARENA.get(env.CLIPI_ARENA.idFromName('arena-public-matchmaker'));
  return stub.fetch('https://arena.internal/public-queue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,visit:input.visit,action:input.action})});
 }
 if(input.op!=='arenaPublicTicket'||!publicArenaRoom(input.room)||input.geometryVersion!==geometryVersion)return json({error:'ARENA_INVALID'},400);
 const m=await publicMember(q,uid,input.room,input.visit,Date.now());
 if(!m||await publicPairBlocked(q,input.room))return json({error:'ARENA_VISIT'},403);
 const stub=env.CLIPI_ARENA.get(env.CLIPI_ARENA.idFromName(input.room));
 return stub.fetch('https://arena.internal/ticket',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:input.room,owner:m.owner,uid,visit:m.visit,name:m.name,create:true,standalone:true,geometryVersion,appearance:await arenaSelection(q,uid),champion:(await arenaLeaderboard(q,uid,Date.now())).titleUntil>0})});
}

// Arena-only non-monetary player progress and explicit friend invitations.
import {normalizeArenaSelection,arenaCatalogItem} from '../pi-web/arena-catalog.mjs';

export const arenaProfileSchema=[
  "CREATE TABLE IF NOT EXISTS clipi_arena_profile(uid TEXT PRIMARY KEY NOT NULL, equipped TEXT NOT NULL DEFAULT '{}', updated_ms INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS clipi_arena_match(round TEXT NOT NULL,uid TEXT NOT NULL,ended_ms INTEGER NOT NULL,won INTEGER NOT NULL,drawn INTEGER NOT NULL,kills INTEGER NOT NULL,survived_ms INTEGER NOT NULL,players INTEGER NOT NULL,PRIMARY KEY(round,uid))",
  'CREATE INDEX IF NOT EXISTS clipi_arena_match_player ON clipi_arena_match(uid,ended_ms DESC)',
  'CREATE TABLE IF NOT EXISTS clipi_arena_invite(round TEXT NOT NULL,room TEXT NOT NULL,recipient TEXT NOT NULL,sender TEXT NOT NULL,created_ms INTEGER NOT NULL,dismissed INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(round,recipient))',
  'CREATE INDEX IF NOT EXISTS clipi_arena_invite_inbox ON clipi_arena_invite(recipient,dismissed,created_ms DESC)',
  'CREATE INDEX IF NOT EXISTS clipi_arena_invite_sender ON clipi_arena_invite(sender,created_ms DESC)'
];
// Registered after the existing moderation schema in roomStore. No private
// game profiles or invitation references remain after an account deletion.
export const arenaProfileDeletionSchema=`CREATE TRIGGER IF NOT EXISTS clipi_arena_delete_private AFTER INSERT ON pi_account_deletion BEGIN
  DELETE FROM clipi_arena_profile WHERE uid=NEW.uid;
  DELETE FROM clipi_arena_match WHERE uid=NEW.uid;
  DELETE FROM clipi_arena_invite WHERE recipient=NEW.uid OR sender=NEW.uid;
  DELETE FROM clipi_arena_wins WHERE uid=NEW.uid;
END`;

const piUid=uid=>typeof uid==='string'&&/^pi:[^\s]{1,124}$/.test(uid);
const roundId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(value);
const privateJson=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const err=(error,status=409)=>privateJson({error},status);
const eligible=uid=>`(${uid} LIKE 'pi:%' AND EXISTS(SELECT 1 FROM public_numbers n WHERE n.uid=${uid} AND n.cost=0)
  AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=${uid})
  AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.target=${uid} AND a.action='suspend' AND a.lifted_by IS NULL)
  AND NOT EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=${uid} AND (f.expires IS NULL OR f.expires>unixepoch())))`;
const friendship=(sender,recipient)=>`EXISTS(SELECT 1 FROM visible_short_follow fa JOIN visible_short_follow fb ON fb.viewer=fa.owner AND fb.owner=fa.viewer WHERE fa.viewer=${sender} AND fa.owner=${recipient})
  AND NOT EXISTS(SELECT 1 FROM direct_block blocked_pair WHERE blocked_pair.blocked=1 AND ((blocked_pair.uid=${sender} AND blocked_pair.peer=${recipient}) OR (blocked_pair.uid=${recipient} AND blocked_pair.peer=${sender})))`;

export async function arenaSelection(q,uid){
  const row=await q('SELECT equipped FROM clipi_arena_profile WHERE uid=?',uid).first();
  let saved=null;try{saved=JSON.parse(row?.equipped||'{}')}catch{}
  return normalizeArenaSelection(saved);
}
export function arenaAchievements(stats){
  return [
    {id:'first-round',progress:Math.min(1,stats.matches),target:1},
    {id:'first-win',progress:Math.min(1,stats.wins),target:1},
    {id:'five-wins',progress:Math.min(5,stats.wins),target:5},
    {id:'twenty-eliminations',progress:Math.min(20,stats.eliminations),target:20},
    {id:'ten-rounds',progress:Math.min(10,stats.matches),target:10}
  ].map(item=>({...item,unlocked:item.progress>=item.target}));
}
export async function arenaPlayerProfile(q,uid){
  const [selection,stats,history]=await Promise.all([
    arenaSelection(q,uid),
    q('SELECT COUNT(*) AS matches,COALESCE(SUM(won),0) AS wins,COALESCE(SUM(drawn),0) AS draws,COALESCE(SUM(kills),0) AS eliminations,COALESCE(MAX(kills),0) AS bestEliminations,COALESCE(MAX(survived_ms),0) AS bestSurvivalMs FROM clipi_arena_match WHERE uid=?',uid).first(),
    q('SELECT ended_ms AS endedAt,won,drawn,kills AS eliminations,survived_ms AS survivedMs,players FROM clipi_arena_match WHERE uid=? ORDER BY ended_ms DESC,round DESC LIMIT 20',uid).all()
  ]);
  return {selection,stats:{...stats,winRate:stats.matches?Math.round(stats.wins*100/stats.matches):0},achievements:arenaAchievements(stats),history:history.results.map(row=>({...row,result:row.won?'win':row.drawn?'draw':'loss'}))};
}
export async function arenaEquip(q,uid,input){
  if(typeof input.category!=='string'||typeof input.id!=='string'||!arenaCatalogItem(input.category,input.id))return err('ARENA_INVALID',400);
  // Change exactly one cosmetic ID atomically, never accept a full client- or
  // account-supplied profile; simultaneous device changes merge safely.
  const updated=await q(`INSERT INTO clipi_arena_profile(uid,equipped,updated_ms)
    SELECT ?,json_set('{}',?,?),? WHERE NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=?)
    ON CONFLICT(uid) DO UPDATE SET equipped=json_set(CASE WHEN json_valid(equipped) THEN equipped ELSE '{}' END,?,?),updated_ms=excluded.updated_ms`,
    uid,'$.'+input.category,input.id,Date.now(),uid,'$.'+input.category,input.id).run();
  if(!updated.meta.changes)return err('ARENA_UNAVAILABLE',403);
  return privateJson({selection:await arenaSelection(q,uid)});
}
export async function recordArenaMatch(db,q,state){
  // This function is reached only after authoritative room simulation ends;
  // no client endpoint writes stats. Cancelled or unstarted games are not
  // credited, and a stable round/UID primary key makes retries idempotent.
  if(state.status!=='finished'||!state.startedAt||state.reason==='cancelled'||state.players.length<2)return;
  const end=state.endedAt,started=state.startedAt,total=state.players.length;
  const outs=new Map(state.events.filter(e=>e.type==='out').map(e=>[e.player,e.time]));
  const statements=state.players.filter(p=>piUid(p.uid)).map(p=>q(`INSERT OR IGNORE INTO clipi_arena_match(round,uid,ended_ms,won,drawn,kills,survived_ms,players)
    SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=?)`,state.id,p.uid,end,Number(p.id===state.winner),Number(!state.winner),Math.max(0,Math.min(total-1,p.kills||0)),Math.max(0,Math.min(end-started,(outs.get(p.id)??end)-started)),total,p.uid));
  if(statements.length)await db.batch(statements);
}
async function currentLobby(q,room,round,time){
  if(!roundId(round))return null;
  // Lobby summaries live for thirty additional seconds; select only actual
  // joining time, never an ended or in-progress round.
  return q("SELECT 1 FROM clipi_arena_active WHERE room=? AND round=? AND status='lobby' AND until_ms>?",room,round,time+30000).first();
}
export async function arenaFriendInvites(q,room,uid,input,time=Date.now()){
  if(!piUid(uid)||!await q(`SELECT 1 FROM public_numbers actor WHERE actor.uid=? AND actor.cost=0 AND ${eligible('actor.uid')}`,uid).first())return err('ARENA_UNAVAILABLE',403);
  if(!await currentLobby(q,room,input.round,time))return err('ARENA_NO_ROUND',404);
  if(input.op==='arenaInviteChoices'){
    const after=input.after??'';
    if(typeof after!=='string'||after.length>128)return err('ARENA_INVALID',400);
    const {results}=await q(`SELECT a.owner AS uid,COALESCE(NULLIF(p.name,''),'Clipi') AS name,
      EXISTS(SELECT 1 FROM clipi_arena_invite i WHERE i.round=? AND i.recipient=a.owner) AS invited
      FROM visible_short_follow a LEFT JOIN short_profile p ON p.uid=a.owner
      WHERE a.viewer=? AND a.owner<>a.viewer AND a.owner>? AND ${eligible('a.owner')}
      AND ${friendship('a.viewer','a.owner')}
      AND NOT EXISTS(SELECT 1 FROM room_member m WHERE m.room=? AND m.uid=a.owner AND (m.banned=1 OR m.seen>=?))
      ORDER BY a.owner LIMIT 31`,input.round,uid,after,room,Math.floor(time/1000)-90).all();
    const friends=results.slice(0,30).map(row=>({...row,invited:!!row.invited}));
    return privateJson({friends,next:results.length>30?friends.at(-1).uid:null});
  }
  if(!piUid(input.uid)||input.uid===uid||('uids' in input))return err('ARENA_INVALID',400);
  // One explicit recipient per click. In one statement recheck friendship,
  // blocks, registration, moderation, room/lobby eligibility and rate cap.
  const inserted=await q(`INSERT OR IGNORE INTO clipi_arena_invite(round,room,recipient,sender,created_ms)
    SELECT ?,?,n.uid,?,? FROM public_numbers n WHERE n.uid=? AND n.cost=0 AND ${eligible('n.uid')}
    AND ${friendship('?','n.uid')}
    AND NOT EXISTS(SELECT 1 FROM room_member m WHERE m.room=? AND m.uid=n.uid AND (m.banned=1 OR m.seen>=?))
    AND EXISTS(SELECT 1 FROM clipi_arena_active a WHERE a.room=? AND a.round=? AND a.status='lobby' AND a.until_ms>?)
    AND (SELECT COUNT(*) FROM clipi_arena_invite i WHERE i.sender=? AND i.created_ms>?)<12
    AND EXISTS(SELECT 1 FROM room_member m WHERE m.room=? AND m.uid=? AND m.visit=? AND m.banned=0 AND m.seen>=?)`,
    input.round,room,uid,time,input.uid,uid,uid,uid,room,Math.floor(time/1000)-90,room,input.round,time+30000,uid,time-60000,room,uid,input.session,Math.floor(time/1000)-90).run();
  if(inserted.meta.changes){
    // Keep at most one day of expired invitations; active round state and
    // match history are separate. This is not an external push mechanism.
    await q('DELETE FROM clipi_arena_invite WHERE created_ms<?',time-86400000).run();
    return privateJson({sent:true});
  }
  const exists=await q('SELECT 1 FROM clipi_arena_invite WHERE round=? AND recipient=? AND sender=?',input.round,input.uid,uid).first();
  return exists?privateJson({sent:true,duplicate:true}):err('ARENA_INVITE_UNAVAILABLE',403);
}
export async function arenaInvitationInbox(q,uid,time=Date.now()){
  if(!piUid(uid))return [];
  const {results}=await q(`SELECT i.round,i.room,i.sender,COALESCE(NULLIF(p.name,''),NULLIF(m.name,''),'Clipi') AS name,i.created_ms AS created
    FROM clipi_arena_invite i JOIN clipi_arena_active a ON a.room=i.room AND a.round=i.round AND a.status='lobby' AND a.until_ms>?
    JOIN room_host h ON h.room=i.room JOIN room_member host ON host.room=i.room AND host.uid=h.uid AND host.banned=0 AND host.seen>=?
    JOIN room_member m ON m.room=i.room AND m.uid=i.sender AND m.banned=0 AND m.seen>=?
    LEFT JOIN short_profile p ON p.uid=i.sender
    WHERE i.recipient=? AND i.dismissed=0 AND ${eligible('i.sender')} AND ${eligible('i.recipient')}
    AND ${friendship('i.sender','i.recipient')}
    AND NOT EXISTS(SELECT 1 FROM room_member me WHERE me.room=i.room AND me.uid=i.recipient AND me.banned=1)
    ORDER BY i.created_ms DESC,i.round LIMIT 30`,time+30000,Math.floor(time/1000)-90,Math.floor(time/1000)-90,uid).all();
  return results.map(row=>({...row,title:'Clipi Arena · ساحة كليبي',arena:true}));
}
export async function dismissArenaInvitation(q,uid,input){
  if(!piUid(uid)||!roundId(input.round)||typeof input.room!=='string'||input.room.length>128)return false;
  await q('UPDATE clipi_arena_invite SET dismissed=1 WHERE recipient=? AND room=? AND round=?',uid,input.room,input.round).run();
  return true;
}
export async function arenaProfileOperation({q,room,user,input}){
  if(!piUid(user)||await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',user).first())return err('ARENA_UNAVAILABLE',403);
  if(input.op==='arenaProfile')return privateJson(await arenaPlayerProfile(q,user));
  if(input.op==='arenaEquip')return arenaEquip(q,user,input);
  return arenaFriendInvites(q,room,user,input);
}

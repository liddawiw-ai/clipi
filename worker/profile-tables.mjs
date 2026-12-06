import {games,seatsFor,match,move,viewFor} from '../pi-web/TableRules.mjs';
import {paidBalance,nativeGameBalance,walletScope} from './diamond-wallet.mjs';
const cosmetics={royal:{cost:500,label:'ذهبي ملكي',color:'#b58a39'},sapphire:{cost:800,label:'ياقوت أزرق',color:'#355ca5'},emerald:{cost:1000,label:'زمرد فاخر',color:'#21745d'}};
async function cosmeticState(q,uid,kind,balanceSql){
  const owned=await q("SELECT item FROM game_cosmetic_purchase WHERE uid=? AND item NOT LIKE 'room-perk/%'",uid).all();
  const equipped=await q('SELECT item FROM game_cosmetic_equipped WHERE uid=? AND kind=?',uid,kind).first();
  const balance=await q('SELECT '+balanceSql+' AS diamonds',uid,uid).first();
  return {catalog:Object.entries(cosmetics).map(([id,v])=>({id,...v})),owned:owned.results.map(v=>v.item),equipped:equipped?.item||'classic',diamonds:balance.diamonds};
}


export const tableSchema=[
  'CREATE TABLE IF NOT EXISTS game_tables(code TEXT PRIMARY KEY,kind TEXT,rev INTEGER,changed INTEGER,phase TEXT,data TEXT)',
  'CREATE INDEX IF NOT EXISTS game_lobbies ON game_tables(kind,phase,changed)',
  'CREATE TABLE IF NOT EXISTS game_members(uid TEXT,kind TEXT,code TEXT,PRIMARY KEY(uid,kind))',
  'CREATE INDEX IF NOT EXISTS game_members_by_code ON game_members(code)',
  'CREATE TABLE IF NOT EXISTS game_results(code TEXT,kind TEXT,uid TEXT,name TEXT,won INTEGER NOT NULL,PRIMARY KEY(code,uid))',
  'CREATE INDEX IF NOT EXISTS game_results_kind ON game_results(kind,uid)',
  'DROP TRIGGER IF EXISTS game_record_result',
  `CREATE TRIGGER IF NOT EXISTS game_record_result_v2 AFTER UPDATE ON game_tables
    WHEN NEW.phase='finished' AND OLD.phase='playing' BEGIN
    INSERT OR IGNORE INTO game_results
    SELECT COALESCE(json_extract(NEW.data,'$.matchId'),NEW.code),NEW.kind,json_extract(value,'$.uid'),json_extract(value,'$.name'),
    CASE WHEN NEW.kind='jackaroo' THEN CAST(key AS INTEGER)%2=json_extract(NEW.data,'$.game.winner')
    ELSE CAST(key AS INTEGER)=json_extract(NEW.data,'$.game.winner') END
    FROM json_each(NEW.data,'$.players');
    END`,
  ...['INSERT','UPDATE'].map(action=>`CREATE TRIGGER IF NOT EXISTS game_seats_${action} AFTER ${action} ON game_tables BEGIN
    DELETE FROM game_members WHERE code=NEW.code;
    INSERT INTO game_members SELECT json_extract(value,'$.uid'),NEW.kind,NEW.code FROM json_each(NEW.data,'$.players');
    END`),
  'CREATE TRIGGER IF NOT EXISTS game_remove_members AFTER DELETE ON game_tables BEGIN DELETE FROM game_members WHERE code=OLD.code; END'
];
const turnMs=60000;
const queuePresenceMs=75000;
function waitingPlayers(row,data,now){
  return data.players.map(p=>({...p,seen:p.seen??row.changed})).filter(p=>now-p.seen<=queuePresenceMs);
}
function present(row,uid){
  if(!row)return null;
  const {players,game,deadline,rematch=[],targetSeats,quick=false,flexible=false,inviteOnly=false}=JSON.parse(row.data),me=players.findIndex(p=>p.uid===uid);
  return {code:row.code,kind:row.kind,rev:row.rev,phase:row.phase,me,quick,flexible,inviteOnly,targetSeats:targetSeats||Math.max(...seatsFor(row.kind)),players:players.map(p=>p.name),game:viewFor(game,me),deadline:row.phase==='playing'?(deadline||row.changed+turnMs):null,serverTime:Date.now(),rematchCount:rematch.length,rematchReady:rematch.includes(uid)};
}
export async function profileTables(q,uid,input,json,mobile=false){
  const balanceSql=mobile?nativeGameBalance:paidBalance;
  const {op,kind}=input;
  if(op==='tableWaiting'){
    const cutoff=Date.now()-queuePresenceMs;
    const {results}=await q(`SELECT t.kind,COUNT(*) AS waiting FROM game_tables t,json_each(t.data,'$.players') p
      WHERE t.phase='lobby' AND t.changed>=? AND json_extract(t.data,'$.quick')=1
      AND COALESCE(json_extract(t.data,'$.inviteOnly'),0)=0 AND COALESCE(json_extract(p.value,'$.seen'),t.changed)>=?
      AND json_extract(p.value,'$.uid')<>? GROUP BY t.kind`,cutoff,cutoff,uid).all();
    return json({waiting:Object.fromEntries(results.map(row=>[row.kind,row.waiting]))});
  }
  if(typeof kind!=='string'||!Object.hasOwn(games,kind))return json({error:'لعبة غير متاحة'},400);
  const now=Date.now(),expiry=now-86400000;
  if(op==='tableCosmetics')return json(await cosmeticState(q,uid,kind,balanceSql));
  if(op==='tableBuyCosmetic'||op==='tableEquipCosmetic'){
    const item=input.item;
    if(typeof item!=='string'||(item!=='classic'&&!Object.hasOwn(cosmetics,item)))return json({error:'ترقية غير متاحة'},400);
    if(op==='tableBuyCosmetic'){
      if(item==='classic')return json({error:'ترقية غير متاحة'},400);
      await q(`INSERT OR IGNORE INTO game_cosmetic_purchase(uid,item,cost,wallet_scope) SELECT ?,?,?,? WHERE (${balanceSql})>=?`,uid,item,cosmetics[item].cost,walletScope(mobile),uid,uid,cosmetics[item].cost).run();
    }
    if(item!=='classic'&&!await q('SELECT item FROM game_cosmetic_purchase WHERE uid=? AND item=?',uid,item).first())return json({error:'الرصيد غير كافٍ أو الترقية غير مملوكة'},409);
    await q('INSERT INTO game_cosmetic_equipped VALUES(?,?,?) ON CONFLICT(uid,kind) DO UPDATE SET item=excluded.item',uid,kind,item).run();
    return json(await cosmeticState(q,uid,kind,balanceSql));
  }

  if(op==='tableRanking'){
    const {results}=await q('SELECT uid,MAX(name) AS name,COUNT(*) AS played,SUM(won) AS wins FROM game_results WHERE kind=? GROUP BY uid ORDER BY SUM(won)*3+COUNT(*) DESC,uid LIMIT 50',kind).all();
    const personal=await q('SELECT COUNT(*) AS played,COALESCE(SUM(won),0) AS wins FROM game_results WHERE kind=? AND uid=?',kind,uid).first();
    return json({ranking:results.map(({uid:player,...row})=>({...row,me:player===uid,xp:row.played*10+row.wins*30})),personal:{...personal,xp:personal.played*10+personal.wins*30}});
  }
  let active=await q('SELECT t.* FROM game_tables t JOIN game_members m ON m.code=t.code WHERE m.uid=? AND m.kind=?',uid,kind).first();
  if(active&&active.changed<expiry){
    await q('DELETE FROM game_tables WHERE code=? AND rev=? AND changed<?',active.code,active.rev,expiry).run();
    return profileTables(q,uid,input,json,mobile);
  }
  if(active?.phase==='playing'){
    const data=JSON.parse(active.data);
    if(now>=(data.deadline||active.changed+turnMs)){
      // Expired matches are closed without awarding fabricated wins or XP.
      const result=await q('DELETE FROM game_tables WHERE code=? AND rev=?',active.code,active.rev).run();
      if(!result.meta.changes)return json({error:'تغيّرت الطاولة، حدّث الدور'},409);
      active=null;
      if(op!=='tableList'&&op!=='tableMatch'&&op!=='tableCreate')return json({error:'انتهى وقت الدور'},409);
    }
  }
  if((op==='tableList'||op==='tableMatch')&&active?.phase==='lobby'){
    const data=JSON.parse(active.data);
    if(data.quick){
      const players=waitingPlayers(active,data,now);
      const me=players.find(p=>p.uid===uid);
      const heartbeat=me&&input.visible!==false&&now-me.seen>=20000;
      if(heartbeat||players.length!==data.players.length){
        if(heartbeat)me.seen=now;
        data.players=players;
        if(players.length)await q("UPDATE game_tables SET data=?,changed=?,rev=rev+1 WHERE code=? AND rev=?",
          JSON.stringify(data),now,active.code,active.rev).run();
        else await q('DELETE FROM game_tables WHERE code=? AND rev=?',active.code,active.rev).run();
        active=await q('SELECT t.* FROM game_tables t JOIN game_members m ON m.code=t.code WHERE m.uid=? AND m.kind=?',uid,kind).first();
      }
    }
  }
  if(op==='tableList'){
    const {results}=await q(`SELECT code,changed,data FROM game_tables
      WHERE kind=? AND phase='lobby' AND changed>=? AND COALESCE(json_extract(data,'$.inviteOnly'),0)=0
      AND (COALESCE(json_extract(data,'$.quick'),0)=0 OR changed>=?)
      ORDER BY changed DESC LIMIT 24`,kind,expiry,now-queuePresenceMs).all();
    const lobbies=[];
    for(const row of results){
      const data=JSON.parse(row.data);
      const players=data.quick?waitingPlayers(row,data,now):data.players;
      const capacity=data.targetSeats||Math.max(...seatsFor(kind));
      if(players.length&&players.length<capacity)lobbies.push({code:row.code,seats:players.length,host:players[0].name,capacity});
    }
    return json({table:present(active,uid),lobbies});
  }
  const name=String(input.name||'لاعب').trim().slice(0,30)||'لاعب';
  if(op==='tableMatch'||op==='tableCreate'){
    if(active)return json({table:present(active,uid)});
    const target=seatsFor(kind).includes(input.count)?input.count:Math.max(...seatsFor(kind));
    const quick=op==='tableMatch',inviteOnly=!quick&&input.inviteOnly===true;
    const flexible=quick&&kind==='ludo'&&input.anySeats===true;
    const capacity=flexible?2:target;
    const waiting=`kind=? AND phase='lobby' AND changed>=? AND json_extract(data,'$.quick')=1
      AND (? OR json_extract(data,'$.targetSeats')=? OR json_extract(data,'$.flexible')=1)
      AND json_array_length(data,'$.players')<json_extract(data,'$.targetSeats')`;
    const filter=[kind,now-queuePresenceMs,Number(flexible),target];
    const values=JSON.stringify({players:[{uid,name,seen:now}],game:null,quick,inviteOnly,flexible,targetSeats:capacity});
    for(let attempt=0;attempt<8;attempt++){
      if(quick){
        const lobby=await q('SELECT code FROM game_tables WHERE '+waiting+ " ORDER BY json_extract(data,'$.targetSeats')-json_array_length(data,'$.players'),changed,code LIMIT 1",...filter).first();
        if(lobby){
          const joined=await profileTables(q,uid,{...input,op:'tableJoin',code:lobby.code,matchSeats:flexible?null:target},(body,status=200)=>({body,status}));
          if(joined.status===200)return json(joined.body);
          if(joined.status!==409&&joined.status!==404)return json(joined.body,joined.status);
          const own=await q('SELECT t.* FROM game_tables t JOIN game_members m ON m.code=t.code WHERE m.uid=? AND m.kind=?',uid,kind).first();
          if(own)return json({table:present(own,uid)});
          continue;
        }
      }
      const code=crypto.randomUUID().replaceAll('-','').slice(0,10).toUpperCase();
      // The empty-queue check and insert share a D1 statement so simultaneous arrivals meet.
      const guard=quick?' WHERE NOT EXISTS(SELECT 1 FROM game_tables WHERE '+waiting+')':'';
      try{
        const row=await q("INSERT INTO game_tables SELECT ?,?,1,?,'lobby',?"+guard+' RETURNING *',code,kind,now,values,...(quick?filter:[])).first();
        if(row)return json({table:present(row,uid)});
      }catch(e){if(!String(e).includes('UNIQUE'))throw e;return json({error:'حدّث قائمة الطاولات'},409);}
    }
    return json({error:'حدّث قائمة الطاولات'},409);
  }
  const code=typeof input.code==='string'?input.code.trim().toUpperCase():'';
  if(!/^[A-F0-9]{10}$/.test(code))return json({error:'تحقق من رمز الطاولة'},400);
  const row=active?.code===code?active:await q('SELECT * FROM game_tables WHERE code=? AND kind=? AND changed>=?',code,kind,expiry).first();
  if(!row)return json({error:'انتهت الطاولة'},404);
  const data=JSON.parse(row.data),seat=data.players.findIndex(p=>p.uid===uid);
  let phase=row.phase;
  if(op==='tableJoin'){
    if(seat!==-1)return json({table:present(row,uid)});
    if(!active&&phase==='lobby'&&data.quick){
      data.players=waitingPlayers(row,data,now);
      if(!data.players.length){
        await q('DELETE FROM game_tables WHERE code=? AND rev=?',code,row.rev).run();
        return json({error:'انتهت الطاولة'},404);
      }
      if(input.matchSeats&&!data.flexible&&input.matchSeats!==data.targetSeats)return json({error:'تغيّرت الطاولة، حدّث الدور'},409);
      if(data.flexible&&seatsFor(kind).includes(input.matchSeats)){
        data.targetSeats=input.matchSeats;
        data.flexible=false;
      }
    }
    if(active||phase!=='lobby'||data.players.length>=(data.targetSeats||Math.max(...seatsFor(kind))))return json({error:'المقعد غير متاح أو لديك طاولة مفتوحة'},409);
    data.players.push({uid,name,seen:now});
    if(data.quick&&data.players.length===data.targetSeats){data.game=match(kind,data.players.length);data.deadline=now+turnMs;phase='playing';}
  }else{
    if(seat===-1)return json({error:'انضم إلى الطاولة أولًا'},403);
    if(op==='tableRead')return json({table:present(row,uid)});
    if(input.rev!==row.rev)return json({error:'تغيّرت الطاولة، حدّث الدور'},409);
    if(op==='tableStart'){
      if(phase!=='lobby'||seat!==0||!seatsFor(kind).includes(data.players.length))return json({error:'انتظر اكتمال اللاعبين وبدء المضيف'},409);
      data.game=match(kind,data.players.length);data.deadline=now+turnMs;phase='playing';
    }else if(op==='tableRematch'){
      if(phase!=='finished')return json({error:'انتظر انتهاء المباراة'},409);
      data.rematch=[...new Set([...(data.rematch||[]),uid])];
      if(data.players.every(p=>data.rematch.includes(p.uid))){
        data.game=match(kind,data.players.length);data.matchId=crypto.randomUUID();data.deadline=now+turnMs;delete data.rematch;phase='playing';
      }
    }else if(op==='tableMove'){
      if(phase!=='playing'||data.game.turn!==seat)return json({error:'انتظر دورك'},409);
      try{data.game=move(data.game,input.action);}catch(e){return json({error:e.message},400);}
      if(data.game.winner!==null){phase='finished';delete data.deadline;}
      else data.deadline=now+turnMs;
    }else if(op==='tableLeave'){
      if(phase!=='lobby'||data.players.length===1){
        const r=await q('DELETE FROM game_tables WHERE code=? AND rev=?',code,row.rev).run();
        return r.meta.changes?json({table:null}):json({error:'حدّث الطاولة ثم أعد المحاولة'},409);
      }
      data.players.splice(seat,1);
    }else return json({error:'طلب غير صالح'},400);
  }
  let updated;
  try{
    updated=await q('UPDATE game_tables SET data=?,phase=?,rev=rev+1,changed=? WHERE code=? AND rev=? RETURNING *',JSON.stringify(data),phase,now,code,row.rev).first();
  }catch(e){if(!String(e).includes('UNIQUE'))throw e;return json({error:'لديك طاولة مفتوحة، حدّث القائمة'},409);}
  if(!updated)return json({error:'تغيّرت الطاولة، أعد المحاولة بعد التحديث'},409);
  return json({table:op==='tableLeave'?null:present(updated,uid)});
}

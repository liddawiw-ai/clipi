import {games,seatsFor,match,move,viewFor} from '../pi-web/TableRules.mjs';
import {roomPerks,perkColors} from '../pi-web/RoomPerks.mjs';
import {paidBalance,nativeGameBalance,walletScope} from './diamond-wallet.mjs';

export const audioGameSchema=[
  "CREATE TABLE IF NOT EXISTS audio_table(room TEXT PRIMARY KEY,kind TEXT,rev INTEGER DEFAULT 0,players TEXT DEFAULT '[]',game TEXT,theme INTEGER DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS audio_perk(uid TEXT,scope TEXT,item TEXT,until INTEGER,color TEXT,PRIMARY KEY(uid,scope,item))",
  "CREATE TABLE IF NOT EXISTS audio_perk_order(uid TEXT,nonce TEXT,scope TEXT,item TEXT,until INTEGER,color TEXT,cost INTEGER,PRIMARY KEY(uid,nonce))",
  `CREATE TRIGGER IF NOT EXISTS audio_perk_deliver AFTER INSERT ON audio_perk_order BEGIN
   INSERT INTO game_cosmetic_purchase(uid,item,cost) VALUES(NEW.uid,'room-perk/'||NEW.nonce,NEW.cost);
   INSERT INTO audio_perk VALUES(NEW.uid,NEW.scope,NEW.item,NEW.until,NEW.color)
   ON CONFLICT(uid,scope,item) DO UPDATE SET until=excluded.until,color=excluded.color; END`
];
function scope(item,kind,room){return item==='frame'?'all':item==='rental'?kind+'/'+room:kind;}
async function inventory(q,user,kind,room,now){
  return (await q('SELECT item,color,until FROM audio_perk WHERE uid=? AND scope IN (?,?,?) AND (until=0 OR until>?)',user,'all',kind,kind+'/'+room,now).all()).results;
}
export async function audioSnapshot(q,room,user,owner,now){
  const row=await q('SELECT * FROM audio_table WHERE room=?',room).first();
  if(!row?.kind)return {rev:row?.rev||0,kind:null};
  const ids=JSON.parse(row.players);
  const occupied=ids.length?(await q('SELECT uid FROM room_member WHERE room=? AND banned=0 AND seen>=? AND (seat>0 OR (uid=? AND seat=0))',room,now-90,owner).all()).results:[];
  const present=ids.filter(id=>occupied.some(p=>p.uid===id));
  if(present.length!==ids.length){
    const changed=await q('UPDATE audio_table SET players=?,game=NULL,rev=rev+1 WHERE room=? AND rev=?',JSON.stringify(present),room,row.rev).run();
    if(changed.meta.changes){row.rev++;row.game=null;ids.splice(0,ids.length,...present);}
  }
  const owned=await inventory(q,user,row.kind,room,now);
  const looks=(await q(`SELECT p.uid,p.item,p.color FROM audio_perk p JOIN room_member m ON m.uid=p.uid WHERE m.room=? AND m.seen>=? AND m.banned=0 AND p.scope IN ('all',?) AND (p.until=0 OR p.until>?) AND p.item IN ('frame','kit','effect')`,room,now-90,row.kind,now).all()).results;
  return {rev:row.rev,kind:row.kind,players:ids,game:viewFor(JSON.parse(row.game),ids.indexOf(user)),owned,looks,theme:!!row.theme};
}
export async function audioOperation({q,input,room,user,host,member,now,mobile=false}){
  const {op}=input;
  const row=await q('SELECT * FROM audio_table WHERE room=?',room).first();
  const rev=row?.rev||0;
  if(input.rev!==rev)return ['تغيّرت الطاولة، حاول مجددًا',409];
  if(op==='audioMode'){
    if(!host)return ['للمضيف فقط',403];
    if(input.kind!==null&&!Object.hasOwn(games,input.kind))return ['نوع الغرفة غير صالح',400];
    if(row?.kind===input.kind)return;
    if(row?.game&&JSON.parse(row.game).winner===null&&!input.confirm)return ['أكّد إنهاء الجولة',409];
    const changed=await q(`INSERT INTO audio_table(room,kind,rev) VALUES(?,?,1) ON CONFLICT(room) DO UPDATE SET kind=excluded.kind,rev=rev+1,players='[]',game=NULL,theme=0 WHERE rev=?`,room,input.kind,rev).run();
    if(!changed.meta.changes)return ['تغيّرت الطاولة، حاول مجددًا',409];
    return;
  }
  if(!row?.kind)return ['اختر لعبة أولًا',409];
  if(op==='audioPerk'){
    const {item,nonce}=input;
    if(!Object.hasOwn(roomPerks,item)||!perkColors.includes(input.color)||typeof nonce!=='string'||!/^[a-f0-9-]{36}$/.test(nonce))return ['طلب غير صالح',400];
    const perk=roomPerks[item],key=scope(item,row.kind,room);
    if(perk.host&&!host)return ['للمضيف فقط',403];
    const until=perk.days?now+86400*perk.days:0;
    // Entitlement delivery and the shared wallet debit commit in the same statement.
    await q(`INSERT OR IGNORE INTO audio_perk_order(uid,nonce,scope,item,until,color,cost,wallet_scope) SELECT ?,?,?,?,?,?,?,? WHERE
      EXISTS(SELECT 1 FROM audio_table WHERE room=? AND rev=?) AND
      NOT EXISTS(SELECT 1 FROM audio_perk WHERE uid=? AND scope=? AND item=? AND (until=0 OR until>?))
      AND NOT EXISTS(SELECT 1 FROM audio_perk WHERE ?='rental' AND uid=? AND scope=? AND item='table')
      AND (${mobile?nativeGameBalance:paidBalance})>=?`,user,nonce,key,item,until,input.color,perk.cost,walletScope(mobile),room,rev,user,key,item,now,item,user,row.kind,user,user,perk.cost).run();
    const owned=await inventory(q,user,row.kind,room,now);
    if(!owned.some(x=>x.item===item||(item==='rental'&&x.item==='table')))return ['رصيد الماس غير كافٍ أو تغيّرت الطاولة',409];
    if(item==='frame')await q('UPDATE audio_perk SET color=? WHERE uid=? AND scope=? AND item=?',input.color,user,key,item).run();
    if(perk.host)await q('UPDATE audio_table SET theme=1 WHERE room=? AND kind=?',room,row.kind).run();
    return;
  }
  if(op==='audioClassic'){
    if(!host)return ['للمضيف فقط',403];
    await q('UPDATE audio_table SET theme=0 WHERE room=? AND kind=?',room,row.kind).run();return;
  }
  const players=JSON.parse(row.players);
  let game=JSON.parse(row.game);
  const me=players.indexOf(user),active=game&&game.winner===null;
  if(op==='audioJoin'){
    if(me>=0)return;
    if(!(member.seat>0||host&&member.seat===0))return ['اصعد إلى المايك أولًا',409];
    if(active||players.length>=Math.max(...seatsFor(row.kind)))return ['المقاعد ممتلئة أو الجولة جارية',409];
    players.push(user);game=null;
  }else if(op==='audioLeave'){
    if(me<0)return;
    players.splice(me,1);game=null;
  }else if(op==='audioStart'){
    if(!host)return ['للمضيف فقط',403];
    if(active||!seatsFor(row.kind).includes(players.length))return ['عدد اللاعبين غير مناسب',409];
    game=match(row.kind,players.length,Math.random,{partnerExchange:true});
  }else if(op==='audioMove'){
    if(!active||me!==game.turn)return ['انتظر دورك',409];
    try{game=move(game,input.action);}catch(error){return [error.message,400];}
  }else return ['طلب غير صالح',400];
  const change=await q('UPDATE audio_table SET players=?,game=?,rev=rev+1 WHERE room=? AND rev=?',JSON.stringify(players),game?JSON.stringify(game):null,room,rev).run();
  if(!change.meta.changes)return ['تغيّرت الطاولة، حاول مجددًا',409];
}

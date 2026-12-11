export const directMessageSchema=[
  'CREATE TABLE IF NOT EXISTS direct_block (uid TEXT NOT NULL,peer TEXT NOT NULL,blocked INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(uid,peer))',
  `CREATE TABLE IF NOT EXISTS direct_message (
    id INTEGER PRIMARY KEY AUTOINCREMENT, low TEXT NOT NULL, high TEXT NOT NULL,
    sender TEXT NOT NULL, nonce TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(sender,nonce))`,
  'CREATE INDEX IF NOT EXISTS direct_message_pair ON direct_message(low,high,id DESC)',
  `CREATE TABLE IF NOT EXISTS direct_thread (
    low TEXT NOT NULL, high TEXT NOT NULL, lastId INTEGER NOT NULL,
    lowRead INTEGER NOT NULL DEFAULT 0, highRead INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(low,high))`,
  'CREATE INDEX IF NOT EXISTS direct_thread_high ON direct_thread(high,lastId DESC)',
  `CREATE TRIGGER IF NOT EXISTS direct_thread_new_message AFTER INSERT ON direct_message BEGIN
    INSERT INTO direct_thread(low,high,lastId) VALUES(NEW.low,NEW.high,NEW.id)
      ON CONFLICT(low,high) DO UPDATE SET lastId=NEW.id;
  END`
];

const validPeer=(peer,uid)=>typeof peer==='string'&&/^[A-Za-z0-9_:-]{1,128}$/.test(peer)&&peer!==uid;
const allowed=`EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=t.low AND owner=t.high)
  AND EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=t.high AND owner=t.low)
  AND NOT EXISTS(SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=t.low AND peer=t.high) OR (uid=t.high AND peer=t.low)))`;

export async function directMessages(q,uid,input,json){
  const {op,peer}=input;
  if(op==='dmBlockSync'){
    if(!Array.isArray(input.peers)||input.peers.length>64||input.peers.some(id=>!validPeer(id,uid)))
      return json({error:'طلب غير صالح'},400);
    await q('INSERT OR IGNORE INTO direct_block(uid,peer) SELECT ?,value FROM json_each(?)',uid,JSON.stringify(input.peers)).run();
    return json({ok:true});
  }
  if(op==='dmBlock'){
    if(!validPeer(peer,uid)||typeof input.blocked!=='boolean')return json({error:'طلب غير صالح'},400);
    await q('INSERT INTO direct_block VALUES(?,?,?) ON CONFLICT(uid,peer) DO UPDATE SET blocked=excluded.blocked',
      uid,peer,Number(input.blocked)).run();
    return json({ok:true});
  }
  const before=input.before??Number.MAX_SAFE_INTEGER;
  if(!Number.isSafeInteger(before)||before<1)return json({error:'طلب غير صالح'},400);
  if(op==='dmInbox'){
    const {results}=await q(`WITH threads AS (
      SELECT *,high AS peer,lowRead AS seen FROM direct_thread WHERE low=? AND lastId<?
      UNION ALL SELECT *,low AS peer,highRead AS seen FROM direct_thread WHERE high=? AND lastId<?
      ), page AS (SELECT * FROM threads t WHERE ${allowed} ORDER BY lastId DESC LIMIT 31)
      SELECT t.peer AS uid,p.name,p.avatar,m.body,m.created,t.lastId,m.sender,
        EXISTS(SELECT 1 FROM direct_message d WHERE d.low=t.low AND d.high=t.high AND d.sender=t.peer AND d.id>t.seen) AS unread
      FROM page t JOIN direct_message m ON m.id=t.lastId LEFT JOIN short_profile p ON p.uid=t.peer ORDER BY t.lastId DESC`,uid,before,uid,before).all();
    const threads=results.slice(0,30);
    return json({threads,next:results.length>30?threads.at(-1).lastId:null});
  }
  if(!validPeer(peer,uid))return json({error:'طلب غير صالح'},400);
  const [low,high]=uid<peer?[uid,peer]:[peer,uid];
  const availability='المحادثة متاحة بين الأصدقاء';
  if(op==='dmSend'){
    const {body,nonce}=input;
    if(typeof body!=='string'||!body.trim()||body.trim().length>1000||typeof nonce!=='string'||
       !/^[a-f0-9-]{36}$/.test(nonce))return json({error:'اكتب رسالة من ١ إلى ١٠٠٠ حرف'},400);
    const text=body.trim();
    await q(`INSERT OR IGNORE INTO direct_message(low,high,sender,nonce,body,created)
      SELECT t.low,t.high,?,?,?,? FROM (SELECT ? AS low,? AS high) t WHERE ${allowed}`,
      uid,nonce,text,Date.now(),low,high).run();
    const record=await q('SELECT id,sender,body,created FROM direct_message WHERE sender=? AND nonce=? AND low=? AND high=? AND body=?',uid,nonce,low,high,text).first();
    return record?json({message:record}):json({error:availability},403);
  }
  if(op!=='dmThread')return json({error:'طلب غير صالح'},400);
  const friend=await q(`SELECT 1 FROM (SELECT ? AS low,? AS high) t WHERE ${allowed}`,low,high).first();
  if(!friend)return json({error:availability},403);
  const {results}=await q(`SELECT id,sender,body,created FROM direct_message t WHERE low=? AND high=? AND id<?
    AND ${allowed} ORDER BY id DESC LIMIT 51`,low,high,before).all();
  const messages=results.slice(0,50);
  if(input.before==null&&messages.length){
    const read=uid===low?'lowRead':'highRead';
    await q(`UPDATE direct_thread SET ${read}=MAX(${read},?) WHERE low=? AND high=? AND ${read}<?`,messages[0].id,low,high,messages[0].id).run();
  }
  const profile=await q('SELECT name,avatar FROM short_profile WHERE uid=?',peer).first();
  return json({messages:messages.reverse(),profile,next:results.length>50?messages[0].id:null});
}

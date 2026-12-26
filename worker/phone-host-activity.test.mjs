import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomStore} from './room-controls.mjs';
import {phoneHostActivity,phoneHostWelcome,recordPhoneHostActivity,phoneHostActivitySchema,monthBounds} from './phone-host-activity.mjs';
import {agencyBroadcastReport} from './agency-broadcast.mjs';
const json=(data,status=200)=>({data,status});
const sec=date=>Date.parse(date)/1000;
async function fixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  function stmt(sql,args=[]){return {bind:(...params)=>stmt(sql,params),all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args),run:()=>({meta:db.prepare(sql).run(...args)})};}
  const q=await roomStore({prepare:stmt,batch:items=>items.map(item=>item.all())});
  q("INSERT INTO clipi_agency(id,name,agent) VALUES(1,'Amman','agent')").run();
  q('CREATE TABLE android_verified_room_gift(sender TEXT,nonce TEXT,room TEXT,recipient TEXT,cost INTEGER,stamp INTEGER,PRIMARY KEY(sender,nonce))').run();
  return q;
}
test('Android audio guest only with actual seated unmuted LiveKit mic, video only own camera; Pi and duplicate slots excluded',async t=>{
  const q=await fixture(t),uid='host',start=sec('2026-12-01T00:00:00Z');
  q("INSERT INTO room_member(room,uid,visit,name,seat,seen) VALUES('room',?,'visit','Host',0,?)",uid,start).run();
  let reads=0;
  const sample=async(offset,{seat=1,muted=0,kind='audio',host=false,peer=uid,track='mic',trackMuted=false}={})=>{
    const time=start+offset;
    q('UPDATE room_member SET seat=?,muted=?,seen=? WHERE uid=?',seat,muted,time,uid).run();
    return recordPhoneHostActivity(q,{uid,room:'room',visit:'visit',kind,host,now:()=>time,
      readParticipant:async()=>{reads++;return {identity:peer,sid:'peer',state:'ACTIVE',tracks:[{source:kind==='audio'?'MICROPHONE':'CAMERA',sid:track,muted:trackMuted}]}}});
  };
  await sample(0,{seat:0}); // listener
  await sample(30);await Promise.all([sample(60),sample(60)]);
  await sample(90,{muted:1});await sample(120,{peer:'imposter'});
  await sample(150,{trackMuted:true});
  await sample(180,{kind:'video',host:false});
  await sample(210,{kind:'video',host:true,seat:0,track:'camera'});
  await sample(240,{kind:'video',host:true,seat:0,track:'camera'});
  assert.equal(reads,6);
  const rows=await phoneHostActivity(q,uid,start,start+300);
  assert.deepEqual(rows.map(r=>[r.kind,r.seconds,r.ownSeconds]),[['audio',30,0],['video',30,30]]);
  await recordPhoneHostActivity(q,{uid:'pi:host',room:'room',visit:'visit',kind:'audio',host:true,now:()=>start,readParticipant:async()=>assert.fail()});
  assert.equal((await q("SELECT COUNT(*) AS n FROM android_host_activity_sample WHERE uid LIKE 'pi:%'").first()).n,0);
});
test('activity intervals are clipped to exact approved time, midnight and month boundaries; changed track, visits, agencies break credit',async t=>{
  const q=await fixture(t),boundary=sec('2026-12-01T00:00:00Z');
  const sample=(time,slot,room='room',visit='visit',track='mic',agency=1)=>q(`INSERT INTO android_host_activity_sample(uid,slot,agency,room,visit,kind,owner,observed,participant,track)VALUES('host',?,?,?,?,'audio',0,?,'peer',?)`,slot,agency,room,visit,time,track).run();
  const base=Math.floor(boundary/30);
  sample(boundary-10,base-1);sample(boundary+20,base);sample(boundary+50,base+1);
  sample(boundary+80,base+2,'room','newvisit');sample(boundary+110,base+3,'room','newvisit','newmic');
  sample(boundary+140,base+4,'room','newvisit','newmic',2);
  assert.deepEqual((await phoneHostActivity(q,'host',boundary-30,boundary)).map(r=>r.seconds),[10]);
  assert.deepEqual((await phoneHostActivity(q,'host',boundary+5,boundary+300)).map(r=>r.seconds),[45]);
  assert.deepEqual(await phoneHostActivity(q,'host',boundary,boundary+300,2),[]);
});
test('welcome is immutable future approved Android host only; existing membership and Pi excluded; rejoin cannot reset',async t=>{
  const q=await fixture(t);
  const add=(uid,id,status='pending')=>q('INSERT INTO clipi_agency_join(id,applicant,agency,name,nonce,status) VALUES(?,?,1,?,?,?)',id,uid,uid,'nonce-'+id,status).run();
  q("INSERT INTO clipi_agency_member VALUES('legacy',1)").run();
  for(const schema of phoneHostActivitySchema)await q(schema).run();
  add('legacy',1);q("DELETE FROM clipi_agency_member WHERE uid='legacy'").run();
  q("UPDATE clipi_agency_join SET status='approved' WHERE id=1").run();
  assert.equal(await q("SELECT * FROM android_host_welcome WHERE uid='legacy'").first(),undefined);
  add('new',2);q("UPDATE clipi_agency_join SET status='approved' WHERE id=2").run();
  const row=await q("SELECT * FROM android_host_welcome WHERE uid='new'").first();
  assert.equal(row.request,2);assert.ok(row.approval>0);
  q("DELETE FROM clipi_agency_member WHERE uid='new'").run();add('new',3);q("UPDATE clipi_agency_join SET status='approved' WHERE id=3").run();
  assert.deepEqual(await q("SELECT * FROM android_host_welcome WHERE uid='new'").first(),row);
  add('pi:user',4);q("UPDATE clipi_agency_join SET status='approved' WHERE id=4").run();
  assert.equal(await q("SELECT * FROM android_host_welcome WHERE uid='pi:user'").first(),undefined);
});
test('welcome requires both calendar months independently, future no retrospect, verified-only gifts, no payout',async t=>{
  const q=await fixture(t),approval=sec('2026-11-01T12:00:00Z');
  q("INSERT INTO android_host_welcome VALUES('host',?,1,1)",approval).run();
  const fill=(kind,time,duration)=>q(`WITH RECURSIVE ticks(observed) AS (SELECT ? UNION ALL SELECT observed+30 FROM ticks WHERE observed<?)
    INSERT INTO android_host_activity_sample(uid,slot,agency,room,visit,kind,owner,observed,participant,track)
    SELECT 'host',observed/30,1,?,'visit',?,1,observed,'peer','track' FROM ticks`,time,time+duration,kind,kind).run();
  const month=(start)=>{
    for(let i=0;i<5;i++)fill('audio',start+i*86400,3600);
    for(let i=0;i<2;i++)fill('video',start+(i+5)*86400,3600);
  };
  month(approval);month(sec('2026-12-01T00:00:00Z'));
  const gift=(nonce,cost,stamp,recipient='host',room='room',sender='sender')=>q('INSERT INTO android_verified_room_gift VALUES(?,?,?,?,?,?)',sender,nonce,room,recipient,cost,stamp).run();
  gift('old',99999,approval-1);gift('first',10000,approval+3600);gift('other',99999,approval+3600,'another');
  gift('short',99999,approval+3600,'host','short/test');gift('self',99999,approval+3600,'host','room','host');
  gift('second',24999,sec('2026-12-02T00:00:00Z'));
  const now=Date.parse('2027-01-01T00:00:00Z');
  let result=await phoneHostWelcome(q,'host',now);
  assert.equal(result.first.grossDiamonds,10000);assert.equal(result.first.audioDays,5);
  assert.equal(result.first.videoDays,2);assert.equal(result.first.met,true);
  assert.equal(result.second.grossDiamonds,24999);assert.equal(result.eligible,false);
  gift('last',1,sec('2026-12-02T00:00:00Z'));
  result=await phoneHostWelcome(q,'host',now);
  assert.equal(result.status,'qualified');assert.equal(result.eligible,true);assert.equal(result.eligibleAmountUsd,7);
  assert.equal(result.payoutState,'notProcessed');
  q("UPDATE android_verified_room_gift SET cost=9999 WHERE nonce='first'").run();
  assert.equal((await phoneHostWelcome(q,'host',now)).eligible,false);
  q('DROP TABLE android_verified_room_gift').run();
  assert.equal((await phoneHostWelcome(q,'host',now)).status,'unavailable');
});
test('Android report only verified paid gross, numeric estimates unavailable, Pi unchanged',async t=>{
  const q=await fixture(t),time=sec('2026-12-03T00:00:00Z');
  q("INSERT INTO android_verified_room_gift VALUES('sender','n','room','host',120,?)",time).run();
  const call=(pi,android)=>agencyBroadcastReport(q,'host',{op:'hostCenterReport',month:'2026-12'},json,Date.parse('2026-12-10T00:00:00Z'),pi,android);
  const report=(await call(false,true)).data;
  assert.equal(report.financePolicy,'android-2026-12-v2');assert.equal(report.eligibleFinance.verified,true);
  assert.equal(report.eligibleFinance.grossDiamonds,120);assert.equal(report.eligibleFinance.earnedPoints,null);
  assert.equal(report.eligibleFinance.withdrawablePoints,null);assert.equal(report.qualifyingDaySeconds,1);
  assert.deepEqual(report.gifts.map(x=>x.diamonds),[120]);
  assert.equal((await call(true,false)).data.financePolicy,undefined);
  q('DROP TABLE android_verified_room_gift').run();
  const unavailable=(await call(false,true)).data;
  assert.equal(unavailable.eligibleFinance.verified,false);assert.equal(unavailable.eligibleFinance.grossDiamonds,null);
  assert.deepEqual(unavailable.gifts,[]);
});

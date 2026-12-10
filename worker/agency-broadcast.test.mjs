import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {roomStore} from './room-controls.mjs';
import {agencyBroadcastReport,recordAgencyBroadcast,recordAgencyRoomEntry} from './agency-broadcast.mjs';

const now=Date.parse('2026-12-06T12:00:00Z');
const json=(data,status=200)=>({data,status});
async function fixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  function stmt(sql,args=[]){return {bind:(...params)=>stmt(sql,params),
    all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args),
    run:()=>({meta:db.prepare(sql).run(...args)})};}
  const q=await roomStore({prepare:stmt,batch:items=>items.map(item=>item.all())});
  q("INSERT INTO clipi_agency(id,name,agent) VALUES(1,'Amman','agent')").run();
  q("INSERT INTO clipi_agency_member VALUES('host',1)").run();
  return q;
}

test('broadcast report splits months, excludes muted intervals and shows private agency activity',async t=>{
  const q=await fixture(t);
  const boundary=Date.parse('2026-12-01T00:00:00Z')/1000;
  const report=(month,uid='host')=>agencyBroadcastReport(q,uid,{month},json,now);
  await q("INSERT INTO room_member(room,uid,visit,name,seen) VALUES('room','host','visit','host',?)",boundary+600).run();
  let reads=0;
  const sample=(time,{mic=true,camera=false,kind='audio',host=true,sid='participant',mute=false}={})=>
    recordAgencyBroadcast(q,{uid:'host',room:'room',visit:'visit',kind,host,now:()=>time,readParticipant:async()=>{
      reads++;
      return {identity:'host',sid,state:'ACTIVE',tracks:[
        ...(mic?[{source:'MICROPHONE',sid:'mic',muted:mute}]:[]),...(camera?[{source:'CAMERA',sid:'camera'}]:[])
      ]};
    }});
  await sample(boundary-10);
  await Promise.all([sample(boundary+20),sample(boundary+20)]);
  assert.equal(reads,2);
  await sample(boundary+50,{mute:true});
  await sample(boundary+80,{host:false});
  await sample(boundary+110,{host:false});
  await sample(boundary+140,{host:false,sid:'reconnected'});
  await sample(boundary+170,{kind:'video',camera:true});
  await sample(boundary+200,{kind:'video',camera:true});
  await sample(boundary+260,{kind:'video',camera:true});
  const shortVisit={uid:'host',kind:'audio',time:boundary+2*86400};
  await recordAgencyRoomEntry(q,shortVisit);
  await recordAgencyRoomEntry(q,shortVisit);
  await recordAgencyRoomEntry(q,{...shortVisit,uid:'visitor'});
  const november=(await report('2026-11')).data;
  assert.equal(november.audio.broadcastSeconds,10);
  const dec=(await report('2026-12')).data;
  assert.equal(dec.audio.broadcastSeconds,20);
  assert.equal(dec.audio.micSeconds,50);
  assert.equal(dec.audio.attendanceSeconds,110);
  assert.equal(dec.audio.daysEntered,2);
  assert.equal(dec.audio.broadcastDays,1);
  assert.equal(dec.audio.micDays,1);
  assert.equal(dec.video.broadcastSeconds,30);
  assert.equal(dec.video.cameraSeconds,30);
  assert.equal(dec.meetsBroadcastRequirement,false);
  assert.equal((await report('2026-12','visitor')).status,403);
  assert.equal((await report('2027-01')).status,400);
});

test('monthly salary hours require both 20 hours of audio and 10 hours of video',async t=>{
  const q=await fixture(t);
  const start=Date.parse('2026-12-02T00:00:00Z')/1000;
  const fill=(kind,time,duration)=>q(`WITH RECURSIVE ticks(observed) AS (SELECT ? UNION ALL
    SELECT observed+30 FROM ticks WHERE observed<?)
    INSERT INTO agency_broadcast_sample(uid,slot,agency,room,visit,kind,host,observed,participant,mic,camera)
    SELECT 'host',observed/30,1,'room','visit',?,1,observed,'id','mic','camera' FROM ticks`,
    time,time+duration,kind).run();
  await fill('audio',start,20*3600);
  const report=()=>agencyBroadcastReport(q,'host',{month:'2026-12'},json,now);
  assert.equal((await report()).data.meetsBroadcastRequirement,false);
  await fill('video',start+86400,10*3600-30);
  assert.equal((await report()).data.video.remainingSeconds,30);
  await fill('video',start+86400+10*3600,0);
  const result=(await report()).data;
  assert.equal(result.meetsBroadcastRequirement,true);
  assert.equal(result.audio.broadcastSeconds,20*3600);
  assert.equal(result.video.broadcastSeconds,10*3600);
});

test('host center reports independent hosting, useful days and only the signed-in host’s Android room gifts',async t=>{
  const q=await fixture(t);
  const midnight=Date.parse('2026-12-06T00:00:00Z')/1000;
  const independent='independent';
  q("INSERT INTO room_member(room,uid,visit,name,seen) VALUES('room',?,'visit','Independent',?)",independent,midnight+1800).run();
  await recordAgencyRoomEntry(q,{uid:independent,kind:'audio',time:midnight,host:true});
  await recordAgencyBroadcast(q,{uid:independent,room:'room',visit:'visit',kind:'audio',host:true,
    now:()=>midnight+1800,readParticipant:async()=>({identity:independent,sid:'local',state:'ACTIVE',tracks:[{source:'MICROPHONE',sid:'mic'}]})});
  assert.equal(q("SELECT agency FROM agency_broadcast_sample WHERE uid=?",independent).first().agency,0);
  q(`WITH RECURSIVE ticks(observed) AS (SELECT ? UNION ALL SELECT observed+30 FROM ticks WHERE observed<?)
    INSERT INTO agency_broadcast_sample(uid,slot,agency,room,visit,kind,host,observed,participant,mic,camera)
    SELECT ?,observed/30,0,'room','visit','audio',1,observed,'local','mic',NULL FROM ticks`,
    midnight,midnight+1770,independent).run();
  for(const [receipt,scope,recipient,room,cost] of [
    ['one','phone',independent,'room',120],
    ['two','pi',independent,'room',500],
    ['three','phone','host','room',200],
    ['four','phone',independent,'short/example',300],
  ]){
    q(`INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits,wallet_scope)
      VALUES('sender',?,?,?,'gift',?,0,?)`,receipt,room,recipient,cost,scope).run();
    q("UPDATE pk_gift_clock SET stamp=? WHERE nonce=?",midnight+100,receipt).run();
  }
  const call=input=>agencyBroadcastReport(q,independent,{op:'hostCenterReport',month:'2026-12',...input},json,now);
  const report=(await call({owner:'host'})).data;
  assert.equal(report.agency,null);
  assert.equal(report.audio.qualifyingDays,1);
  assert.equal(report.audio.broadcastSeconds,1800);
  assert.equal(report.video.qualifyingDays,0);
  assert.equal(report.qualifyingDaySeconds,1800);
  assert.deepEqual(report.gifts.map(gift=>[gift.date,gift.diamonds]),[['2026-12-06',120]]);
  const piReport=await agencyBroadcastReport(q,independent,{op:'hostCenterReport',month:'2026-12'},json,now,true);
  assert.deepEqual(piReport.data.gifts.map(gift=>[gift.date,gift.diamonds]),[['2026-12-06',500]]);
  assert.equal((await call({month:'2027-01'})).status,400);
});

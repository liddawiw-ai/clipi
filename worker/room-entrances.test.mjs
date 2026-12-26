import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomControls} from './room-controls.mjs';
import {equippedEntrance,incomingEntries} from '../pi-web/entranceStyles.mjs';

test('entrance selection, self entry, host re-entry and repeated polls',async()=>{
  const sql=new DatabaseSync(':memory:');
  const db={prepare(query){return {query,bind(...args){return {
    run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)
  };}};},batch(statements){return statements.map(s=>s.query?sql.exec(s.query):s.run());}};
  const room='one'; const sessions=new Map();
  function call(user,op,extra={},client={}){
    if(!sessions.has(user))sessions.set(user,crypto.randomUUID());
    return roomControls({env:{PI_GIFTS_DB:db},input:{op,name:user,session:sessions.get(user),...extra},room,user,host:user==='host',ownerUid:'host',type:'audio',path:'/room-control',json:(data,status=200)=>({status,...data}),...client});
  }
  const host=await call('host','join',{ride:equippedEntrance({ride:'🏎️ دخول سيارة فاخرة'})});
  let guests=incomingEntries(null,host.people,'host');
  assert.deepEqual(guests.arrivals.map(p=>[p.uid,p.ride]),[['host',0]]);
  const rider=await call('guest','join',{ride:equippedEntrance({ride:'دخول بسيارة'})});
  assert.deepEqual(incomingEntries(null,rider.people,'guest').arrivals.map(p=>[p.uid,p.ride]),[['guest',0]]);
  const now=await call('host','poll');guests=incomingEntries(guests.known,now.people,'host');
  assert.deepEqual(guests.arrivals.map(p=>[p.uid,p.ride]),[['guest',0]]);
  assert.deepEqual(incomingEntries(guests.known,(await call('host','poll')).people,'host').arrivals,[]);
  const guestView=guests.known;
  await call('host','leave');sessions.delete('host');
  const hostBack=await call('host','join',{ride:equippedEntrance({ride:'دخول رياضي',entryStyle:4})});
  assert.deepEqual(incomingEntries(guestView,hostBack.people,'guest').arrivals.map(p=>[p.uid,p.ride]),[['host',4]]);
  assert.deepEqual(incomingEntries(incomingEntries(null,hostBack.people,'host').known,(await call('host','join',{ride:4})).people,'host').arrivals,[]);
  for(const id of [3,4])assert.equal(equippedEntrance({ride:'دخول رياضي',entryStyle:id}),id);
  assert.equal(equippedEntrance({ride:'دخول بصاروخ'}),6);assert.equal(equippedEntrance({ride:'',entryStyle:3}),0);
  for (const retired of [1,2,5,7,9,16]) assert.equal((await call('retired'+retired,'join',{ride:retired})).people.find(p=>p.uid==='retired'+retired).ride,0);
  assert.equal((await call('legacy','join',{ride:true})).people.find(p=>p.uid==='legacy').ride,0);
  sql.exec(`INSERT INTO premium_gift VALUES ('old-car','owner','legacy','midnight-car',unixepoch(),NULL),
    ('corvette','owner','plain','red-flame-corvette',unixepoch(),NULL);
    INSERT INTO premium_look VALUES ('legacy','entrance','midnight-car'),('plain','entrance','red-flame-corvette');`);
  assert.equal((await call('legacy','join')).people.find(p=>p.uid==='legacy').ride,0);
  assert.equal((await call('plain','join')).people.find(p=>p.uid==='plain').ride,24);
  sql.exec("DELETE FROM premium_look WHERE uid='plain' AND slot='entrance';");
  assert.equal((await call('plain','join',{ride:false})).people.find(p=>p.uid==='plain').ride,0);
  const mobile={mobile:true};
  const forged=await call('plain','join',{ride:17},mobile);
  assert.equal(forged.people.find(p=>p.uid==='plain').ride,0);
  sql.exec(`INSERT INTO premium_gift VALUES ('frame','owner','host','naval-crown',unixepoch(),NULL),
    ('ride','owner','host','royal-ocean-liner',unixepoch(),NULL);
    INSERT INTO premium_look VALUES ('host','frame','naval-crown'),('host','entrance','royal-ocean-liner');
    INSERT INTO short_profile(uid,name,avatar) VALUES ('host','Host','data:image/jpeg;base64,/9j/');
  `);
  const mobileHost=await call('host','join',{},mobile);
  assert.equal(mobileHost.people.find(p=>p.uid==='host').ride,17);
  assert.equal(mobileHost.people.find(p=>p.uid==='host').premiumFrame,'naval-crown');
  assert.deepEqual((await call('host','micPortraits',{uids:['host','plain']},mobile)).portraits.map(({uid,avatar})=>({uid,avatar})),
    [{uid:'host',avatar:'data:image/jpeg;base64,/9j/'}]);
  const videoHost=await call('host','join',{}, {...mobile,type:'video',room:'live'});
  assert.equal(videoHost.people.find(p=>p.uid==='host').premiumFrame,'naval-crown');
  assert.equal(videoHost.people.find(p=>p.uid==='host').ride,17);
});

test('room signals reach both editions exactly once, even when entrant leaves before poll; no old visits or unrelated rooms',async t=>{
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
  const db={prepare(query){return {query,bind(...args){return {
    run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)
  };}};},batch(statements){return statements.map(s=>s.query?sql.exec(s.query):s.run());}};
  const env={PI_GIFTS_DB:db,PI_GIFTS_NETWORK:'mainnet',CLIPI_OWNER_UID:'pi:rider'};
  const visits=new Map();
  const call=(user,op,extra={},room='entry',type='audio')=>{
    if(!visits.has(user))visits.set(user,crypto.randomUUID());
    return roomControls({env,input:{op,name:user,session:visits.get(user),...extra},room,user,host:user==='pi:host',
      ownerUid:'pi:host',type,path:'/room-control',json:(data,status=200)=>({status,...data}),mobile:!user.startsWith('pi:'),mediaToken:async()=>({canPublish:false})});
  };
  const host=await call('pi:host','join');
  const viewer=await call('phone-viewer','join');
  assert.deepEqual(viewer.entranceEvents.map(e=>e.uid),['phone-viewer']);
  let hostKnown=incomingEntries(null,host.people,'pi:host',host.entranceEvents).known;
  let phoneKnown=incomingEntries(null,viewer.people,'phone-viewer',viewer.entranceEvents).known;
  const id=crypto.randomUUID(),video='/owner-media/'+crypto.randomUUID();
  sql.prepare("INSERT INTO owner_admin_revision VALUES('entrances',?,1,'pi:rider',unixepoch(),'save','pi',1,0,0,?)").run(id,JSON.stringify({video,nameEn:'Synthetic entrance'}));
  sql.prepare("INSERT INTO owner_cosmetic_equipped VALUES('pi:rider','pi','entrances',?)").run(id);
  const join=await call('pi:rider','join');
  assert.equal(join.entranceEvents.length,1);
  assert.equal(join.entranceEvents[0].managedEntrance.video,video);
  const entrantId=join.entranceEvents[0].entranceId;
  await call('pi:rider','leave');
  for(const [user,known] of [['pi:host',hostKnown],['phone-viewer',phoneKnown]]){
    const received=await call(user,'poll');
    const next=incomingEntries(known,received.people,user,received.entranceEvents);
    const arrival=next.arrivals.find(e=>e.uid==='pi:rider');
    assert.equal(arrival.entranceId,entrantId);
    assert.equal(arrival.managedEntrance.video,video);
    assert.equal('audience' in arrival,false);
    assert.equal('visit' in arrival,false);
    const repeated=await call(user,'poll');
    assert.deepEqual(incomingEntries(next.known,repeated.people,user,repeated.entranceEvents).arrivals,[]);
  }
  const late=await call('pi:late','join');
  assert.deepEqual(late.entranceEvents.map(e=>e.uid),['pi:late']);
  assert.equal((await call('outsider','poll')).status,403);
  assert.equal((await call('phone-viewer','poll',{},'other')).status,404);
  const old=visits.get('phone-viewer');visits.delete('phone-viewer');
  const rejoin=await call('phone-viewer','join');
  assert.notEqual(visits.get('phone-viewer'),old);
  assert.deepEqual(rejoin.entranceEvents.map(e=>e.uid),['phone-viewer']);
  const again=await call('phone-viewer','join');
  assert.equal(again.entranceEvents[0].entranceId,rejoin.entranceEvents[0].entranceId);
  // A fast Android video admission receives its own actual effect immediately, not a placeholder.
  await call('pi:host','join',{},'video','video');
  visits.delete('phone-viewer');
  const boot=await call('phone-viewer','join',{fastVideoJoin:true},'video','video');
  assert.equal(boot.bootstrap,true);
  assert.deepEqual(boot.entranceEvents.map(e=>e.uid),['phone-viewer']);
  const bootKnown=incomingEntries(null,boot.people,'phone-viewer',boot.entranceEvents).known;
  const full=await call('phone-viewer','poll',{},'video','video');
  assert.deepEqual(incomingEntries(bootKnown,full.people,'phone-viewer',full.entranceEvents).arrivals,[]);
});

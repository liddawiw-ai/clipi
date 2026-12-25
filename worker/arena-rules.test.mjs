import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLobby,join,start,input,useBlast,advance,snapshot,zone,roundDuration,MAX_DURATION,LEGACY_DURATION,GRACE_DURATION,ARENA_RULES_VERSION,ZONE_PHASES,WEAPONS,AX,AY} from './arena-engine.mjs';
const begin=1_700_100_000_000,visit='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
function game(n=2,legacy=false){
 const state=makeLobby({id:'rules',room:'test',owner:'pi:0',seed:144,now:begin});
 if(legacy)delete state.rulesVersion;
 for(let i=0;i<n;i++)assert.equal(join(state,{uid:'pi:'+i,name:'P'+i,visit,id:'public-'+i},begin),null);
 assert.ok(start(state,begin));return state;
}
function isolated(kind,{shield=0,legacy=false}={}){
 const s=game(2,legacy);
 s.map.obstacles=[];s.pickups=[];
 Object.assign(s.players[0],{x:AX/2-50,y:AY/2,safeUntil:begin,weapon:kind});
 Object.assign(s.players[1],{x:AX/2+50,y:AY/2,safeUntil:begin,shield});
 return s;
}
function oneHit(s,t){
 const p=s.players[0];
 advance(s,t); // Worker advances simulation before accepting every new request.
 // A single input is only a request to fire. Extra client parameters cannot
 // alter the authoritative fictional game damage, shield, ammo class or state.
 assert.ok(input(s,p.uid,visit,{x:0,y:0,ax:1,ay:0,fire:true,damage:999,weapon:'scout',target:s.players[1].id},t));
 advance(s,t+50);
 if(s.status==='running')assert.ok(input(s,p.uid,visit,{x:0,y:0,fire:false},t+50));
 advance(s,t+500);
}
test('all ordinary fictional classes require multiple hits; sniper alone defeats full unshielded health in one',()=>{
 for(const kind of ['pistol','auto','shotgun']){
  const s=isolated(kind);
  oneHit(s,begin+1);
  assert.equal(s.players[1].health,100-WEAPONS[kind].damage,kind);
  assert.equal(s.players[1].alive,true,kind);
  assert.equal(s.status,'running',kind);
  let hits=1;
  while(s.status==='running'&&hits<12){oneHit(s,begin+1+hits*1500);hits++;}
  assert.ok(hits>1,kind);assert.equal(s.status,'finished',kind);assert.equal(s.winner,s.players[0].id,kind);
 }
 const s=isolated('scout');oneHit(s,begin+1);
 assert.equal(s.players[1].alive,false);assert.equal(s.status,'finished');assert.equal(s.winner,s.players[0].id);
});
test('shield mitigates the fictional sniper hit, and catalog/appearance do not confer combat gear',()=>{
 const s=isolated('scout',{shield:30});oneHit(s,begin+1);
 assert.equal(s.players[1].health,30);assert.equal(s.players[1].alive,true);assert.equal(s.players[1].shield,0);
 const fresh=game(20);
 assert.equal(fresh.players.length,20);assert.ok(fresh.players.every(p=>p.weapon===null&&p.health===100&&p.shield===0));
 assert.equal(fresh.pickups.filter(p=>p.kind==='scout').length,2);
 assert.ok(fresh.pickups.some(p=>p.kind==='shotgun'));
 assert.ok(fresh.pickups.some(p=>p.kind==='heal'));
 assert.ok(fresh.pickups.some(p=>p.kind==='shield'));
 assert.ok(fresh.pickups.every(p=>Object.hasOwn(WEAPONS,p.kind)||['heal','shield','blast'].includes(p.kind)));
});
test('eight-minute hard cap, full first 90-second grace, monotonic phases, and unambiguous server countdowns',()=>{
 const s=game(3);s.map.obstacles=[];s.pickups=[];
 assert.equal(roundDuration(s),480_000);assert.equal(MAX_DURATION,480_000);assert.equal(GRACE_DURATION,90_000);
 const first=zone(s,begin);assert.equal(first.phase,'grace');assert.equal(first.stage,0);assert.equal(first.until,90_000);
 assert.deepEqual(zone(s,begin+89_999),{...first,until:1});
 assert.equal(zone(s,begin+90_000).phase,'contract');assert.equal(zone(s,begin+90_000).stage,1);
 assert.equal(zone(s,begin+90_000).until,60_000);
 let old=first.r;
 for(let dt=1000;dt<=MAX_DURATION;dt+=1000){
  const z=zone(s,begin+dt);assert.ok(z.r<=old);assert.ok(z.until>=0);assert.equal(z.nextAt-(begin+dt),z.until);old=z.r;
 }
 assert.deepEqual(ZONE_PHASES.map(v=>v.at),[0,90_000,150_000,210_000,270_000,330_000,390_000,450_000,480_000]);
 const final=zone(s,begin+450_000);assert.equal(final.phase,'final');assert.equal(final.stage,7);assert.equal(final.until,30_000);
 assert.equal(zone(s,begin+MAX_DURATION).until,0);
 const data=snapshot(s,begin+1000);assert.equal(data.duration,480000);assert.equal(data.remaining,479000);assert.equal(data.rulesVersion,ARENA_RULES_VERSION);
 const last=zone(s,begin+MAX_DURATION);for(const p of s.players){p.x=last.x;p.y=last.y;p.health=100;}
 s.players[2].kills=2;s.players[1].kills=2; // equal health, shield, kills and distance: stable ID order.
 advance(s,begin+MAX_DURATION+20_000);
 assert.equal(s.status,'finished');assert.equal(s.endedAt,begin+MAX_DURATION);assert.equal(s.reason,'time');assert.equal(s.winner,s.players[1].id);
 assert.equal(snapshot(s,begin+MAX_DURATION+20_000).remaining,0);
});
test('original stored incomplete rounds retain their original three-minute duration and original fictional rules',()=>{
 const s=isolated('scout',{legacy:true});
 assert.equal(roundDuration(s),LEGACY_DURATION);assert.equal(LEGACY_DURATION,180_000);
 assert.equal(snapshot(s,begin).rulesVersion,1);assert.equal(snapshot(s,begin).duration,LEGACY_DURATION);
 assert.equal(zone(s,begin+30_000).r<zone(s,begin).r,true);
 oneHit(s,begin+1);assert.equal(s.players[1].health,51);assert.equal(s.status,'running');
 const untouched=game(20,true);assert.equal(untouched.pickups.some(p=>p.kind==='shotgun'),false);
});
test('trusted cosmetic IDs remain public-only, retain server selection on reconnect and never grant combat gear',()=>{
 const state=makeLobby({id:'appearance',room:'test',owner:'pi:0',seed:144,now:begin});
 const selected={wardrobe:'street-olive',helmet:'helmet-dark',pistol:'pistol-classic',uid:'pi:secret',health:999};
 const first={uid:'pi:0',name:'A',visit,id:'public-0',appearance:selected};
 assert.equal(join(state,first,begin),null);
 const snap=snapshot(state,begin);
 assert.deepEqual(snap.players[0].appearance,{wardrobe:'street-olive',helmet:'helmet-dark',pistol:'pistol-classic'});
 assert.equal(JSON.stringify(snap).includes('pi:secret'),false);
 selected.wardrobe='changed-outside';
 assert.equal(state.players[0].appearance.wardrobe,'street-olive');
 assert.equal(join(state,{...first,appearance:null},begin),null);
 assert.equal(state.players[0].appearance.wardrobe,'street-olive');
 assert.equal(join(state,{uid:'pi:1',name:'B',visit,id:'public-1'},begin),null);
 assert.ok(start(state,begin));
 assert.equal(join(state,{...first,appearance:{wardrobe:'new'}},begin),'ROUND_RUNNING');
 assert.equal(state.players[0].appearance.wardrobe,'street-olive');
 assert.equal(state.players[0].weapon,null);assert.equal(state.players[0].health,100);assert.equal(state.players[0].shield,0);
});
test('authoritative game sound ring survives a hit between snapshots, uses public IDs, expires and stays capped',()=>{
 const s=isolated('scout');oneHit(s,begin+1);
 assert.equal(s.shots.length,0);
 const snap=snapshot(s,begin+500);assert.equal(snap.soundEvents.length,2);assert.equal(snap.soundEvents[1].kind,'impact');assert.equal(snap.soundEvents[1].owner,s.players[0].id);assert.equal(snap.soundEvents[1].id,2);
 assert.equal(snap.soundEvents[0].kind,'scout');assert.equal(snap.soundEvents[0].owner,s.players[0].id);
 assert.equal(snap.soundEvents[0].id,1);assert.equal(JSON.stringify(snap.soundEvents).includes('pi:'),false);
 assert.equal(snapshot(s,begin+2000).soundEvents.length,0);
 const live=isolated('auto');live.players[1].x=AX/2+1000;
 for(let i=0;i<60;i++)oneHit(live,begin+1+i*1500);
 assert.equal(live.soundEvents.length,48);
 assert.equal(live.soundEvents.at(-1).id,60);assert.equal(live.soundEvents[0].id,13);
 assert.ok(live.soundEvents.every((e,i)=>i===0||e.id>live.soundEvents[i-1].id));
});

test('one-use fictional pulse requires a collected item, cannot defeat full health, respects cover, and emits authoritative cue',()=>{
 const s=game(3);s.map.obstacles=[];s.pickups=[];
 const [a,b,c]=s.players;
 Object.assign(a,{x:AX/2-70,y:AY/2,aim:0,safeUntil:begin});
 Object.assign(b,{x:AX/2+30,y:AY/2,safeUntil:begin});
 Object.assign(c,{x:AX/2+50,y:AY/2+40,safeUntil:begin});
 assert.equal(useBlast(s,a.uid,visit,begin+1),false);
 s.pickups=[{id:100,kind:'blast',x:a.x,y:a.y}];advance(s,begin+50);
 assert.equal(s.players[0].blast,1);assert.equal(snapshot(s,begin+50).players[0].blast,1);
 assert.equal(useBlast(s,'pi:unknown',visit,begin+60),false);
 assert.equal(useBlast(s,a.uid,'wrong',begin+60),false);
 s.map.obstacles=[{kind:'wall',x:AX/2+25,y:AY/2+30,w:16,h:16}];
 assert.equal(useBlast(s,a.uid,visit,begin+60),true);
 assert.equal(a.blast,0);assert.equal(a.health,100);
 assert.equal(b.health,62);assert.equal(b.alive,true);assert.equal(c.health,100);
 assert.equal(useBlast(s,a.uid,visit,begin+61),false);
 const cue=snapshot(s,begin+61).soundEvents.at(-1);
 assert.equal(cue.kind,'blast');assert.equal(cue.owner,a.id);assert.equal(cue.x,AX/2);assert.equal(cue.time,begin+60);
 assert.equal(game(20).pickups.filter(p=>p.kind==='blast').length,3);
 assert.equal(game(20,true).pickups.some(p=>p.kind==='blast'),false);
});

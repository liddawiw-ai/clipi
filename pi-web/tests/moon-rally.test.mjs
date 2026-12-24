import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceRace,advanceRivals,choosePassingLane,gearForSpeed,upcomingTurn,resolveRaceTraffic,newRivals,rallyRank,bendAt,formatTime,gapToReplay,ghostAt,MAX_TIME,medalFor,newRace,packReplay,STEP,TRACKS,unpackReplay,ROAD_HALF_WIDTH,CARS} from '../moon-rally.mjs';

function raceCourse(trackId,useCuts){
  const track=TRACKS[trackId],race=newRace(trackId);
  while(!race.finished&&!race.timedOut){
    const cut=track.cuts.find(c=>race.distance>=c.start-6&&race.distance<=c.end-5);
    const rock=track.rocks.find(r=>r.at>=race.distance&&r.at-race.distance<50);
    const target=!useCuts?0:cut?1.48*cut.side:rock?-rock.lane*.85:0;
    const bend=(bendAt(track,race.distance+2)-bendAt(track,race.distance))/2;
    const steer=Math.max(-1,Math.min(1,(target-race.lane)*4+bend*race.speed*.026));
    advanceRace(race,{steer,boost:useCuts&&race.speed>31&&race.boost>.23});
  }
  return race;
}

for(const [index,track] of TRACKS.entries()){
  test(track.en+' rewards steering, jumps and shortcuts and allows gold',()=>{
    const clean=raceCourse(index,false),fast=raceCourse(index,true);
    assert.equal(clean.finished,true);
    assert.equal(fast.finished,true);
    assert.ok(fast.time<clean.time-1);
    assert.equal(fast.distance,track.length);
    assert.equal(fast.splits.length,2);
    assert.ok(fast.splits[0]<fast.splits[1]&&fast.splits[1]<fast.time);
    assert.equal(fast.cuts,track.cuts.length);
    assert.ok(fast.jumps>=track.cuts.length);
    assert.equal(medalFor(track,fast.time),'gold');
    assert.equal(medalFor(track,clean.time),'silver');
  });
}

test('shared replay reconstructs a timed ghost for the correct course',()=>{
  const race=raceCourse(2,true),token=packReplay(race),replay=unpackReplay(token);
  assert.equal(replay.trackId,2);
  assert.ok(token.length<2250);
  assert.ok(Math.abs(replay.time-race.time)<=.001);
  assert.equal(ghostAt(replay,0).distance,0);
  assert.ok(ghostAt(replay,34).distance>ghostAt(replay,20).distance);
  assert.equal(ghostAt(replay,replay.time+4).distance,TRACKS[2].length);
  assert.equal(unpackReplay(token.slice(0,-2)),null);
  assert.equal(unpackReplay('a'.repeat(2251)),null);
  assert.equal(formatTime(59.9999),'1:00.000');
});

test('vehicle tuning changes straight-line and dirt performance',()=>{
  function measure(lane){
    return [0,1,2].map(carId=>{
      const race=newRace(0,carId);race.speed=32;race.lane=lane;
      for(let i=0;i<160;i++){
        const track=TRACKS[0],bend=(bendAt(track,race.distance+2)-bendAt(track,race.distance))/2;
        advanceRace(race,{steer:Math.max(-1,Math.min(1,(lane-race.lane)*5+bend*race.speed*.028))});
      }
      return race.speed;
    });
  }
  const road=measure(0),dirt=measure(1.6);
  assert.ok(road[1]>road[0]&&road[0]>road[2]);
  assert.ok(dirt[2]>dirt[0]&&dirt[0]>dirt[1]);
});

test('braking and steering award one boost charge per controlled drift',()=>{
  const race=newRace(0);
  race.speed=32;race.boost=.25;race.lane=-.65;
  for(let i=0;i<33;i++)advanceRace(race,{steer:1,brake:true});
  assert.equal(race.cleanDrifts,1);
  assert.ok(race.boost>.43);
  for(let i=0;i<15;i++)advanceRace(race,{steer:1,brake:true});
  assert.equal(race.cleanDrifts,1);
  advanceRace(race,{steer:0,brake:false});
  assert.equal(race.drift,0);
});

test('new challenge codes save the vehicle and old ones still load',()=>{
  const race=raceCourse(0,true);
  race.carId=2;
  const code=packReplay(race);
  const replay=unpackReplay(code);
  assert.equal(replay.carId,2);
  const bytes=Buffer.from(code,'base64url');
  const legacy=Buffer.concat([bytes.subarray(0,6),bytes.subarray(7)]);
  legacy[0]=1;
  const old=unpackReplay(legacy.toString('base64url'));
  assert.equal(old.carId,0);
  assert.deepEqual(old.samples,replay.samples);
  const checkpoint=ghostAt(replay,30).distance;
  assert.ok(Math.abs(gapToReplay(replay,checkpoint,29)+1)<.01);
  assert.ok(Math.abs(gapToReplay(replay,checkpoint,31)-1)<.01);
});

test('night race stops at the time limit and cannot be shared as completed',()=>{
  const race=newRace(2);
  race.time=MAX_TIME-STEP/2;
  advanceRace(race,{steer:1,brake:true});
  assert.equal(race.timedOut,true);
  assert.equal(race.finished,false);
  assert.equal(race.time,MAX_TIME);
  assert.equal(packReplay(race),'');
});

test('obstacles slow the car on the ground and a ramp lets it clear nearby obstacles',()=>{
  const race=newRace(0);
  race.speed=35;race.distance=389.7;race.lane=.4;
  advanceRace(race,{steer:0});
  assert.equal(race.incidents,1);
  assert.ok(race.speed<21);
  race.speed=35;race.distance=1124.8;race.lane=-.45;
  for(let i=0;i<50;i++)advanceRace(race,{steer:0});
  assert.equal(race.jumps,1);
  assert.equal(race.incidents,1);
});


test('four-car race uses deterministic independent rivals on each existing track',()=>{
  for(let trackId=0;trackId<TRACKS.length;trackId++){
    const first=newRivals(trackId),second=newRivals(trackId);
    assert.equal(first.length,3);
    assert.equal(new Set(first.map(r=>r.name)).size,3);
    for(let ticks=0;ticks<MAX_TIME/STEP&&first.some(r=>!r.finished&&!r.timedOut);ticks++){
      advanceRivals(first);advanceRivals(second);
    }
    assert.ok(first.every(r=>r.finished&&r.distance===TRACKS[trackId].length));
    assert.deepEqual(first.map(r=>r.time),second.map(r=>r.time));
    assert.equal(new Set(first.map(r=>r.time)).size,3);
    const times=first.map(r=>r.time).sort((a,b)=>a-b);
    assert.equal(rallyRank({finished:true,time:times[0]-.01},first),1);
    assert.equal(rallyRank({finished:true,time:(times[0]+times[1])/2},first),2);
    assert.equal(rallyRank({finished:true,time:times[2]+.01},first),4);
  }
});
test('live position reflects distance and finished rivals, never a fake timer',()=>{
  const rivals=newRivals(0),player=newRace(0);
  player.distance=40;rivals[0].distance=20;rivals[1].distance=50;rivals[2].distance=70;
  assert.equal(rallyRank(player,rivals),3);
  player.distance=80;assert.equal(rallyRank(player,rivals),1);
  rivals[0].finished=true;rivals[0].time=50;assert.equal(rallyRank(player,rivals),2);
  player.finished=true;player.time=49.9;assert.equal(rallyRank(player,rivals),1);
  assert.equal(rallyRank(player,[]),1);
});

test('wide-road upgrade and faster car targets preserve existing lane/replay coordinates',()=>{
  assert.equal(ROAD_HALF_WIDTH,7.5);
  assert.deepEqual(CARS.map(c=>c.style),['rally','gt','raid']);
  assert.ok(CARS.every(c=>c.speed>=41&&c.boostSpeed>=56));
  const grid=newRivals(0);
  assert.ok(grid[1].distance>grid[0].distance&&grid[0].lane<-.55&&grid[2].lane>.55);
  const race=newRace(0,1);
  for(let i=0;i<60;i++)advanceRace(race,{steer:0,boost:true});
  assert.ok(race.speed>0);
  const replay=unpackReplay(packReplay(raceCourse(0,true)));
  assert.ok(replay.samples.every(s=>Math.abs(s.lane)<=1.81));
});

import {RallyInputs,suppressGameCallout} from '../moon-rally-input.mjs';

test('multitouch hold and release remains independent even without pointer capture',()=>{
  const fake=()=>({attrs:new Map(),setAttribute(k,v){this.attrs.set(k,v)},removeAttribute(k){this.attrs.delete(k)},setPointerCapture(){throw Error('capture unavailable')}});
  const left=fake(),boost=fake(),controls=new RallyInputs();
  const press=(id,target,action)=>controls.pointerDown({pointerId:id,currentTarget:target,pointerType:'touch',preventDefault(){}},action);
  press(1,left,'left');press(2,boost,'boost');press(3,left,'left');controls.set('ArrowRight','right');
  assert.deepEqual([...controls.values()],['left','boost','left','right']);
  controls.delete(1);assert.ok(left.attrs.has('data-held'));controls.delete(3);assert.ok(!left.attrs.has('data-held'));
  controls.delete(2);assert.ok(!boost.attrs.has('data-held'));assert.deepEqual([...controls.values()],['right']);
  press(4,boost,'boost');controls.clear();assert.equal([...controls.values()].length,0);assert.ok(!boost.attrs.has('data-held'));
});
test('blocks callout only on Rally controls, keeps challenge URL input selectable',()=>{
  let prevented=0;const event={preventDefault(){prevented++},target:{closest:selector=>selector==='.moon-rally'?{}:null}};
  suppressGameCallout(event);assert.equal(prevented,1);
  suppressGameCallout({...event,target:{closest:()=>null}});assert.equal(prevented,1);
  suppressGameCallout({...event,target:{closest:()=>({})}});assert.equal(prevented,1); // editable challenge input
});
test('traffic contact slows and separates a player without affecting time trials',()=>{
  const player=newRace(0),rival=newRace(0,1);Object.assign(player,{time:5,distance:120,speed:43,lane:0});
  Object.assign(rival,{time:5,distance:122,speed:30,lane:.03});
  assert.equal(resolveRaceTraffic(player,[]),false);assert.equal(resolveRaceTraffic(player,[rival]),true);
  assert.ok(player.speed<43&&player.lane<0&&player.incidents===1);
  assert.equal(resolveRaceTraffic(player,[rival]),false);assert.equal(player.incidents,1);
});
test('steering has smooth response and recovers when controls release',()=>{
  const race=newRace(0);race.speed=30;
  advanceRace(race,{steer:1});assert.ok(race.steeringValue>0&&race.steeringValue<1);
  for(let i=0;i<30;i++)advanceRace(race,{steer:0});assert.ok(race.steeringValue<.001);
});

import {CAR_SPRITES} from '../moon-rally-car-sprites.mjs';

test('six original 3D sprites are bundled locally with lightweight WebP',()=>{
  assert.equal(CAR_SPRITES.length,6);
  assert.ok(CAR_SPRITES.every(url=>url.startsWith('data:image/webp;base64,')&&url.length<22000));
  assert.ok(CAR_SPRITES.reduce((n,url)=>n+url.length,0)<130000);
  assert.equal(new Set(CAR_SPRITES).size,6);
  for(const url of CAR_SPRITES){
    const bytes=Buffer.from(url.split(',')[1],'base64');
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.equal(bytes.toString('ascii',12,16),'VP8X');
    const width=1+bytes.readUIntLE(24,3),height=1+bytes.readUIntLE(27,3);
    assert.equal(width,270);assert.ok(height>=160&&height<260);
    assert.ok(bytes[20]&0x10,'sprite has transparency');
  }
});

import {CANYON_SPRITES,ROCK_SPRITES} from '../moon-rally-terrain-assets.mjs';
import {collectRoadRows} from '../moon-rally-scene.mjs';
test('continuous road geometry uses one ordered ribbon from horizon through foreground',()=>{
  const rows=collectRoadRows(depth=>({z:depth,x:200+Math.sin(depth*.01)*15,y:280+5700/depth,w:2200/depth}));
  assert.ok(rows.length>35&&rows.length<130);
  assert.ok(rows.every((row,i)=>!i||row.y>rows[i-1].y));
  assert.ok(rows[0].y<300&&rows.at(-1).y>844);
});
test('camera follows physically and body returns to center after release',()=>{
  const race=newRace(0);race.speed=38;
  for(let i=0;i<25;i++)advanceRace(race,{steer:1});
  assert.ok(race.cameraLane>0&&race.cameraLane<race.lane&&race.bodyRoll>0);
  for(let i=0;i<90;i++)advanceRace(race,{steer:0});
  assert.ok(Math.abs(race.bodyRoll)<.02&&Math.abs(race.suspension)<.2);
});
test('nearby rivals choose open passing lines rather than blindly overlapping',()=>{
  const rival={...newRace(0),rivalIndex:0,time:7,distance:150,lane:0};
  const traffic=[{...newRace(0),distance:161,lane:0},{...newRace(0),distance:158,lane:-.69}];
  assert.equal(choosePassingLane(rival,0,traffic),.70);
  assert.equal(choosePassingLane(rival,1.48,traffic),1.48);
  const actual=newRivals(0);actual.forEach((r,i)=>Object.assign(r,{time:7,distance:100+i*7,lane:i===0?0:-.7,speed:32}));
  const player={...newRace(0),distance:117,lane:0,speed:25,time:7};
  advanceRivals(actual,STEP,player);
  assert.ok(actual.every(r=>Number.isFinite(r.lane)));
});
test('gear cues follow speed and corner cue stays bounded',()=>{
  assert.equal(gearForSpeed(0),1);assert.equal(gearForSpeed(54),6);
  assert.ok(gearForSpeed(30)>gearForSpeed(16));
  for(const track of TRACKS)for(let d=0;d<track.length;d+=60)assert.ok(Math.abs(upcomingTurn(track,d))<=1);
});
test('all three tracks use distinct original rendered canyon and rock assets',()=>{
  assert.equal(CANYON_SPRITES.length,3);assert.equal(ROCK_SPRITES.length,3);
  assert.ok(ROCK_SPRITES.every(row=>row.length===2));
  const images=[...CANYON_SPRITES,...ROCK_SPRITES.flat()];
  assert.ok(images.every(url=>url.startsWith('data:image/webp;base64,')));
  assert.equal(new Set(images).size,9);
  assert.ok(images.reduce((n,url)=>n+url.length,0)<125000);
});

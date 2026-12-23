import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceRace,advanceRivals,newRivals,rallyRank,bendAt,formatTime,gapToReplay,ghostAt,MAX_TIME,medalFor,newRace,packReplay,STEP,TRACKS,unpackReplay,ROAD_HALF_WIDTH,CARS} from '../moon-rally.mjs';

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

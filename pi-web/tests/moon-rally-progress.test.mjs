import test from 'node:test';
import assert from 'node:assert/strict';
import {newRace,advanceRace,bendAt,MAX_TIME,STEP,TRACKS} from '../moon-rally.mjs';
import {rallyNextCourse,rallyClearedStage,rallyAccountKey} from '../moon-rally-progress.mjs';

function drive(courseId){
  const track=TRACKS[courseId],race=newRace(courseId);
  while(!race.finished&&!race.timedOut){
    const bend=(bendAt(track,race.distance+2)-bendAt(track,race.distance))/2;
    const steer=Math.max(-1,Math.min(1,-race.lane*4+bend*race.speed*.026));
    advanceRace(race,{steer});
  }
  return race;
}

test('campaign saves the next course at every genuine finish, including a full campaign',()=>{
  let checkpoint=1;
  assert.equal(rallyNextCourse(checkpoint),0);
  for(let i=0;i<TRACKS.length;i++){
    const race=drive(i);
    assert.equal(race.finished,true);
    const stage=rallyClearedStage(race,checkpoint);
    assert.equal(stage,i+1);
    // A saved checkpoint can be reopened without retaining the race object.
    checkpoint=JSON.parse(JSON.stringify(stage+1));
    assert.equal(rallyNextCourse(checkpoint),Math.min(i+1,TRACKS.length-1));
  }
  assert.equal(checkpoint,4);
  assert.equal(rallyClearedStage(drive(2),checkpoint),null);
  assert.equal(rallyNextCourse(checkpoint),2,'all-complete does not create a nonexistent track');
});
test('pausing or losing before finish cannot advance the campaign',()=>{
  const partiallyDriven=newRace(1);
  for(let i=0;i<100;i++)advanceRace(partiallyDriven,{steer:0});
  assert.equal(rallyClearedStage(partiallyDriven,2),null);
  partiallyDriven.time=MAX_TIME-STEP/2;
  advanceRace(partiallyDriven,{brake:true,steer:0});
  assert.equal(partiallyDriven.timedOut,true);
  assert.equal(rallyClearedStage(partiallyDriven,2),null);
  assert.equal(rallyNextCourse(2),1);
});
test('replays and out-of-order free play remain possible without skipping a stage',()=>{
  const oldCourse=drive(0),laterCourse=drive(2);
  assert.equal(rallyClearedStage(oldCourse,2),null);
  assert.equal(rallyClearedStage(laterCourse,2),null);
  assert.equal(rallyClearedStage(drive(1),2),2);
  assert.equal(rallyClearedStage({...oldCourse,distance:1},1),null);
});
test('legacy records stay untouched and account-specific record and car keys cannot overlap',()=>{
  const prefix='clipi.moonRally.records.v1';
  assert.equal(rallyAccountKey(prefix,undefined),null);
  assert.equal(rallyAccountKey(prefix,'phone:alice'),null);
  assert.notEqual(rallyAccountKey(prefix,'pi:alice'),prefix);
  assert.notEqual(rallyAccountKey(prefix,'pi:alice'),rallyAccountKey(prefix,'pi:bob'));
  assert.notEqual(rallyAccountKey(prefix,'pi:a/b'),rallyAccountKey(prefix,'pi:a%2Fb'));
});

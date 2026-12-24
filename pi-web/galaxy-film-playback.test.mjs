import test from 'node:test';
import assert from 'node:assert/strict';
import {createGalaxyFilmProgressTracker,galaxyWingFilmDurationMs} from './galaxy-film-playback.mjs';

test('Galaxy Sweeper does not end at a poster timeout or a buffering wall-clock duration',()=>{
  const progress=createGalaxyFilmProgressTracker(0);
  assert.equal(galaxyWingFilmDurationMs,12011);
  assert.equal(progress({currentTime:1,duration:NaN},1000),'active');
  assert.equal(progress({currentTime:3.5,duration:NaN},3500),'active');
  assert.equal(progress({currentTime:3.5,duration:12.011},10000),'active');
  assert.equal(progress({currentTime:7.2,duration:12.011},14000),'active');
  assert.equal(progress({currentTime:9.8,duration:12.011},16600),'active');
  assert.equal(progress({currentTime:11.9,duration:12.011},18700),'active');
  assert.equal(progress({currentTime:12.011,duration:12.011,ended:true},18811),'ended');
});
test('lost ended event only finishes after the actual playhead reaches the end',()=>{
  const progress=createGalaxyFilmProgressTracker(0);
  assert.equal(progress({currentTime:11.9,duration:NaN},12000),'active');
  assert.equal(progress({currentTime:12.011,duration:NaN},12200),'active');
  assert.equal(progress({currentTime:12.011,duration:NaN},12700),'ended');
});
test('a genuine non-progressing video is bounded without killing active playback',()=>{
  const progress=createGalaxyFilmProgressTracker(0);
  assert.equal(progress({currentTime:0,duration:NaN},9999),'active');
  assert.equal(progress({currentTime:0,duration:NaN},10000),'stalled');
  const playing=createGalaxyFilmProgressTracker(0);
  assert.equal(playing({currentTime:5,duration:12.011},5000),'active');
  assert.equal(playing({currentTime:5,duration:12.011},14999),'active');
  assert.equal(playing({currentTime:5,duration:12.011},15000),'stalled');
});

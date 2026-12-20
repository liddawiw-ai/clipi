import assert from 'node:assert/strict';
import test from 'node:test';
import {androidCameraFilterPresets as defaults} from '../android-camera-filter-presets.mjs';
import {parseLookPresets} from '../filters/look-presets.mjs';

test('a compatible update can change camera icons and default strengths',()=>{
  assert.deepEqual(parseLookPresets(JSON.stringify(defaults)),defaults);
  const updated=[defaults[0],{...defaults[1],en:'Soft studio',path:'M4 12h16',intensity:.91}];
  assert.deepEqual(parseLookPresets(JSON.stringify(updated)),updated);
});

test('invalid camera catalogues fall back to the bundled filters',()=>{
  for(const preset of [
    {...defaults[1],id:'unsupported'},
    {...defaults[1],path:'<img>'},
    {...defaults[1],intensity:200},
    defaults[0],
  ]){
    assert.equal(parseLookPresets(JSON.stringify([defaults[0],preset])),defaults);
  }
  assert.equal(parseLookPresets('broken JSON'),defaults);
});

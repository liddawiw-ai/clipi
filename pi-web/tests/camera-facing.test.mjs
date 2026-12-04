import assert from 'node:assert/strict';
import test from 'node:test';
import {isFrontCamera} from '../camera-facing.mjs';

test('camera orientation uses actual facing before requested facing',()=>{
  assert.equal(isFrontCamera({getSettings:()=>({facingMode:'environment'}),getConstraints:()=>({facingMode:'user'})},'user'),false);
  assert.equal(isFrontCamera({getSettings:()=>({facingMode:'user'})},'environment'),true);
});

test('older camera tracks use known constraints or the requested facing',()=>{
  assert.equal(isFrontCamera({getConstraints:()=>({facingMode:{exact:['environment']}})},'user'),false);
  assert.equal(isFrontCamera({getConstraints:()=>({facingMode:{ideal:'user'}})},'environment'),true);
  assert.equal(isFrontCamera({},'environment'),false);
  assert.equal(isFrontCamera({},'user'),true);
});

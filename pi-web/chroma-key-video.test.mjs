import test from 'node:test';
import assert from 'node:assert/strict';
import {blackKeyOpaque,blackKeyThreshold,luminanceKeyAlpha,luminanceKeyFragmentShader,videoSafetyTimeoutMs} from './chroma-key-video.mjs';

test('luminance key removes black and preserves dark ship detail',()=>{
  assert.equal(luminanceKeyAlpha(0),0);
  assert.ok(luminanceKeyAlpha((blackKeyThreshold+blackKeyOpaque)/2)>0);
  assert.equal(luminanceKeyAlpha(.02),1);
  assert.match(luminanceKeyFragmentShader,/dot\(color\.rgb,vec3\(0\.2126,0\.7152,0\.0722\)\)/);
  assert.match(luminanceKeyFragmentShader,/smoothstep/);
  assert.doesNotMatch(luminanceKeyFragmentShader,/mix-blend-mode/);
});

test('video cleanup safety timeout is duration plus 500 milliseconds',()=>{
  assert.equal(videoSafetyTimeoutMs(7200),7700);
  assert.equal(videoSafetyTimeoutMs(undefined,12000),12500);
});

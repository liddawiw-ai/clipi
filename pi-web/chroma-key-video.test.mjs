import test from 'node:test';
import assert from 'node:assert/strict';
import {blackKeyOpaque,blackKeyThreshold,luminanceKeyAlpha,luminanceKeyFragmentShader,videoSafetyTimeoutMs} from './chroma-key-video.mjs';
import {removeGalaxySweeperMatte} from './galaxy-sweeper-matte.mjs';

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

test('Galaxy Sweeper removes exterior black but preserves enclosed dark hull and blue engine',()=>{
  const rgb=(r,g,b)=>[r,g,b,255], bg=rgb(0,0,0), hull=rgb(60,60,60);
  const pixels=new Uint8ClampedArray([
    ...bg,...bg,...bg,...bg,...bg,
    ...bg,...hull,...hull,...hull,...bg,
    ...bg,...hull,...bg,...rgb(8,15,83),...bg,
    ...bg,...hull,...hull,...hull,...bg,
    ...bg,...bg,...bg,...bg,...bg,
  ]);
  removeGalaxySweeperMatte(pixels,5,5);
  assert.deepEqual(Array.from(pixels).filter((_,i)=>i%4===3),[
    0,0,0,0,0,0,255,255,255,0,0,255,255,255,0,0,255,255,255,0,0,0,0,0,0,
  ]);
});

test('Galaxy Sweeper keys green and blue backdrops without keying enclosed detail',()=>{
  for(const key of [[18,215,4,255],[9,12,210,255]]){
    const pixels=new Uint8ClampedArray([...key,...key,...key,...key,30,30,30,255,...key,...key,...key,...key]);
    removeGalaxySweeperMatte(pixels,3,3);
    assert.equal(pixels[3],0);
    assert.equal(pixels[4*4+3],255);
    assert.equal(pixels[8*4+3],0);
  }
});

test('Galaxy Sweeper feathers dim exterior blue engine glow without removing the metal hull',()=>{
  const rgb=(r,g,b)=>[r,g,b,255], bg=rgb(0,0,0);
  const glow=rgb(4,18,42), metal=rgb(33,37,41), hot=rgb(18,90,225);
  const pixels=new Uint8ClampedArray([
    ...bg,...bg,...bg,...bg,...bg,
    ...bg,...glow,...metal,...hot,...bg,
    ...bg,...bg,...bg,...bg,...bg,
  ]);
  removeGalaxySweeperMatte(pixels,5,3);
  assert.equal(pixels[3],0);
  assert.ok(pixels[(5+1)*4+3]>0&&pixels[(5+1)*4+3]<255);
  assert.equal(pixels[(5+2)*4+3],255);
  assert.equal(pixels[(5+3)*4+3],255);
});

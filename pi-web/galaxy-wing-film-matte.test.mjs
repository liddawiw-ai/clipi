import test from 'node:test';
import assert from 'node:assert/strict';
import {isGalaxyWingFilm,applyGalaxyWingFilmMatte,galaxyExteriorLight} from './galaxy-wing-film-matte.mjs';

test('the source-specific masks are used only for the verified 12-second wing film',()=>{
  assert.ok(isGalaxyWingFilm('https://clipi-mainnet.liddawiw.workers.dev/owner-media/4d230de6-1eae-4fb7-8ad9-e673ef3304ed'));
  assert.ok(isGalaxyWingFilm('/owner-media/4d230de6-1eae-4fb7-8ad9-e673ef3304ed?cache=1'));
  assert.equal(isGalaxyWingFilm('/owner-media/db56a427-6eba-4989-942e-a8791ba8bd14'),false);
  assert.equal(isGalaxyWingFilm(null),false);
});
test('black halo disappears and dark steel and blue exhaust remain in the opened-wing scene',()=>{
  const w=216,h=384,frame=new Uint8ClampedArray(w*h*4);
  for(let i=3;i<frame.length;i+=4)frame[i]=255;
  const pixel=(x,y)=>4*(y*w+x);
  const hue=(x,y,r,g,b)=>frame.set([r,g,b,255],pixel(x,y));
  hue(40,190,3,13,42); // blue glow outside the protected fuselage
  hue(135,190,30,33,35); // dark metal in the central body
  hue(20,190,0,0,255); // vivid blue flame
  applyGalaxyWingFilmMatte(frame,w,h,8.5);
  assert.equal(frame[pixel(10,10)+3],0);
  assert.equal(frame[pixel(40,190)+3],0); // dim blue haze no longer casts a shadow
  assert.equal(frame[pixel(135,190)+3],255);
  assert.equal(frame[pixel(20,190)+3],255);
});
test('after the ship has exited, the remaining sparks and smoke have no opaque dark backing',()=>{
  const frame=new Uint8ClampedArray([12,13,15,255,6,70,210,255]);
  applyGalaxyWingFilmMatte(frame,2,1,11.5);
  assert.ok(frame[3]<10);
  assert.ok(frame[7]>100&&frame[7]<255);
});
test('screen layer cannot darken a bright room, while the ship remains opaque',()=>{
  const w=216,h=384,frame=new Uint8ClampedArray(w*h*4),glow=new Uint8ClampedArray(frame.length);
  for(let i=3;i<frame.length;i+=4)frame[i]=255;
  const p=(x,y)=>4*(y*w+x);
  frame.set([3,13,42,255],p(40,190));
  frame.set([30,33,35,255],p(135,190));
  frame.set([8,8,8,255],p(10,10));
  applyGalaxyWingFilmMatte(frame,w,h,8.5,glow);
  assert.equal(frame[p(40,190)+3],0);
  assert.deepEqual([...glow.slice(p(40,190),p(40,190)+4)],[0,0,0,0]);
  assert.equal(frame[p(135,190)+3],255);
  assert.equal(glow[p(10,10)+3],0);
});

test('dark metal enclosed by the hull is fully opaque, while exterior-connected gaps remain clear',()=>{
  const w=216,h=384,frame=new Uint8ClampedArray(w*h*4),glow=new Uint8ClampedArray(frame.length);
  for(let i=3;i<frame.length;i+=4)frame[i]=255;
  const p=(x,y)=>4*(y*w+x);
  // A black enclosed panel within the verified central fuselage.
  for(let y=185;y<=195;y++)for(let x=130;x<=140;x++)
    if(x===130||x===140||y===185||y===195)frame.set([88,92,99,255],p(x,y));
  applyGalaxyWingFilmMatte(frame,w,h,8.5,glow);
  assert.deepEqual([...frame.slice(p(135,190),p(135,190)+4)],[0,0,0,255]);
  assert.equal(frame[p(125,190)+3],0);
  assert.equal(glow[p(130,190)+3],0);
});
test('blank decoder frames are rejected when a ship is expected, not during the tail',()=>{
  const w=216,h=384,frame=new Uint8ClampedArray(w*h*4);
  for(let i=3;i<frame.length;i+=4)frame[i]=255;
  for(const time of [1.25,2.5,3.5,5,9.5]){
    const result=applyGalaxyWingFilmMatte(frame.slice(),w,h,time);
    assert.equal(result.expectsHull,true, String(time));
    assert.equal(result.valid,false, String(time));
  }
  assert.equal(applyGalaxyWingFilmMatte(frame.slice(),w,h,11.5).valid,true);
});

test('exterior light is intrinsically translucent: no black haze even under normal alpha on bright room',()=>{
  for(const rgb of [[9,10,12],[40,41,42],[110,112,110],[4,13,42]])
    assert.deepEqual(galaxyExteriorLight(...rgb),[0,0,0,0]);
  const emitted=galaxyExteriorLight(8,35,125);
  assert.ok(emitted[3]>0&&emitted[3]<.5);
  assert.ok(emitted.slice(0,3).every(c=>c>=168));
  const spread=emitted.slice(0,3).map(c=>205*(1-emitted[3])+c*emitted[3]);
  assert.ok(spread.every(c=>c>195));
  assert.ok(galaxyExteriorLight(20,96,255)[3]>.95);
});

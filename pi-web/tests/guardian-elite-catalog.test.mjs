import test from 'node:test';
import assert from 'node:assert/strict';
import {hubPlanes,byPlaneId,planeSvg,gameModifiers} from '../guardian-elite-catalog.mjs';
test('120 distinct catalog planes, levels and all 20 price points',()=>{
 assert.equal(hubPlanes.length,120);
 assert.equal(new Set(hubPlanes.map(p=>p.id)).size,120);
 assert.equal(new Set(hubPlanes.map(p=>p.en)).size,120);
 assert.equal(new Set(hubPlanes.map(p=>p.ar)).size,120);
 assert.deepEqual([...new Set(hubPlanes.map(p=>p.pricePi))].sort((a,b)=>a-b),Array.from({length:20},(_,i)=>i+1));
 assert.ok(hubPlanes.every(p=>p.price===p.pricePi*1000000&&p.level>=1&&p.level<=10));
});
test('unique aircraft graphics and different actual gameplay modifiers',()=>{
 assert.equal(new Set(hubPlanes.map(p=>planeSvg(p).match(/<path d="([^"]+)/)?.[1])).size,120);
 assert.equal(new Set(hubPlanes.map(p=>JSON.stringify(gameModifiers(p)))).size,120);
 assert.ok(hubPlanes.every(p=>Object.values(gameModifiers(p)).every(n=>n>0.8&&n<1.3)));
 assert.equal(byPlaneId('invalid'),null);
});

import {extremeRules,attackRating,arcadePower} from '../guardian-elite-catalog.mjs';
test('extreme challenge scales with tier and stage; remains bounded',()=>{
 const base={waveDuration:40,spawnInterval:6.2,enemySpeed:130,enemyHealth:1,bossHealth:170,bossSpeed:105,rockInterval:5.2,rockSpeed:83,rockLimit:2};
 for(const c of hubPlanes) {
  const r=extremeRules(base,1,c),later=extremeRules(base,10,c);
  assert.ok(r.pressure>1&&later.pressure>r.pressure);
  assert.ok(r.enemyHealth>=2&&r.bossHealth>base.bossHealth);
  assert.ok(r.spawnInterval<base.spawnInterval&&r.spawnInterval>=1.7);
  assert.ok(attackRating(c)<=100&&arcadePower(c)>1);
 }
 const early=extremeRules(base,1,hubPlanes[0]),late=extremeRules(base,1,hubPlanes[9]);
 assert.ok(late.bossHealth>early.bossHealth&&late.enemyHealth>=early.enemyHealth&&late.spawnInterval<early.spawnInterval);
});

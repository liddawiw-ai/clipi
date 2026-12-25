import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adultFacialPoint,adultTorsoPoint} from '../arena-anatomy-detail.mjs';
import {ACTOR_HEIGHT_M,ACTOR_SHOULDER_M} from '../arena-world.mjs';
test('adult facial details subtly strengthen contours while retaining anatomical height',()=>{
 assert.equal(ACTOR_HEIGHT_M,1.8);assert.equal(ACTOR_SHOULDER_M,.45);
 const jaw=adultFacialPoint(.058,1.559,-.085),chin=adultFacialPoint(.024,1.536,-.123),brow=adultFacialPoint(.032,1.659,-.132),nose=adultFacialPoint(.008,1.624,-.157);
 assert.ok(jaw[0]>.064&&jaw[0]<.076);assert.ok(chin[1]<1.533&&chin[1]>1.52);assert.ok(brow[2]<-.136);assert.ok(nose[2]<-.161);
 const anatomy=JSON.parse(readFileSync(new URL('../assets/arena/real3d/human-anatomy.json',import.meta.url),'utf8'));
 for(let i=0;i<anatomy.head.positions.length;i+=3){
   const p=anatomy.head.positions.slice(i,i+3),q=adultFacialPoint(...p);
   assert.ok(q.every(Number.isFinite));assert.ok(Math.hypot(...q.map((x,j)=>x-p[j]))<.027);assert.ok(q[1]<ACTOR_HEIGHT_M);
 }
 const c=adultTorsoPoint(.075,1.295,-.12);assert.ok(c[2]<-.13);
 assert.ok(Math.abs(adultTorsoPoint(.204,1.40,-.08)[0])<=ACTOR_SHOULDER_M/2);
});
function webpDimensions(buf){
 assert.equal(buf.toString('ascii',0,4),'RIFF');
 for(let off=12;off+8<buf.length;){const tag=buf.toString('ascii',off,off+4),n=buf.readUInt32LE(off+4),i=off+8;
 if(tag==='VP8X')return [1+buf.readUIntLE(i+4,3),1+buf.readUIntLE(i+7,3)];
 if(tag==='VP8 '){assert.equal(buf.readUIntLE(i+3,3),0x2a019d);return[buf.readUInt16LE(i+6)&0x3fff,buf.readUInt16LE(i+8)&0x3fff];}
 if(tag==='VP8L'){const bits=buf.readUInt32LE(i+1);return [(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1];}
 off=i+n+(n%2);}
 throw Error('Unknown WebP dimensions');
}
test('generated face maps are native 1024px detail, compact and local',()=>{
 for(const file of ['uniform-skin-detail.webp','uniform-skin-normal.webp']){
 const buf=readFileSync(new URL('../assets/arena/real3d/'+file,import.meta.url));assert.deepEqual(webpDimensions(buf),[1024,1024]);assert.ok(buf.length<200_000);
 }
});

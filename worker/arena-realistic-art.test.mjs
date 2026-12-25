import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';
const dir=new URL('../pi-web/assets/arena/',import.meta.url);
const read=name=>readFileSync(new URL(name,dir));
const names=['soldiers','props','ground','hero'].map(x=>'arena-realistic-'+x+'.webp');
function dimensions(bytes){
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
 const kind=bytes.toString('ascii',12,16);
 if(kind==='VP8X')return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
 if(kind==='VP8 ')return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
 if(kind==='VP8L'){const packed=bytes.readUInt32LE(21);return [(packed&0x3fff)+1,((packed>>>14)&0x3fff)+1];}
 throw Error('Unknown WebP frame '+kind);
}
test('original realistic atlas carries 8 directions × 7 poses × 2 equipment states and fits mobile budget',()=>{
 const m=JSON.parse(read('arena-realistic-atlas.json'));const all=names.map(read);
 const [sw,sh]=dimensions(all[0]),[pw,ph]=dimensions(all[1]),[gw,gh]=dimensions(all[2]);
 const s=m.soldier;
 assert.equal(s.directions,8);assert.equal(s.frames,7);assert.equal(s.rows,14);
 assert.equal(sw,s.cellW*8);assert.equal(sh,s.cellH*14);
 assert.ok(s.anchorX>0&&s.anchorX<s.cellW&&s.anchorY>0&&s.anchorY<s.cellH);
 assert.equal(all[0][20]&0x10,0x10,'Transparent character sprites');
 assert.equal(all[1][20]&0x10,0x10,'Transparent prop sprites');
 assert.equal(gw,m.ground.tile*2);assert.equal(gh,m.ground.tile*2);
 assert.equal(Object.keys(m.props).length,14);
 for(const [key,p] of Object.entries(m.props)){assert.ok(p.x>=0&&p.y>=0&&p.x+p.w<=pw&&p.y+p.h<=ph,key+' atlas bounds');assert.ok(Number.isFinite(p.ax)&&Number.isFinite(p.ay));}
 assert.ok(all.reduce((n,b)=>n+b.length,0)<1_100_000,'All four compressed visual files total under 1.1MB');
});
test('production worker serves hashed WebP game art through its existing public asset cache',async()=>{
 const binary=read(names[0]),path='/pi-assets/arena-realistic-soldiers-ABCDEFGH.webp';
 let got;const env={PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{async fetch(req){got=new URL(req.url).pathname;return new Response(binary,{headers:{'Content-Type':'image/webp'}});}}};
 const result=await worker.fetch(new Request('https://clipi.example'+path),env,{});
 assert.equal(got,path);assert.equal(result.status,200);assert.equal(result.headers.get('Content-Type'),'image/webp');
 assert.match(result.headers.get('Cache-Control'),/immutable/);
 assert.equal((await result.arrayBuffer()).byteLength,binary.byteLength);
});

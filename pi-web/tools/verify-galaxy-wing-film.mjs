// Optional local QA: pass the exact, authorized owner-uploaded video file.
// Does not download, modify, embed, or replace the film or its soundtrack.
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {applyGalaxyWingFilmMatte} from '../galaxy-wing-film-matte.mjs';
const source=process.argv[2];
if(!source)throw Error('Usage: node pi-web/tools/verify-galaxy-wing-film.mjs /path/to/original.mp4');
const width=405,height=720,count=width*height*4;
const decoded=spawnSync('ffmpeg',['-v','error','-i',source,'-vf','fps=24,scale=405:720','-f','rawvideo','-pix_fmt','rgba','-'],{maxBuffer:380*1024*1024});
assert.equal(decoded.status,0,decoded.stderr?.toString());
assert.equal(decoded.stdout.length/count,288,'The verified film must still contain all 288 frames');
let protectedFrames=0,rejected=[],minRatio=Infinity;
for(let i=0;i<288;i++){
  const frame=new Uint8ClampedArray(decoded.stdout.subarray(i*count,(i+1)*count));
  const result=applyGalaxyWingFilmMatte(frame,width,height,i/24,new Uint8ClampedArray(count));
  if(result.expectsHull){
    protectedFrames++;
    minRatio=Math.min(minRatio,result.paintedHull/result.minimumHull);
    if(!result.valid)rejected.push(i);
  }
}
assert.equal(protectedFrames,248);
assert.deepEqual(rejected,[]);
console.log(`288 original frames; ${protectedFrames} expected-hull frames; 0 rejected; minimum hull ratio ${minRatio.toFixed(2)}`);

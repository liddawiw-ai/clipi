import {photoEncoderSource} from '../photo-encoder-source.mjs';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {copyFile,cp,mkdir,writeFile} from 'node:fs/promises';

const assetRoot='modules/clipi-video-export/android/src/main/assets/clipi-effects';
const modelDir=assetRoot+'/clipi-filters/v1';
await mkdir(modelDir,{recursive:true});
await cp('assets/camera-hair',assetRoot+'/clipi-filters/hair-v1',{recursive:true});
await writeFile(assetRoot+'/photo-encoder-v1.js',await photoEncoderSource());
await build({
  entryPoints:['filters/app.jsx'],bundle:true,minify:true,format:'esm',target:'chrome100',outfile:assetRoot+'/filters.js',
  loader:{'.js':'jsx'},define:{'process.env.NODE_ENV':'"production"'},
});
await copyFile('filters/index.html',assetRoot+'/index.html');
for(const name of ['vision_wasm_internal.js','vision_wasm_internal.wasm','vision_wasm_nosimd_internal.js','vision_wasm_nosimd_internal.wasm']){
  await copyFile('node_modules/@mediapipe/tasks-vision/wasm/'+name,modelDir+'/'+name);
}
const model=await fetch('https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',{
  signal:AbortSignal.timeout(30000),
});
if(!model.ok)throw Error('Could not retrieve pinned face landmarks model');
const bytes=Buffer.from(await model.arrayBuffer());
if(createHash('sha256').update(bytes).digest('hex')!=='64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff')
  throw Error('The pinned face landmarks model checksum did not match');
await writeFile(modelDir+'/face_landmarker.task',bytes);

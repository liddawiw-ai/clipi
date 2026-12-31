import {musicStarters,starterMusic} from './music-starters.mjs';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {photoEncoderSource} from './photo-encoder-source.mjs';
import {entranceFiles} from './entrance-scenes.mjs';
import {copyFile,readFile,mkdir,writeFile,cp,rm} from 'node:fs/promises';
import {publicGames,discoveryPage,sitemap,robots} from './public-pages.mjs';
await rm(new URL('./dist/',import.meta.url),{recursive:true,force:true});
const appBuild=await build({metafile:true,entryPoints:{'clipi-app':'main.jsx'},assetNames:'pi-assets/[name]-[hash]',chunkNames:'pi-modules/[name]-[hash]',publicPath:'/',bundle:true,minify:true,splitting:true,format:'esm',outdir:'dist',loader:{'.js':'jsx','.mp3':'file','.jpg':'file','.png':'file','.webp':'file','.gif':'file','.glb':'file'},alias:{'react-native':'react-native-web'},define:{CLIPI_WEB_APP_ID:JSON.stringify(process.env.CLIPI_WEB_APP_ID||''),CLIPI_WEB_APPCHECK_KEY:JSON.stringify(process.env.CLIPI_WEB_APPCHECK_KEY||''),global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
await build({entryPoints:['policy-links.mjs'],bundle:true,minify:true,outfile:'dist/clipi-policy-links.js'});
await writeFile('dist/photo-encoder-v1.js',await photoEncoderSource());
await build({entryPoints:['short-music-mix.mjs'],bundle:true,minify:true,format:'esm',outfile:'dist/clipi-music-mix.js'});
await build({entryPoints:['short-look-export.mjs'],bundle:true,minify:true,format:'esm',outfile:'dist/clipi-short-look.js'});
await build({entryPoints:['short-video-trim.mjs'],bundle:true,minify:true,format:'esm',outfile:'dist/clipi-short-trim.js'});
const filters='dist/clipi-filters/v1';
await cp('assets/entrance-cinema','dist/entrance-cinema',{recursive:true});
await cp('assets/store-art','dist/store-art',{recursive:true});
await cp('assets/camera-hair','dist/clipi-filters/hair-v1',{recursive:true});
await mkdir(filters,{recursive:true});
for(const name of ['vision_wasm_internal.js','vision_wasm_internal.wasm','vision_wasm_nosimd_internal.js','vision_wasm_nosimd_internal.wasm']){
  await copyFile('node_modules/@mediapipe/tasks-vision/wasm/'+name,filters+'/'+name);
}
let modelBytes;
try{modelBytes=await readFile('assets/face_landmarker.task')}
catch(error){
  if(error.code!=='ENOENT')throw error;
  console.warn('Optional face-landmark model is absent; face tracking will be unavailable.');
}
if(modelBytes){
  if(createHash('sha256').update(modelBytes).digest('hex')!=='64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff')
    throw Error('The pinned face landmarks model checksum did not match');
  await writeFile(filters+'/face_landmarker.task',modelBytes);
}
await mkdir('dist/clipi-music',{recursive:true});
for(const [index,{id}] of musicStarters.entries())await writeFile('dist/clipi-music/'+id+'.wav',starterMusic(index));
let template=await readFile('index.html','utf8');
// The initial bundle imports several large static chunks. Tell the browser
// their hashed URLs up front, without loading any lazy games/editor modules.
// The normal import graph remains the single source of truth.
const startup=new Set();
for(const [file,output] of Object.entries(appBuild.metafile.outputs)){
 if(!file.endsWith('/clipi-app.js'))continue;
 for(const dep of output.imports||[]){
  const match=dep.kind==='import-statement'&&dep.path.match(/(?:^|\/)(pi-modules\/[\w.-]+-[A-Z2-7]{8}\.js)$/);
  if(match)startup.add('/'+match[1]);
 }
}
template=template.replace('</head>',[...startup].map(href=>'<link rel="modulepreload" href="'+href+'">').join('\n')+'\n</head>');

for(const asset of ['clipi-app.js','clipi-app.css']){
  const content=await readFile('dist/'+asset);
  const revision=createHash('sha256').update(content).digest('hex').slice(0,12);
  template=template.replace('/'+asset,'/'+asset+'?v='+revision);
}
for(const kind of ['',...Object.keys(publicGames)]){
  await writeFile('dist/public-play'+(kind?'-'+kind:'')+'.html',discoveryPage(template,kind));
}
await writeFile('dist/sitemap.xml',sitemap);
await writeFile('dist/robots.txt',robots);
await writeFile('dist/index.html',template);

for (const page of ['privacy','terms','external-checkout','android-delete-account']) await copyFile(page+'.html','dist/'+page+'.html');


const themes=JSON.parse(await readFile('theme-images.json','utf8'));
await mkdir('dist/themes',{recursive:true});
for(const [key,data] of Object.entries(themes))await writeFile('dist/themes/'+key+'.jpg',Buffer.from(data,'base64'));

await mkdir('dist/game-art',{recursive:true});
for(const id of ['welcome','ludo','jackaroo','pool'])
  await copyFile('assets/arena/'+id+'.jpg','dist/game-art/'+id+'.jpg');
await copyFile('assets/arena/sky-guardian.svg','dist/game-art/sky-guardian.svg');
await copyFile('assets/arena/real3d/RIGGED-CREDITS.txt','dist/game-art/arena-model-credits.txt');
await copyFile('assets/arena/real3d/IRONLINE-MIT-LICENSE.txt','dist/game-art/arena-model-license.txt');

await cp('assets/premium','dist/premium-art',{recursive:true});

await mkdir('dist/entrance-fx/v3',{recursive:true});
for(const file of entranceFiles)
  await copyFile('assets/entrances/'+file,'dist/entrance-fx/v3/'+file);

await cp('assets/royal-frames','dist/royal-frames',{recursive:true});
await cp('assets/gift-scenes','dist/gift-scenes',{recursive:true});

await cp('assets/android-entrances','dist/entrance-fx/android-v1',{recursive:true});

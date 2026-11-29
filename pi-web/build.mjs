import {build} from 'esbuild';
import {copyFile} from 'node:fs/promises';
for(const [entry,output] of [['main.jsx','clipi-app'],['public-play.jsx','public-play']]){
  await build({entryPoints:[entry],bundle:true,minify:true,outfile:'dist/'+output+'.js',loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.png':'dataurl','.gif':'dataurl'},alias:{'react-native':'react-native-web'},define:{CLIPI_WEB_APP_ID:JSON.stringify(process.env.CLIPI_WEB_APP_ID||''),CLIPI_WEB_APPCHECK_KEY:JSON.stringify(process.env.CLIPI_WEB_APPCHECK_KEY||''),global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
}
await build({entryPoints:['policy-links.mjs'],bundle:true,minify:true,outfile:'dist/clipi-policy-links.js'});
await copyFile('public-play.html','dist/public-play.html');
await copyFile('index.html','dist/index.html');

for (const page of ['privacy','terms','external-checkout']) await copyFile(page+'.html','dist/'+page+'.html');

const {readFile,mkdir,writeFile}=await import('node:fs/promises');
const themes=JSON.parse(await readFile('theme-images.json','utf8'));
await mkdir('dist/themes',{recursive:true});
for(const [key,data] of Object.entries(themes))await writeFile('dist/themes/'+key+'.jpg',Buffer.from(data,'base64'));

await mkdir('dist/shorts/starter',{recursive:true});
for(const id of ['palace','aurora','dunes']){
  for(const ext of ['mp4','jpg'])await copyFile('assets/shorts/'+id+'.'+ext,'dist/shorts/starter/'+id+'.'+ext);
}

await mkdir('dist/game-art',{recursive:true});
for(const id of ['welcome','ludo','jackaroo','pool'])
  await copyFile('assets/arena/'+id+'.jpg','dist/game-art/'+id+'.jpg');

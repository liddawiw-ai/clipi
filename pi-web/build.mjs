import {musicStarters,starterMusic} from './music-starters.mjs';
import {build} from 'esbuild';
import {photoEncoderSource} from './photo-encoder-source.mjs';
import {entranceFiles} from './entrance-scenes.mjs';
import {copyFile,readFile,mkdir,writeFile,cp,rm} from 'node:fs/promises';
import {publicGames,discoveryPage,sitemap,robots} from './public-pages.mjs';
await rm(new URL('./dist/',import.meta.url),{recursive:true,force:true});
await build({entryPoints:['main.jsx'],assetNames:'pi-assets/[name]-[hash]',publicPath:'/',bundle:true,minify:true,outfile:'dist/clipi-app.js',loader:{'.js':'jsx','.mp3':'file','.jpg':'file','.png':'file','.gif':'file'},alias:{'react-native':'react-native-web'},define:{CLIPI_WEB_APP_ID:JSON.stringify(process.env.CLIPI_WEB_APP_ID||''),CLIPI_WEB_APPCHECK_KEY:JSON.stringify(process.env.CLIPI_WEB_APPCHECK_KEY||''),global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'}});
await build({entryPoints:['policy-links.mjs'],bundle:true,minify:true,outfile:'dist/clipi-policy-links.js'});
await writeFile('dist/photo-encoder-v1.js',await photoEncoderSource());
await build({entryPoints:['short-music-mix.mjs'],bundle:true,minify:true,format:'esm',outfile:'dist/clipi-music-mix.js'});
await mkdir('dist/clipi-music',{recursive:true});
for(const [index,{id}] of musicStarters.entries())await writeFile('dist/clipi-music/'+id+'.wav',starterMusic(index));
const template=await readFile('index.html','utf8');
for(const kind of ['',...Object.keys(publicGames)]){
  await writeFile('dist/public-play'+(kind?'-'+kind:'')+'.html',discoveryPage(template,kind));
}
await writeFile('dist/sitemap.xml',sitemap);
await writeFile('dist/robots.txt',robots);
await copyFile('index.html','dist/index.html');

for (const page of ['privacy','terms','external-checkout','android-delete-account']) await copyFile(page+'.html','dist/'+page+'.html');


const themes=JSON.parse(await readFile('theme-images.json','utf8'));
await mkdir('dist/themes',{recursive:true});
for(const [key,data] of Object.entries(themes))await writeFile('dist/themes/'+key+'.jpg',Buffer.from(data,'base64'));

await mkdir('dist/game-art',{recursive:true});
for(const id of ['welcome','ludo','jackaroo','pool'])
  await copyFile('assets/arena/'+id+'.jpg','dist/game-art/'+id+'.jpg');

await cp('assets/premium','dist/premium-art',{recursive:true});

await mkdir('dist/entrance-fx/v3',{recursive:true});
for(const file of entranceFiles)
  await copyFile('assets/entrances/'+file,'dist/entrance-fx/v3/'+file);

await cp('assets/royal-frames','dist/royal-frames',{recursive:true});
await cp('assets/gift-scenes','dist/gift-scenes',{recursive:true});

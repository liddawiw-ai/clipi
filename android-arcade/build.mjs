import {build} from 'esbuild';
import {mkdir,rm,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const out=path.resolve(dir,'../modules/clipi-video-export/android/src/main/assets/clipi-arcade');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await build({absWorkingDir:dir,entryPoints:{arcade:'web-entry.jsx'},outdir:out,bundle:true,format:'iife',target:'chrome100',minify:true,publicPath:'/',assetNames:'assets/[name]-[hash]',loader:{'.js':'jsx','.mp3':'file','.png':'file','.jpg':'file','.webp':'file','.svg':'file'},plugins:[{name:'android-only-adapters',setup(b){b.onResolve({filter:/^\.\/GuardianHangar$/},()=>({path:path.join(dir,'AndroidGuardianHangar.jsx')}));}}]});
await copyFile(path.join(dir,'index.html'),path.join(out,'index.html'));

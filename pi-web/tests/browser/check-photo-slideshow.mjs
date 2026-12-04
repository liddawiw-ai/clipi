import {Input, MP4, BufferSource} from 'mediabunny';
import {readMp4} from '../../../worker/video-storage.mjs';
import {starterMusic} from '../../music-starters.mjs';
import assert from 'node:assert/strict';
import {photoEncoderSource} from '../../photo-encoder-source.mjs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

export async function checkPhotoSlideshow(browser){
  const dir=fileURLToPath(new URL('../../',import.meta.url));
  const bundle=await build({absWorkingDir:dir,write:false,bundle:true,minify:true,outfile:'photos.js',
    loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.png':'dataurl','.gif':'dataurl'},
    alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    stdin:{resolveDir:dir,loader:'jsx',contents:`
      import React from 'react';import {createRoot} from 'react-dom/client';
      import {ShortUpload} from './ShortVideoHome';import {setInterfaceLanguage} from './interface-language.mjs';
      setInterfaceLanguage('ar');
      createRoot(document.querySelector('main')).render(<ShortUpload endpoint="" viewer={{uid:'fixture',name:'Guest'}}
        getToken={async()=>'fixture'} request={async(path,input)=>{if(input.op==='musicList')return {tracks:[]};if(input.op!=='shortPrepare')throw Error(input.op);return {id:'fixture'}}}
        onClose={()=>{}} onDone={id=>{window.published=id}}/>);`},
  });
  const mixBundle=await build({absWorkingDir:dir,entryPoints:['short-music-mix.mjs'],bundle:true,minify:true,format:'esm',write:false});
  const presentation=starterMusic(0);
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const uploaded=[];
  const worker=await photoEncoderSource();
  try{
    await page.route('https://photos.local/**',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==='/photo-encoder-v1.js')return route.fulfill({contentType:'text/javascript',body:worker});
      if(path==='/clipi-music/olive.wav')return route.fulfill({body:presentation,contentType:'audio/wav'});
      if(path==='/clipi-music-mix.js')return route.fulfill({body:mixBundle.outputFiles[0].text,contentType:'text/javascript'});
      if(path==='/shorts/media/fixture'){
        assert.equal(route.request().method(),'PUT');
        uploaded.push(route.request().postDataBuffer());
        return route.fulfill({json:{id:'fixture'}});
      }
      return route.fulfill({contentType:'text/html',body:'<style>html,body,main{height:100%;margin:0;display:flex;flex-direction:column}</style><main></main>'});
    });
    await page.goto('https://photos.local/');
    await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text});
    await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
    const colors=await page.evaluate(()=>['#ff0000','#0000ff'].map(color=>{
      const canvas=document.createElement('canvas');canvas.width=40;canvas.height=30;
      const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,40,30);
      return canvas.toDataURL('image/png').split(',')[1];
    }));
    const pick=page.getByRole('button',{name:'رفع صور',exact:true});
    async function select(button,files){
      const event=page.waitForEvent('filechooser');
      await button.click();await (await event).setFiles(files);
    }
    const sample={name:'single.png',mimeType:'image/png',buffer:Buffer.from(colors[0],'base64')};
    await select(pick,Array.from({length:61},(_,i)=>({...sample,name:i+'.png'})));
    await page.getByRole('alert').filter({hasText:'٦٠'}).waitFor();
    await select(page.getByRole('button',{name:'اختيار صور أخرى'}),[sample]);
    await page.getByRole('button',{name:'متابعة للنشر'}).click();
    await page.waitForFunction(()=>Math.abs((document.querySelector('video')?.duration||0)-3)<0.05);
    assert.equal(uploaded.length,0);
    await page.getByRole('button',{name:'الملف',exact:true}).click();
    await page.getByRole('button',{name:'رجوع للكاميرا'}).click();
    const chooser=page.waitForEvent('filechooser');await pick.click();
    const gallery=await chooser;assert.ok(gallery.isMultiple());
    await gallery.setFiles(colors.map((color,i)=>({name:i+'.png',mimeType:'image/png',buffer:Buffer.from(color,'base64')})));
    await page.getByAltText('0.png').waitFor();await page.getByAltText('1.png').waitFor();
    await page.getByRole('button',{name:'إيقاف المعاينة'}).click();
    await page.getByRole('button',{name:'تقديم الصورة'}).click();
    await page.getByRole('button',{name:'متابعة للنشر'}).click();
    const video=page.locator('video');
    await video.waitFor({timeout:20000});
    const result=await video.evaluate(async player=>{
      const v=document.createElement('video');
      v.src=player.src;
      if(v.readyState<2)await new Promise((resolve,reject)=>{
        v.addEventListener('loadeddata',resolve,{once:true});
        v.addEventListener('error',()=>reject(v.error),{once:true});
      });
      const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d'),pixels=[];
      for(const time of [0.5,3.5]){
        await new Promise(r=>{v.addEventListener('seeked',r,{once:true});v.currentTime=time});
        ctx.drawImage(v,v.videoWidth/2,v.videoHeight/2,1,1,0,0,1,1);pixels.push([...ctx.getImageData(0,0,1,1).data]);
      }
      const duration=v.duration;
      v.removeAttribute('src');v.load();
      return {duration,pixels};
    });
    assert.ok(Math.abs(result.duration-6)<0.05);
    assert.ok(result.pixels[0][2]>210&&result.pixels[1][0]>210);
    await page.getByRole('button',{name:'إضافة أغنية',exact:true}).click();
    await page.getByRole('button',{name:'وتر الزيتون',exact:true}).click();
    await page.getByRole('button',{name:'دمج مع المقطع',exact:true}).click();
    await page.getByRole('dialog',{name:'مكتبة الأغاني'}).waitFor({state:'detached'});
    await page.getByRole('button',{name:'التالي',exact:true}).click();
    await page.getByRole('checkbox').click();
    await page.getByRole('button',{name:'نشر الفيديو',exact:true}).click();
    await page.waitForFunction(()=>window.published==='fixture');
    assert.equal(uploaded.length,1);
    const accepted=await readMp4(new Request('https://photos.local/shorts/media/fixture',{method:'PUT',
      headers:{'Content-Length':String(uploaded[0].length)},body:uploaded[0]}));
    assert.ok(accepted instanceof Uint8Array);
    assert.equal(accepted.length,uploaded[0].length);
    const merged=new Input({formats:[MP4],source:new BufferSource(accepted)});
    assert.equal(await (await merged.getPrimaryAudioTrack()).getCodec(),'aac');merged.dispose();
    console.log('PASS native multi-photo picker, automatic slideshow, reordered H.264 MP4 and AAC music mix pass playback and upload validation');
  }finally{await page.close()}
}

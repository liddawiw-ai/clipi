import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import worker from '../worker/worker.mjs';
import {entranceCinema} from './entrance-cinema.mjs';
import {roomLuckGifts,roomVideoGiftCost,roomVideoGifts} from '../room-video-gifts.mjs';
import {entranceAsset,entrancePose,entranceScenes,entranceSurface} from './entrance-scenes.mjs';

test('luck test effects are playable and absent from the paid gift catalog',async()=>{
  assert.deepEqual(roomLuckGifts.map(gift=>gift[2]),[20,40,60,100,150,200]);
  for(const [,name,,id,,ride] of roomLuckGifts){
    assert.equal(roomVideoGiftCost(name,false),undefined);
    assert.equal(roomVideoGiftCost(name,true),undefined);
    assert.equal(entranceCinema(ride),null);
    const scene=entranceCinema(ride,{gift:true});
    assert.equal(scene.duration,4000);
    const file=id+'.mp4';
    const bytes=await readFile(new URL('./assets/android-entrances/'+file,import.meta.url));
    const response=await worker.fetch(new Request('https://clipi.test'+scene.film,{headers:{Range:'bytes=0-63'}}),{
      PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(){return new Response(bytes);}}
    });
    assert.equal(response.status,206);
  }
});

test('small video gifts keep their original audio and are served as transparent room effects',async()=>{
  const small=roomVideoGifts.filter(gift=>gift[4]==='هدايا صغيرة');
  assert.deepEqual(small.map(gift=>gift[2]),[10,20,35,50,75,100]);
  assert.equal(roomVideoGifts.length,11);
  for(const [, , ,id, ,ride] of small){
    assert.equal(entranceCinema(ride),null);
    const scene=entranceCinema(ride,{gift:true});
    assert.equal(scene.duration,4000);
    assert.equal(scene.recording.fullScreenGift,false);
    for(const ext of ['.mp4','.webp','-still.webp','.mp3']){
      const name=id+ext,path='/entrance-fx/android-v1/'+name;
      const contents=await readFile(new URL('./assets/android-entrances/'+name,import.meta.url));
      if(ext.endsWith('.webp'))assert.ok(contents.includes(Buffer.from('ALPH')));
      if(ext==='.webp')assert.ok(contents.includes(Buffer.from('ANIM')));
      const response=await worker.fetch(new Request('https://clipi.test'+path,{
        headers:ext==='.mp4'?{Range:'bytes=0-63'}:{}
      }),{PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(){return new Response(contents);}}});
      assert.equal(response.status,ext==='.mp4'?206:200);
    }
  }
});

test('every room entrance ships its artwork and a playable soundtrack on the Pi asset route',async()=>{
  const ids=Object.keys(entranceScenes).map(Number);
  const sounds=new Set();
  for(const id of ids){
    const scene=entranceScenes[id];
    const isStoreArt=name=>entranceAsset(name).startsWith('/store-art/');
    const local=name=>readFile(new URL('./assets/'+
      (isStoreArt(name)?'store-art/':'entrances/')+name,import.meta.url));
    const [art,sound]=await Promise.all([local(scene.image),local(scene.sound)]);
    if(scene.image.endsWith('.png')){
      assert.equal(art.toString('ascii',1,4),'PNG');
      assert.equal(art[25],6,'PNG should carry RGBA pixels');
    }else{
      assert.equal(art.toString('ascii',8,12),'WEBP');
      if(!isStoreArt(scene.image))assert.ok(art.includes(Buffer.from('ALPH')),'WebP should carry its alpha plane');
    }
    assert.ok(sound.length>1000);
    assert.ok(sound.toString('ascii',0,3)==='ID3'||sound[0]===255);
    if(!isStoreArt(scene.image)){
      const key=sound.toString('base64');
      assert.ok(!sounds.has(key),'Each original entrance should have a distinct soundtrack');
      sounds.add(key);
    }
    const assets=[[scene.image,'GET'],[scene.sound,'HEAD']];
    if(scene.texture)assets.push([scene.texture,'GET']);
    for(const [name,method] of assets){
      const url='https://clipi.test'+entranceAsset(name);
      const response=await worker.fetch(new Request(url,{method}),{
        PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(request){
          assert.equal(request.url,url);assert.equal(request.method,method);
          return new Response(null,{status:200,headers:{'X-Served-Asset':name}});
        }}
      });
      assert.equal(response.headers.get('X-Served-Asset'),name);
    }
    for(const [time,...pose] of scene.poses){
      const calculated=entrancePose(scene.poses,time);
      for(let axis=0;axis<pose.length;axis++)assert.ok(Math.abs(calculated[axis]-pose[axis])<1e-7);
    }
  }
});


test('royal cars follow a straight rising path and the liner crosses the full stage',()=>{
  for(const scene of Object.values(entranceScenes).filter(scene=>scene.style==='royal-road')){
    const start=entrancePose(scene.poses,0),end=entrancePose(scene.poses,1);
    const mid=entrancePose(scene.poses,.5);
    assert.ok(start[0]+start[2]/2<0&&end[0]-end[2]/2>1&&start[1]>end[1]);
    assert.ok(mid[2]>=1.18);
    for(let i=0;i<=20;i++){
      const [x,y]=entrancePose(scene.poses,i/20);
      assert.ok(Math.abs(y-entranceSurface(scene.style,x))<1e-7);
    }
    assert.equal(scene.contact.length,6);
  }
  assert.equal(new Set(Object.values(entranceScenes).filter(scene=>scene.style==='royal-road').map(scene=>scene.effect)).size,8);
  assert.equal(entranceScenes[17].style,'royal-sea');
  assert.ok(entranceScenes[17].contact[1]>.90);
  assert.equal(entranceSurface('royal-sea',0),entranceSurface('royal-sea',1));
  assert.ok(entrancePose(entranceScenes[17].poses,.5)[2]>=1.65);
});


test('distinct car films are available in the room and store and serve seekable video',async()=>{
  const films=new Set(),durations=new Set();
  for(const id of [1,2,9,10,11,12,13,14,15,16]){
    const scene=entranceCinema(id);
    assert.ok(scene.road&&scene.recording);
    assert.match(scene.film,/^\/entrance-cinema\/room-drive-\d+\.mp4$/);
    assert.ok(scene.duration>=3200&&scene.duration<=4800);
    assert.ok(!films.has(scene.film));
    films.add(scene.film);
    durations.add(scene.duration);
    const file=await readFile(new URL('./assets'+scene.film,import.meta.url));
    assert.equal(file.toString('ascii',4,8),'ftyp');
    for(const [c,u] of [['vide','video'],['soun','sound']])
      assert.notEqual(file.indexOf(Buffer.from(c)),-1,u+' track');
    const response=await worker.fetch(new Request('https://clipi.test'+scene.film,{headers:{Range:'bytes=0-31'}}),{
      PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(){return new Response(file,{headers:{'Content-Type':'video/mp4'}});}}
    });
    assert.equal(response.status,206);
    assert.equal(response.headers.get('Content-Range'),`bytes 0-31/${file.length}`);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),file.subarray(0,32));
  }
  assert.ok(durations.size>=6);
});

test('Clipi Emerald Crown shares original synced transparent artwork with phone and Pi',async()=>{
  const scene=entranceCinema(23);
  assert.equal(scene.recording.id,'royal-throne');
  assert.equal(scene.recording.roomSafe,true);
  assert.equal(scene.duration,6125);
  assert.ok(scene.film.endsWith('?v=clipi-crown-1'));
  for(const extension of ['.webp','-still.webp','.mp3','.mp4']){
    const name='royal-throne'+extension;
    const path='/entrance-fx/android-v1/'+name;
    const contents=await readFile(new URL('./assets/android-entrances/'+name,import.meta.url));
    if(extension==='.webp')assert.ok(contents.includes(Buffer.from('ANIM'))&&contents.includes(Buffer.from('ALPH')));
    const response=await worker.fetch(new Request('https://clipi.test'+path,{headers:extension==='.mp4'?{Range:'bytes=0-63'}:{}}),{
      PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(request){
        assert.equal(new URL(request.url).pathname,path);
        return new Response(contents);
      }}
    });
    assert.equal(response.status,extension==='.mp4'?206:200);
    assert.equal(response.headers.get('Cache-Control'),'no-cache');
    if(extension==='.mp4')assert.deepEqual(Buffer.from(await response.arrayBuffer()),contents.subarray(0,64));
  }
});

test('Clipi Blazing Lion replaces the legacy tiger and keeps its entitlement',async()=>{
  const lion=entranceCinema(20);
  assert.equal(lion.recording.id,'royal-fire-tiger');
  assert.equal(lion.recording.label,'أسد كليبي الملتهب');
  assert.equal(lion.recording.roomSafe,true);
  assert.equal(lion.recording.fullScreen,true);
  assert.equal(lion.duration,8000);
  assert.match(lion.film,/^\/entrance-fx\/android-v1\/royal-fire-tiger\.mp4\?v=clipi-lion-4$/);
  assert.equal(lion.startupMs,12000);
  assert.equal(lion.backupVideo.film,lion.film);
  assert.match(lion.fallback.image,/^\/entrance-fx\/android-v1\/royal-fire-tiger-still\.webp\?v=clipi-lion-4$/);
  const legacy='/entrance-cinema/royal-fire-tiger.mp4';
  const film=await readFile(new URL('./assets'+legacy,import.meta.url));
  const response=await worker.fetch(new Request('https://clipi.test'+legacy,{headers:{Range:'bytes=0-31'}}),{
    PI_GIFTS_NETWORK:'mainnet',CLIPI_APP:{fetch(){return new Response(film);}}
  });
  assert.equal(response.status,206);
  assert.equal(response.headers.get('Cache-Control'),'no-cache');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),film.subarray(0,32));
});

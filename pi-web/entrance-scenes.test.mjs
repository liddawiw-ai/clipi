import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import worker from '../worker/worker.mjs';
import {entranceAsset,entrancePose,entranceScenes,entranceSurface} from './entrance-scenes.mjs';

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

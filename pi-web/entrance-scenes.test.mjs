import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import worker from '../worker/worker.mjs';
import {entranceAsset,entrancePose,entranceScenes} from './entrance-scenes.mjs';

test('every room entrance ships transparent art and a distinct playable soundtrack on the Pi asset route',async()=>{
  const ids=[1,2,3,4,6,8,9];
  const sounds=new Set();
  for(const id of ids){
    const scene=entranceScenes[id];
    const local=name=>readFile(new URL('./assets/entrances/'+name,import.meta.url));
    const [art,sound]=await Promise.all([local(scene.image),local(scene.sound)]);
    if(scene.image.endsWith('.png')){
      assert.equal(art.toString('ascii',1,4),'PNG');
      assert.equal(art[25],6,'PNG should carry RGBA pixels');
    }else{
      assert.equal(art.toString('ascii',8,12),'WEBP');
      assert.ok(art.includes(Buffer.from('ALPH')),'WebP should carry its alpha plane');
    }
    assert.ok(sound.length>1000);
    assert.ok(sound.toString('ascii',0,3)==='ID3'||sound[0]===255);
    sounds.add(sound.toString('base64'));
    for(const [name,method] of [[scene.image,'GET'],[scene.sound,'HEAD']]){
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
  assert.equal(sounds.size,ids.length);
});

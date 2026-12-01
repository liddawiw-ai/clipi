import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

export async function checkRoomCapture(browser){
  const appDir=fileURLToPath(new URL('../../',import.meta.url));
  const bundle=await build({
    absWorkingDir:appDir,bundle:true,minify:true,write:false,outfile:'capture.js',
    loader:{'.js':'jsx','.jpg':'dataurl','.png':'dataurl','.mp3':'dataurl','.gif':'dataurl'},
    alias:{'react-native':'react-native-web'},
    define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    plugins:[{name:'fixture-account',setup(b){
      b.onResolve({filter:/^\.\/services$/},()=>({path:fileURLToPath(new URL('session-fixture.js',import.meta.url))}));
    }}],
    stdin:{loader:'jsx',resolveDir:appDir,contents:`
      import React,{useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {Room,Track,ConnectionState} from 'livekit-client';
      import {ConnectedMedia} from './App';
      const participant=new Room().localParticipant;
      const runtime={Track,ConnectionState,useConnectionState:()=>ConnectionState.Connected,
        useLocalParticipant:()=>({localParticipant:participant,isMicrophoneEnabled:false,isCameraEnabled:false}),
        useParticipants:()=>[],useTracks:()=>[]};
      function Fixture(){
        const [controls,setControls]=useState(null);
        const [config,setConfig]=useState(window.initialRoom);
        window.updateRoom=setConfig;
        return <><ConnectedMedia runtime={runtime} room={{ownerUid:'host'}} people={[]} guests={{}}
          blocked={[]} onMediaControls={setControls} {...config}/>
          {controls&&<><button onClick={controls.camera}>Camera</button><button onClick={controls.mic}>Mic</button></>}
          <output>{controls?'publisher':'viewer'}</output></>;
      }
      createRoot(document.querySelector('main')).render(<Fixture/>);
    `}
  });
  const script=bundle.outputFiles.find(file=>file.path.endsWith('.js')).text;
  const page=await browser.newPage();
  try{
    await page.route('https://capture.local/**',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));
    for(const [audio,canPublish,permission] of [[true,true,'prompt'],[false,true,'prompt'],[false,true,'denied'],[false,true,'unsupported'],[true,true,'granted'],[false,true,'granted'],[false,false,'granted']]){
      await page.goto('https://capture.local/');
      await page.evaluate(({audio,canPublish,permission})=>{
        window.initialRoom={audio,canPublish,autoMic:false};
        window.deviceRequests=[];
        window.permissionChecks=[];
        navigator.permissions.query=async({name})=>{
          window.permissionChecks.push(name);
          if(permission==='unsupported')throw TypeError('Unsupported');
          return {state:permission};
        };
        navigator.mediaDevices.getUserMedia=async constraints=>{
          window.deviceRequests.push([!!constraints.audio,!!constraints.video]);
          throw new DOMException('Device denied','NotAllowedError');
        };
      },{audio,canPublish,permission});
      await page.addScriptTag({content:script});
      await page.locator('output').getByText(canPublish?'publisher':'viewer').waitFor();
      assert.deepEqual(await page.evaluate(()=>window.deviceRequests),[]);
      await page.evaluate(()=>window.updateRoom({...window.initialRoom,autoMic:true}));
      if(!canPublish){
        assert.equal(await page.getByRole('button',{name:'Camera'}).count(),0);
        assert.deepEqual(await page.evaluate(()=>window.permissionChecks),[]);
        continue;
      }
      await page.waitForFunction(()=>window.permissionChecks.length>0);
      const expected=permission==='granted'?[[true,false]]:[];
      if(expected.length)await page.waitForFunction(()=>window.deviceRequests.length>0);
      assert.deepEqual(await page.evaluate(()=>window.deviceRequests),expected);
      assert.deepEqual(await page.evaluate(()=>window.permissionChecks),['microphone']);
      await page.getByRole('button',{name:'Camera'}).click();
      if(!audio)expected.push([false,true]);
      await page.getByRole('button',{name:'Mic',exact:true}).click();
      expected.push([true,false]);
      await page.waitForFunction(length=>window.deviceRequests.length>=length,expected.length);
      assert.deepEqual(await page.evaluate(()=>window.deviceRequests),expected);
    }
    console.log('PASS room entry, minimized rooms, viewers and microphone use never request the camera. Only a video camera tap requests it, even after denial.');
  }finally{await page.close()}
}

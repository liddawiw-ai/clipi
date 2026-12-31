import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

export async function checkRoomCapture(browser){
  const appDir=fileURLToPath(new URL('../../',import.meta.url));
  const bundle=await build({
    absWorkingDir:appDir,bundle:true,minify:true,write:false,outfile:'capture.js',
    loader:{'.js':'jsx','.jpg':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'dataurl','.mp3':'dataurl','.gif':'dataurl'},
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
      import VideoMicButton from './VideoMicButton';
      import VideoGuestLayout from './VideoGuestLayout';
      import {setInterfaceLanguage} from './interface-language.mjs';
      const participant=new Room().localParticipant;
      if(window.simulateMic){
        const input=Object.assign(new EventTarget(),{muted:!!window.simulateStalledMic,readyState:'live'});
        if(window.simulateStalledMic){
          Object.defineProperty(document,'hidden',{get:()=>!!window.testHidden});
          window.suspendMicrophone=()=>{
            window.testHidden=true;
            input.muted=true;
            input.dispatchEvent(new Event('mute'));
            document.dispatchEvent(new Event('visibilitychange'));
          };
        }
        const track={mediaStreamTrack:input,on(){},off(){},restartTrack:async()=>{
          window.microphoneRestarts++;
          input.muted=false;
          input.dispatchEvent(new Event('unmute'));
        }};
        participant.getTrackPublication=()=>({track});
      }
      const runtime={Track,ConnectionState,useConnectionState:()=>window.connectionState,
        useParticipants:()=>[],useTracks:()=>window.hasGuest?[{participant:{identity:'guest'}}]:[],
        isTrackReference:()=>true,VideoTrack:()=> <video data-testid="guest-camera"/>};
      setInterfaceLanguage(window.testLang||'ar');
      function Fixture(){
        const [controls,setControls]=useState(null);
        const [config,setConfig]=useState(window.initialRoom);
        const [hostWantsCamera,setHostWantsCamera]=useState(true);
        const [cameraOn,setCameraOn]=useState(false);
        if(window.simulateCamera){
          participant.setCameraEnabled=async enabled=>{
            window.cameraChanges.push(enabled);
            if(enabled&&window.holdInitialCamera){
              window.startupDevices.push('camera');
              await new Promise(resolve=>{window.finishInitialCamera=resolve;});
            }
            setCameraOn(enabled);
          };
        }
        const [micOn,setMicOn]=useState(false),[wantsMic,setWantsMic]=useState(true);
        const [mount,setMount]=useState(null);
        if(window.simulateMic)participant.setMicrophoneEnabled=async enabled=>{
          window.micChanges.push(enabled);
          if(enabled&&window.startupDevices)window.startupDevices.push('mic');
          setMicOn(enabled);
        };
        window.updateRoom=setConfig;
        return <><ConnectedMedia key={config.session} runtime={{...runtime,useLocalParticipantPermissions:()=>undefined,useLocalParticipant:()=>({
          localParticipant:participant,isCameraEnabled:cameraOn,isMicrophoneEnabled:micOn
        })}} autoCamera={config.host&&!config.minimized&&hostWantsCamera} onCameraIntent={config.host?setHostWantsCamera:undefined} room={{ownerUid:'host'}} people={[]} guests={{guest:'Guest'}} guestMount={mount}
          blocked={[]} onMediaControls={setControls} {...config} autoMic={config.autoMic&&wantsMic} onMicIntent={setWantsMic}/>
          {controls&&<><button disabled={controls.busy} onClick={controls.camera}>Camera</button><button onClick={controls.mic}>Mic</button></>}
          {controls&&window.simulateMic&&<VideoMicButton controls={controls}/>}
          {window.hasGuest&&<div style={{height:220,display:'flex',flexDirection:'column'}}>
            <VideoGuestLayout attach={setMount}><div data-testid="comments" style={{flex:1,minWidth:0,overflow:'hidden'}}>Chat</div></VideoGuestLayout>
          </div>}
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
        window.connectionState='connected';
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
    // A host opening an audio broadcast can request the microphone even when Pi
    // Browser cannot report its permission state.
    await page.goto('https://capture.local/');
    await page.evaluate(()=>{
      window.connectionState='connected';
      window.initialRoom={audio:true,canPublish:true,autoMic:true,promptMic:true};
      window.deviceRequests=[];
      navigator.permissions.query=async()=>{throw TypeError('Unsupported')};
      navigator.mediaDevices.getUserMedia=async constraints=>{
        window.deviceRequests.push([!!constraints.audio,!!constraints.video]);
        throw new DOMException('Device denied','NotAllowedError');
      };
    });
    await page.addScriptTag({content:script});
    await page.waitForFunction(()=>window.deviceRequests.length===1);
    assert.deepEqual(await page.evaluate(()=>window.deviceRequests),[[true,false]]);

    for(const [lang,width] of [['ar',320],['en',390]]){
      await page.setViewportSize({width,height:640});
      await page.goto('https://capture.local/');
      await page.evaluate(lang=>{
        window.testLang=lang;window.hasGuest=true;window.simulateMic=true;
        window.micChanges=[];window.connectionState='connected';
        window.initialRoom={audio:false,canPublish:false,autoMic:true,promptMic:true,session:1};
      },lang);
      await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text});
      await page.addScriptTag({content:script});
      await page.locator('output').getByText('viewer').waitFor();
      assert.deepEqual(await page.evaluate(()=>window.micChanges),[]);
      await page.evaluate(()=>window.updateRoom({...window.initialRoom,canPublish:true}));
      await page.waitForFunction(()=>window.micChanges.length===1);
      const mic=page.locator('button[aria-pressed]');
      await mic.click();
      await page.waitForFunction(()=>window.micChanges.length===2);
      await page.evaluate(()=>window.updateRoom({...window.initialRoom,canPublish:true,session:2}));
      await mic.waitFor();await mic.click();
      assert.deepEqual(await page.evaluate(()=>window.micChanges),[true,false,true]);
      const tile=await page.locator('.clipi-guest-tile').boundingBox();
      const chat=await page.getByTestId('comments').boundingBox();
      assert.ok(tile.width>60&&tile.height>60);
      assert.ok(lang==='ar'?tile.x+tile.width<=chat.x+1:chat.x+chat.width<=tile.x+1);
      assert.ok(await page.locator('.clipi-guest-tile video').count());
    }
    for(const audio of [true,false]){
      await page.goto('https://capture.local/');
      await page.evaluate(audio=>{
        window.connectionState='connected';
        window.initialRoom={audio,canPublish:true,autoMic:true,promptMic:true};
        window.simulateMic=true;
        window.simulateStalledMic=true;
        window.micChanges=[];
        window.microphoneRestarts=0;
      },audio);
      await page.addScriptTag({content:script});
      await page.waitForFunction(()=>window.microphoneRestarts===1);
      assert.deepEqual(await page.evaluate(()=>window.micChanges),[true]);
      await page.locator('button[aria-pressed=false]').waitFor();
      await page.evaluate(()=>window.suspendMicrophone());
      await page.locator('button[aria-pressed=true]').waitFor();
      assert.equal(await page.evaluate(()=>window.microphoneRestarts),1);
      await page.evaluate(()=>{
        window.testHidden=false;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForFunction(()=>window.microphoneRestarts===2);
      await page.locator('button[aria-pressed=false]').waitFor();
    }

    // A new host can be waiting for LiveKit or for the room to become visible.
    await page.goto('https://capture.local/');
    await page.evaluate(()=>{
      window.initialRoom={host:true,audio:false,canPublish:true,minimized:true,session:1};
      window.connectionState='connecting';
      window.simulateCamera=true;
      window.cameraChanges=[];
    });
    await page.addScriptTag({content:script});
    await page.locator('output').getByText('viewer').waitFor();
    await page.evaluate(()=>{
      window.connectionState='connected';
      window.updateRoom({...window.initialRoom});
    });
    await page.locator('output').getByText('publisher').waitFor();
    assert.deepEqual(await page.evaluate(()=>window.cameraChanges),[]);
    await page.evaluate(()=>window.updateRoom({...window.initialRoom,minimized:false}));
    await page.waitForFunction(()=>window.cameraChanges.length===1);
    const cameraButton=page.getByRole('button',{name:'Camera'});
    await cameraButton.click();
    assert.deepEqual(await page.evaluate(()=>window.cameraChanges),[true,false]);
    await page.evaluate(()=>window.updateRoom({...window.initialRoom,minimized:false,session:2}));
    await cameraButton.waitFor();
    await cameraButton.click();
    assert.deepEqual(await page.evaluate(()=>window.cameraChanges),[true,false,true]);

    // Let the camera finish startup before the video room asks for the microphone.
    await page.goto('https://capture.local/');
    await page.evaluate(()=>{
      window.initialRoom={host:true,audio:false,canPublish:true,autoMic:true,promptMic:true};
      window.connectionState='connected';
      window.simulateCamera=true;
      window.simulateMic=true;
      window.holdInitialCamera=true;
      window.startupDevices=[];
      window.cameraChanges=[];
      window.micChanges=[];
    });
    await page.addScriptTag({content:script});
    await page.waitForFunction(()=>typeof window.finishInitialCamera==='function');
    assert.deepEqual(await page.evaluate(()=>window.startupDevices),['camera']);
    await page.evaluate(()=>window.finishInitialCamera());
    await page.waitForFunction(()=>window.startupDevices.length===2);
    assert.deepEqual(await page.evaluate(()=>window.startupDevices),['camera','mic']);

    // Use the SDK's real capture path when permission is denied, including manual retry.
    await page.goto('https://capture.local/');
    await page.evaluate(()=>{
      window.initialRoom={host:true,audio:false,canPublish:true};
      window.connectionState='connected';
      window.deviceRequests=[];
      navigator.mediaDevices.getUserMedia=async constraints=>{
        window.deviceRequests.push([!!constraints.audio,!!constraints.video]);
        throw new DOMException('Device denied','NotAllowedError');
      };
    });
    await page.addScriptTag({content:script});
    await page.waitForFunction(()=>window.deviceRequests.length===1);
    await page.evaluate(()=>window.updateRoom({...window.initialRoom,session:2}));
    await cameraButton.click();
    await page.waitForFunction(()=>window.deviceRequests.length>=2);
    assert.deepEqual(await page.evaluate(()=>window.deviceRequests),[[false,true],[false,true]]);
    console.log('PASS host video starts on connection/restore, remembers manual off across media sessions, and permits retry after denial. Audio rooms, viewers and guests never auto-start video.');
  }finally{await page.close()}
}
